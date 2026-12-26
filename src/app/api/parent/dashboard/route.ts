import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const email = searchParams.get('email');

    const isAdmin = authUser.role === 'SUPER_ADMIN';
    if (!isAdmin) {
      if (userId && userId !== authUser.userId) {
        return NextResponse.json({ success: false, error: 'Forbidden.' }, { status: 403 });
      }
      if (email && email.toLowerCase().trim() !== authUser.email.toLowerCase().trim()) {
        return NextResponse.json({ success: false, error: 'Forbidden.' }, { status: 403 });
      }
    }

    const targetId = isAdmin && userId ? userId : (!isAdmin ? authUser.userId : null);
    const targetEmail = isAdmin && email ? email.toLowerCase().trim() : null;

    let user = null;
    if (targetId) {
      user = await prisma.user.findUnique({
        where: { id: targetId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          image: true,
          role: true,
          createdAt: true,
        }
      });
    }

    if (!user && targetEmail) {
      user = await prisma.user.findUnique({
        where: { email: targetEmail },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          image: true,
          role: true,
          createdAt: true,
        }
      });
    }

    if (!user) {
      return NextResponse.json({ success: false, error: 'Parent account not found.' }, { status: 404 });
    }

    // Fetch Reviews submitted by this parent
    const reviews = await prisma.review.findMany({
      where: { reviewerId: user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        tutorId: true,
        rating: true,
        comment: true,
        isApproved: true,
        createdAt: true,
        tutor: {
          select: {
            userId: true,
            avatarUrl: true,
            highestDegree: true,
            user: { select: { id: true, name: true } }
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      parent: user,
      leads: [],
      reviews: reviews.map(r => ({
        id: r.id,
        tutorId: r.tutorId,
        tutorUserId: r.tutor.userId,
        tutorName: r.tutor.user.name,
        tutorDegree: r.tutor.highestDegree || 'Verified Educator',
        tutorAvatar: r.tutor.avatarUrl || '',
        rating: r.rating,
        comment: r.comment,
        isApproved: r.isApproved,
        createdAt: r.createdAt
      }))
    });

  } catch (error: any) {
    console.error('[PARENT_DASHBOARD_API_ERROR]:', error);
    return NextResponse.json({ success: false, error: 'Failed to load parent dashboard data.' }, { status: 500 });
  }
}
