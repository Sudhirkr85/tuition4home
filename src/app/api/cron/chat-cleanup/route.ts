import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';
import { CHAT_AUTO_DELETE_DAYS } from '@/lib/constants';

function isValidCronSecret(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;

  const token = authHeader.slice('Bearer '.length).trim();
  const tokenBuf = Buffer.from(token, 'utf8');
  const secretBuf = Buffer.from(secret, 'utf8');

  if (tokenBuf.length !== secretBuf.length) return false;
  return crypto.timingSafeEqual(tokenBuf, secretBuf);
}

async function handleCleanup(req: Request) {
  try {
    const authorizedByCron = isValidCronSecret(req);
    const admin = authorizedByCron ? null : await verifyAdmin(req);

    if (!authorizedByCron && !admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const cutoff = new Date(Date.now() - CHAT_AUTO_DELETE_DAYS * 24 * 60 * 60 * 1000);

    const deletedMessages = await prisma.chatMessage.deleteMany({
      where: {
        room: {
          lastMessageAt: { lt: cutoff },
        },
      },
    });

    const deletedRooms = await prisma.chatRoom.deleteMany({
      where: {
        lastMessageAt: { lt: cutoff },
      },
    });

    return NextResponse.json({
      success: true,
      deletedRooms: deletedRooms.count,
      deletedMessages: deletedMessages.count,
      cutoff: cutoff.toISOString(),
    });
  } catch (err) {
    console.error('[CHAT_CLEANUP_ERROR]:', err);
    return NextResponse.json({ success: false, error: 'Cleanup failed' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return handleCleanup(req);
}

export async function POST(req: Request) {
  return handleCleanup(req);
}
