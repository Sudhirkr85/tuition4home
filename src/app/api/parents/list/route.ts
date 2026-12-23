import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyAdmin } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  // Enforce Admin Authentication to protect Parent PII
  const authUser = await verifyAdmin(req);
  if (!authUser) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin authentication required.' },
      { status: 401 }
    );
  }

  try {
    const rawParents = await prisma.user.findMany({
      where: { role: 'PARENT' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        emailVerified: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const parents = rawParents.map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      phone: p.phone || 'Not Provided',
      createdAt: new Date(p.createdAt).toISOString(),
      emailVerified: Boolean(p.emailVerified),
      totalInquiries: 0,
      activeTuitionsCount: 0,
      assignedTutors: [],
      leads: [],
    }));

    return NextResponse.json({
      success: true,
      count: parents.length,
      parents,
    });
  } catch (error: any) {
    console.error('[GET_PARENTS_LIST_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch registered parents' },
      { status: 500 }
    );
  }
}
