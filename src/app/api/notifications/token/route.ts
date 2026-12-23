import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!token || token.length < 20) {
      return NextResponse.json({ success: false, error: 'Invalid FCM token.' }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: authUser.userId },
      data: { fcmToken: token },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[SAVE_FCM_TOKEN_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Failed to save notification token.' }, { status: 500 });
  }
}
