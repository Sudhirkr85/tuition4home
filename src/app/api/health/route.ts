import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1 as test`;

    return NextResponse.json({
      success: true,
      status: 'HEALTHY',
      serverTime: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[HEALTH_CHECK_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        status: 'UNHEALTHY',
        serverTime: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
