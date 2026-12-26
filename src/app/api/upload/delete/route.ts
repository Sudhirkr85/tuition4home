import { NextResponse } from 'next/server';
import { deleteFromCloudinary } from '@/lib/cloudinary';
import { verifyAdmin } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Only Super Admin can delete assets' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { publicId, resourceType = 'image' } = body;

    if (!publicId) {
      return NextResponse.json({ success: false, error: 'publicId is required' }, { status: 400 });
    }

    const res = await deleteFromCloudinary(publicId, resourceType as any);

    return NextResponse.json({
      success: res.success,
      result: res.result,
      message: 'Asset permanently removed from Cloudinary storage.',
    });
  } catch (error: any) {
    console.error('Delete Asset API Error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to delete asset' }, { status: 500 });
  }
}
