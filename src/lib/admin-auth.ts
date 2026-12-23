import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const SESSION_COOKIE_NAME = 'tfh_session';

export type SessionRole = 'SUPER_ADMIN' | 'TUTOR' | 'PARENT';

export interface SessionInput {
  userId: string;
  email: string;
  role: SessionRole;
  name: string;
}

export interface SessionPayload extends SessionInput {
  iat: number;
  exp: number;
}

export interface AuthenticatedUser extends SessionInput {
  id: string;
}

export interface AuthenticatedAdminUser {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN';
}

const VALID_ROLES: ReadonlySet<SessionRole> = new Set<SessionRole>(['SUPER_ADMIN', 'TUTOR', 'PARENT']);

function getSessionSecret(): string {
  const envSecret =
    process.env.SESSION_SECRET ||
    process.env.ENCRYPTION_KEY ||
    process.env.NEXTAUTH_SECRET;

  if (envSecret && envSecret.trim().length > 0) {
    return envSecret.trim();
  }

  if (process.env.NODE_ENV !== 'production') {
    return 'tfh-dev-session-secret-not-for-production';
  }

  return '';
}

function getMaxAgeSeconds(role: SessionRole): number {
  const days = role === 'SUPER_ADMIN' ? 7 : 30;
  return days * 24 * 60 * 60;
}

function parseCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function signHmac(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

/**
 * Signs an HMAC-SHA256 session token for HttpOnly cookie storage.
 */
export function signSessionCookie(payload: SessionInput): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('SESSION_SECRET (or ENCRYPTION_KEY / NEXTAUTH_SECRET) must be configured in production.');
  }

  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionPayload = {
    userId: payload.userId,
    email: payload.email.toLowerCase().trim(),
    role: payload.role,
    name: payload.name,
    iat: now,
    exp: now + getMaxAgeSeconds(payload.role),
  };

  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const signature = signHmac(encoded, secret);
  return `${encoded}.${signature}`;
}

/**
 * Verifies signature and expiry of a signed session token.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const secret = getSessionSecret();
    if (!secret || !token || typeof token !== 'string') return null;

    const dotIndex = token.indexOf('.');
    if (dotIndex <= 0) return null;

    const encoded = token.slice(0, dotIndex);
    const providedSig = token.slice(dotIndex + 1);
    if (!encoded || !providedSig) return null;

    const expectedSig = signHmac(encoded, secret);
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded?.userId || !decoded?.email || !decoded?.role || !VALID_ROLES.has(decoded.role)) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (typeof decoded.exp !== 'number' || decoded.exp <= now) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

/**
 * Reads and verifies the signed HttpOnly `tfh_session` cookie from an incoming Request.
 */
export async function getAuthenticatedUser(req: Request): Promise<AuthenticatedUser | null> {
  try {
    const token = parseCookieValue(req.headers.get('cookie'), SESSION_COOKIE_NAME);
    if (!token) return null;

    const payload = verifySessionToken(token);
    if (!payload) return null;

    return {
      id: payload.userId,
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      name: payload.name,
    };
  } catch (err) {
    console.error('[AUTH_COOKIE_ERROR]:', err);
    return null;
  }
}

/**
 * Strictly validates that the request has a valid signed HttpOnly cookie with role SUPER_ADMIN.
 * Does NOT trust raw headers (x-admin-email, x-admin-id) or query parameters.
 */
export async function verifyAdmin(req: Request): Promise<AuthenticatedAdminUser | null> {
  try {
    const sessionUser = await getAuthenticatedUser(req);
    if (!sessionUser || sessionUser.role !== 'SUPER_ADMIN') {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!user || user.role !== 'SUPER_ADMIN') {
      return null;
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'SUPER_ADMIN',
    };
  } catch (err) {
    console.error('[ADMIN_AUTH_VERIFICATION_ERROR]:', err);
    return null;
  }
}

/**
 * Backwards-compatible alias that delegates strictly to `verifyAdmin` (SUPER_ADMIN only).
 */
export async function verifyAdminOrCounselor(req: Request): Promise<AuthenticatedAdminUser | null> {
  return verifyAdmin(req);
}

/**
 * Attaches the signed HttpOnly session cookie to a NextResponse.
 */
export function setSessionCookie(res: NextResponse, payload: SessionInput): NextResponse {
  const token = signSessionCookie(payload);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: getMaxAgeSeconds(payload.role),
  });
  return res;
}

/**
 * Clears the signed HttpOnly session cookie on a NextResponse.
 */
export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
