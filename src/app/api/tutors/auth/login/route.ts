import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { setSessionCookie } from '@/lib/admin-auth';
import { checkRateLimit, getClientIp, tooManyRequestsResponse } from '@/lib/rate-limit';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { contact, password } = body; // contact can be email or mobile

    if (!contact || !password) {
      return NextResponse.json({ success: false, error: 'Email/Mobile and Password are required.' }, { status: 400 });
    }

    const cleanContact = contact.trim();
    const cleanEmail = cleanContact.toLowerCase();
    const ip = getClientIp(req);

    const ipLimit = checkRateLimit(`tutor-login:ip:${ip}`, 20, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return tooManyRequestsResponse(
        ipLimit.retryAfterSeconds,
        'Too many login attempts. Please wait a few minutes and try again.'
      );
    }
    const contactLimit = checkRateLimit(`tutor-login:contact:${cleanEmail}`, 10, 15 * 60 * 1000);
    if (!contactLimit.allowed) {
      return tooManyRequestsResponse(
        contactLimit.retryAfterSeconds,
        'Too many failed login attempts for this account. Please try again in 15 minutes.'
      );
    }

    // Find the user by email or mobile number
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { phone: cleanContact }
        ]
      },
      include: {
        tutorProfile: true
      }
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          code: 'NOT_REGISTERED',
          error: 'No tutor account found with this email or mobile number. Please register first.',
        },
        { status: 404 }
      );
    }

    if (user.role !== 'TUTOR') {
      return NextResponse.json(
        {
          success: false,
          code: 'ROLE_MISMATCH',
          error:
            'This email is registered as a Parent account. One email can only be used for either a Parent or a Tutor account. Please use a different email for Tutor login.',
        },
        { status: 403 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        {
          success: false,
          error: 'This account uses Google Sign-In or Email OTP. Please use "Continue with Google" or "Email OTP" to log in.',
        },
        { status: 401 }
      );
    }

    // Compare the password hash
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return NextResponse.json({ success: false, error: 'Invalid credentials. Please try again.' }, { status: 401 });
    }

    // Check if onboarding is complete
    let profile = user.tutorProfile;
    if (!profile) {
      profile = await prisma.tutorProfile.create({
        data: {
          userId: user.id,
          status: 'DRAFT',
          experienceYears: 0
        }
      });
    }

    const res = NextResponse.json({
      success: true,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isOnboardingComplete: profile.status !== 'DRAFT',
      message: 'Login successful. Welcome!'
    });

    return setSessionCookie(res, {
      userId: user.id,
      email: user.email,
      role: 'TUTOR',
      name: user.name,
    });

  } catch (error: any) {
    console.error('[TUTOR_LOGIN_API_ERROR]:', error);
    return NextResponse.json({
      success: false,
      error: 'An internal server error occurred during login.'
    }, { status: 500 });
  }
}
