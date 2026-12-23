import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import prisma from '@/lib/prisma';
import { setSessionCookie, clearSessionCookie, SessionRole } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

/**
 * Syncs a verified NextAuth Google session into our signed HttpOnly `tfh_session` cookie
 * and enforces strict 1-Email = 1-Role separation.
 */
export async function POST(req: NextRequest) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });

    const email = typeof token?.email === 'string' ? token.email.toLowerCase().trim() : '';
    if (!email) {
      return NextResponse.json(
        { success: false, error: 'No active Google session found.' },
        { status: 401 }
      );
    }

    let expectedRole: 'PARENT' | 'TUTOR' | null = null;
    try {
      const body = await req.json();
      if (body?.expectedRole === 'PARENT' || body?.expectedRole === 'TUTOR') {
        expectedRole = body.expectedRole;
      }
    } catch {
      // Optional body
    }

    const dbUser = await prisma.user.findUnique({
      where: { email },
      include: { tutorProfile: { select: { id: true, status: true } } },
    });

    if (!dbUser) {
      return NextResponse.json(
        { success: false, error: 'Account not found. Please sign in again.' },
        { status: 404 }
      );
    }

    const hasTutorProfile = Boolean(dbUser.tutorProfile);
    const effectiveRole: SessionRole = hasTutorProfile
      ? 'TUTOR'
      : (dbUser.role as SessionRole);

    // Enforce strict 1-Email = 1-Role for Parent login
    if (expectedRole === 'PARENT' && effectiveRole === 'TUTOR') {
      const res = NextResponse.json(
        {
          success: false,
          code: 'ROLE_MISMATCH',
          actualRole: 'TUTOR',
          error:
            'This email is already registered as a Tutor account. One email can only be used for either a Parent or a Tutor account. Please use a different email for Parent login, or sign in via the Tutor Portal.',
        },
        { status: 409 }
      );
      return clearSessionCookie(res);
    }

    const res = NextResponse.json({
      success: true,
      user: {
        userId: dbUser.id,
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        phone: dbUser.phone || '',
        image: dbUser.image || '',
        role: effectiveRole,
        hasTutorProfile,
      },
    });

    return setSessionCookie(res, {
      userId: dbUser.id,
      email: dbUser.email,
      role: effectiveRole,
      name: dbUser.name,
    });
  } catch (err) {
    console.error('[SESSION_SYNC_ERROR]:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to sync session. Please try again.' },
      { status: 500 }
    );
  }
}
