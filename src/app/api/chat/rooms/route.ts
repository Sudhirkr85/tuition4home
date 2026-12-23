import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/admin-auth';
import { calculateHaversineKm } from '@/lib/geo';
import { CHAT_DAILY_NEW_ROOMS_LIMIT } from '@/lib/constants';
import { sendTelegramNewChatAlert } from '@/lib/telegram';

const ROOM_INCLUDE = {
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
      latitude: true,
      longitude: true,
      user: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          image: true,
        },
      },
    },
  },
} as const;

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role === 'SUPER_ADMIN') {
      const rooms = await prisma.chatRoom.findMany({
        include: ROOM_INCLUDE,
        orderBy: { lastMessageAt: 'desc' },
      });
      return NextResponse.json({ success: true, rooms });
    }

    if (user.role === 'PARENT') {
      const rooms = await prisma.chatRoom.findMany({
        where: { parentId: user.id },
        include: ROOM_INCLUDE,
        orderBy: { lastMessageAt: 'desc' },
      });
      return NextResponse.json({ success: true, rooms });
    }

    if (user.role === 'TUTOR') {
      const tutorProfile = await prisma.tutorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!tutorProfile) {
        return NextResponse.json({ success: true, rooms: [] });
      }
      const rooms = await prisma.chatRoom.findMany({
        where: { tutorId: tutorProfile.id },
        include: ROOM_INCLUDE,
        orderBy: { lastMessageAt: 'desc' },
      });
      return NextResponse.json({ success: true, rooms });
    }

    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  } catch (err) {
    console.error('[CHAT_ROOMS_GET_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Failed to load chat rooms' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'PARENT') {
      const roleLabel = user.role === 'SUPER_ADMIN' ? 'Admin' : 'Tutor';
      return NextResponse.json(
        {
          success: false,
          currentRole: user.role,
          error: `You are currently signed in as ${roleLabel}. Please switch to a Parent account to start a new chat.`,
        },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const tutorId = typeof body?.tutorId === 'string' ? body.tutorId.trim() : '';
    if (!tutorId) {
      return NextResponse.json({ success: false, error: 'tutorId is required' }, { status: 400 });
    }

    const parentLat =
      typeof body?.parentLatitude === 'number' && Number.isFinite(body.parentLatitude)
        ? body.parentLatitude
        : null;
    const parentLng =
      typeof body?.parentLongitude === 'number' && Number.isFinite(body.parentLongitude)
        ? body.parentLongitude
        : null;
    const parentLocality =
      typeof body?.parentLocality === 'string' && body.parentLocality.trim().length > 0
        ? body.parentLocality.trim().slice(0, 160)
        : null;

    // Return existing room if already created
    const existingRoom = await prisma.chatRoom.findUnique({
      where: {
        parentId_tutorId: {
          parentId: user.id,
          tutorId,
        },
      },
      include: ROOM_INCLUDE,
    });
    if (existingRoom) {
      return NextResponse.json({ success: true, room: existingRoom, existing: true });
    }

    // Verify tutor exists
    const tutor = await prisma.tutorProfile.findUnique({
      where: { id: tutorId },
      select: {
        id: true,
        latitude: true,
        longitude: true,
        user: { select: { name: true } },
      },
    });
    if (!tutor) {
      return NextResponse.json({ success: false, error: 'Tutor not found' }, { status: 404 });
    }

    // Daily new room rate limit per parent
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentCount = await prisma.chatRoom.count({
      where: {
        parentId: user.id,
        createdAt: { gte: since },
      },
    });
    if (recentCount >= CHAT_DAILY_NEW_ROOMS_LIMIT) {
      return NextResponse.json(
        {
          success: false,
          error: `Daily limit reached. You can start up to ${CHAT_DAILY_NEW_ROOMS_LIMIT} new tutor chats per 24 hours.`,
        },
        { status: 429 }
      );
    }

    // Compute approximate distance only when real coordinates exist on both sides
    let approxDistanceKm: number | null = null;
    if (
      parentLat !== null &&
      parentLng !== null &&
      typeof tutor.latitude === 'number' &&
      typeof tutor.longitude === 'number' &&
      Number.isFinite(tutor.latitude) &&
      Number.isFinite(tutor.longitude)
    ) {
      const km = calculateHaversineKm(parentLat, parentLng, tutor.latitude, tutor.longitude);
      approxDistanceKm = Math.round(km * 10) / 10;
    }

    const room = await prisma.chatRoom.create({
      data: {
        parentId: user.id,
        tutorId,
        status: 'ACTIVE',
        approxDistanceKm,
        parentLocality,
      },
      include: ROOM_INCLUDE,
    });

    // Non-blocking Telegram notification for admin awareness
    sendTelegramNewChatAlert({
      roomId: room.id,
      parentName: room.parent.name,
      parentPhone: room.parent.phone ?? undefined,
      tutorName: room.tutor.user.name,
      approxDistanceKm: room.approxDistanceKm ?? undefined,
      parentLocality: room.parentLocality ?? undefined,
    }).catch((err) => {
      console.error('[TELEGRAM_NEW_CHAT_ALERT_ERROR]:', err);
    });

    return NextResponse.json({ success: true, room, existing: false }, { status: 201 });
  } catch (err) {
    console.error('[CHAT_ROOMS_POST_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Failed to create chat room' }, { status: 500 });
  }
}
