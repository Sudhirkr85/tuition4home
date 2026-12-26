import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    const body = await req.json();
    const { userId, name, phone, image } = body;

    if (userId && userId !== authUser.userId && authUser.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden.' }, { status: 403 });
    }

    const targetUserId = authUser.role === 'SUPER_ADMIN' && userId ? userId : authUser.userId;

    const updatedUser = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        name: name ? String(name).trim().slice(0, 100) : undefined,
        phone: phone ? String(phone).replace(/\D/g, '').slice(0, 10) : undefined,
        image: image !== undefined ? image : undefined,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        role: true,
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      user: updatedUser,
    });
  } catch (error: any) {
    console.error('[PARENT_PROFILE_UPDATE_ERROR]:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to update profile.',
    }, { status: 500 });
  }
}
