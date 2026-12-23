import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser, verifyAdmin } from '@/lib/admin-auth';
import { DEFAULT_SUPPORT_PHONE } from '@/lib/constants';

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
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            image: true,
          },
        },
        tutor: {
          select: {
            id: true,
            userId: true,
            subjects: true,
            serviceAreas: true,
            avatarUrl: true,
            formattedAddress: true,
            user: {
              select: {
                id: true,
                name: true,
                phone: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ success: false, error: 'Chat room not found' }, { status: 404 });
    }

    const isAllowed =
      user.role === 'SUPER_ADMIN' ||
      room.parentId === user.id ||
      room.tutor.userId === user.id;

    if (!isAllowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const config = await prisma.platformConfig.findUnique({
      where: { id: 'global_config' },
      select: { helplinePhones: true },
    });
    const supportPhone =
      config?.helplinePhones && config.helplinePhones.trim().length > 0
        ? config.helplinePhones.trim()
        : DEFAULT_SUPPORT_PHONE;

    return NextResponse.json({ success: true, room, supportPhone });
  } catch (err) {
    console.error('[CHAT_ROOM_GET_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Failed to load chat room' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { roomId } = await context.params;
    if (!roomId) {
      return NextResponse.json({ success: false, error: 'roomId is required' }, { status: 400 });
    }

    const existing = await prisma.chatRoom.findUnique({
      where: { id: roomId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Chat room not found' }, { status: 404 });
    }

    await prisma.chatRoom.delete({ where: { id: roomId } });

    return NextResponse.json({ success: true, deleted: true, roomId });
  } catch (err) {
    console.error('[CHAT_ROOM_DELETE_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete chat room' }, { status: 500 });
  }
}
