import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/admin-auth';
import {
  CHAT_EMAIL_COOLDOWN_MS,
  CHAT_LONG_ALERT_THRESHOLD,
  CHAT_MAX_MESSAGE_LENGTH,
} from '@/lib/constants';
import { sendTelegramLongChatAlert } from '@/lib/telegram';
import { sendUnreadChatEmail } from '@/lib/brevo';
import { sendPushNotification } from '@/lib/firebase-admin';

export async function GET(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { roomId } = await context.params;
    if (!roomId) {
      return NextResponse.json({ success: false, error: 'roomId is required' }, { status: 400 });
    }

    const room = await prisma.chatRoom.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        parentId: true,
        parentUnreadCount: true,
        tutorUnreadCount: true,
        tutor: {
          select: {
            id: true,
            userId: true,
          },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ success: false, error: 'Chat room not found' }, { status: 404 });
    }

    const isParent = room.parentId === user.id;
    const isTutor = room.tutor.userId === user.id;
    const isAdmin = user.role === 'SUPER_ADMIN';

    if (!isParent && !isTutor && !isAdmin) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const afterParam = searchParams.get('after');
    let afterDate: Date | null = null;
    if (afterParam) {
      const parsed = new Date(afterParam);
      if (!Number.isNaN(parsed.getTime())) {
        afterDate = parsed;
      }
    }

    const messages = await prisma.chatMessage.findMany({
      where: {
        roomId: room.id,
        ...(afterDate ? { createdAt: { gt: afterDate } } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    // Reset unread count only for the active participant — never for SUPER_ADMIN read-only views
    if (isParent && user.role === 'PARENT' && room.parentUnreadCount > 0) {
      await prisma.chatRoom.update({
        where: { id: room.id },
        data: { parentUnreadCount: 0 },
      });
    } else if (isTutor && user.role === 'TUTOR' && room.tutorUnreadCount > 0) {
      await prisma.chatRoom.update({
        where: { id: room.id },
        data: { tutorUnreadCount: 0 },
      });
    }

    return NextResponse.json({ success: true, messages });
  } catch (err) {
    console.error('[CHAT_MESSAGES_GET_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Failed to load messages' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { roomId } = await context.params;
    if (!roomId) {
      return NextResponse.json({ success: false, error: 'roomId is required' }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const content = typeof body?.content === 'string' ? body.content.trim() : '';

    if (!content) {
      return NextResponse.json({ success: false, error: 'Message content cannot be empty.' }, { status: 400 });
    }
    if (content.length > CHAT_MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          error: `Message cannot exceed ${CHAT_MAX_MESSAGE_LENGTH} characters.`,
        },
        { status: 400 }
      );
    }

    const room = await prisma.chatRoom.findUnique({
      where: { id: roomId },
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            email: true,
            fcmToken: true,
          },
        },
        tutor: {
          select: {
            id: true,
            userId: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                fcmToken: true,
              },
            },
          },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ success: false, error: 'Chat room not found' }, { status: 404 });
    }

    const isParent = room.parentId === user.id && user.role === 'PARENT';
    const isTutor = room.tutor.userId === user.id && user.role === 'TUTOR';
    const isAdmin = user.role === 'SUPER_ADMIN';

    if (!isParent && !isTutor && !isAdmin) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const now = new Date();
    const senderRole = isParent ? 'PARENT' : isTutor ? 'TUTOR' : 'SUPER_ADMIN';
    const senderName = user.name || (isParent ? room.parent.name : isTutor ? room.tutor.user.name : 'Support Admin');
    const preview = content.slice(0, 160);

    const [message, updatedRoom] = await prisma.$transaction([
      prisma.chatMessage.create({
        data: {
          roomId: room.id,
          senderId: user.id,
          senderRole,
          senderName,
          content,
        },
      }),
      prisma.chatRoom.update({
        where: { id: room.id },
        data: {
          messageCount: { increment: 1 },
          lastMessageText: preview,
          lastMessageAt: now,
          ...(isParent ? { tutorUnreadCount: { increment: 1 } } : {}),
          ...(isTutor ? { parentUnreadCount: { increment: 1 } } : {}),
        },
        select: {
          id: true,
          messageCount: true,
          longChatAlertSent: true,
          lastEmailNotifiedAt: true,
          approxDistanceKm: true,
        },
      }),
    ]);

    // Non-blocking Telegram long-chat alert (fires once per room atomically)
    if (!updatedRoom.longChatAlertSent && updatedRoom.messageCount >= CHAT_LONG_ALERT_THRESHOLD) {
      prisma.chatRoom
        .updateMany({
          where: { id: room.id, longChatAlertSent: false },
          data: { longChatAlertSent: true },
        })
        .then((res) => {
          if (res.count > 0) {
            return sendTelegramLongChatAlert({
              roomId: room.id,
              parentName: room.parent.name,
              tutorName: room.tutor.user.name,
              messageCount: updatedRoom.messageCount,
              approxDistanceKm: updatedRoom.approxDistanceKm ?? undefined,
            });
          }
        })
        .catch((err) => {
          console.error('[TELEGRAM_LONG_CHAT_ALERT_ERROR]:', err);
        });
    }

    // Non-blocking unread email notification with cooldown
    const recipient = isParent
      ? {
          id: room.tutor.user.id,
          email: room.tutor.user.email,
          name: room.tutor.user.name,
          fcmToken: room.tutor.user.fcmToken,
          dashboardPath: '/tutor/profile',
        }
      : isTutor
        ? {
            id: room.parent.id,
            email: room.parent.email,
            name: room.parent.name,
            fcmToken: room.parent.fcmToken,
            dashboardPath: '/parent/dashboard',
          }
        : null;

    // Non-blocking Firebase Web Push notification (latest logged-in device)
    if (recipient?.fcmToken) {
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'https://tuitionforhome.com';
      const pushUrl = `${baseUrl.replace(/\/$/, '')}${recipient.dashboardPath}?tab=chats&roomId=${room.id}`;
      sendPushNotification({
        userId: recipient.id,
        token: recipient.fcmToken,
        title: `New message from ${senderName}`,
        body: preview.slice(0, 120),
        url: pushUrl,
      }).catch(() => {});
    }

    if (recipient?.email) {
      const cooldownCutoff = new Date(now.getTime() - CHAT_EMAIL_COOLDOWN_MS);
      const canNotify =
        !room.lastEmailNotifiedAt || room.lastEmailNotifiedAt.getTime() <= cooldownCutoff.getTime();

      if (canNotify) {
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'https://tuitionforhome.com';
        const roomUrl = `${baseUrl.replace(/\/$/, '')}${recipient.dashboardPath}?tab=chats&roomId=${room.id}`;

        prisma.chatRoom
          .updateMany({
            where: {
              id: room.id,
              OR: [
                { lastEmailNotifiedAt: null },
                { lastEmailNotifiedAt: { lte: cooldownCutoff } },
              ],
            },
            data: { lastEmailNotifiedAt: now },
          })
          .then((res) => {
            if (res.count > 0) {
              return sendUnreadChatEmail({
                toEmail: recipient.email,
                toName: recipient.name,
                senderName,
                previewText: preview,
                roomUrl,
              });
            }
          })
          .catch((err) => {
            console.error('[UNREAD_CHAT_EMAIL_ERROR]:', err);
          });
      }
    }

    return NextResponse.json({ success: true, message }, { status: 201 });
  } catch (err) {
    console.error('[CHAT_MESSAGES_POST_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Failed to send message' }, { status: 500 });
  }
}
