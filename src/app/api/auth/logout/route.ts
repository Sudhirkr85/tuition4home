import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

/**
 * Clears the HttpOnly `tfh_session` cookie on logout so no stale role cookie remains in the browser.
 */
export async function POST() {
  const res = NextResponse.json({ success: true });
  return clearSessionCookie(res);
}
