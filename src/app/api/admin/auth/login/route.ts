import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { setSessionCookie } from '@/lib/admin-auth';
import { checkRateLimit, getClientIp, tooManyRequestsResponse } from '@/lib/rate-limit';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const ip = getClientIp(req);

    const ipLimit = checkRateLimit(`admin-login:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return tooManyRequestsResponse(
        ipLimit.retryAfterSeconds,
        'Too many admin login attempts. Please try again later.'
      );
    }
    const emailLimit = checkRateLimit(`admin-login:email:${cleanEmail}`, 5, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      return tooManyRequestsResponse(
        emailLimit.retryAfterSeconds,
        'Too many failed attempts for this account. Please try again in 15 minutes.'
      );
    }

    // Query database for admin user
    const adminUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!adminUser || adminUser.role !== 'SUPER_ADMIN' || !adminUser.passwordHash) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, adminUser.passwordHash);
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      success: true,
      message: 'Admin authentication successful',
      user: {
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
      },
    });

    return setSessionCookie(res, {
      userId: adminUser.id,
      email: adminUser.email,
      role: 'SUPER_ADMIN',
      name: adminUser.name,
    });
  } catch (error: any) {
    console.error('[ADMIN_LOGIN_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error during login' },
      { status: 500 }
    );
  }
}
