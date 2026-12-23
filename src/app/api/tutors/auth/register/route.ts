import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendTelegramTutorAlert } from '@/lib/telegram';
import bcrypt from 'bcryptjs';
import { setSessionCookie } from '@/lib/admin-auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, phone, password } = body;

    if (!name || !email || !phone || !password) {
      return NextResponse.json({ success: false, error: 'All fields are required.' }, { status: 400 });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ success: false, error: 'Invalid email address format.' }, { status: 400 });
    }

    // Validate phone number format (exactly 10 digits)
    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(phone)) {
      return NextResponse.json({ success: false, error: 'Mobile number must be exactly 10 digits.' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPhone = phone.trim();

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { phone: cleanPhone }
        ]
      }
    });

    if (existingUser) {
      if (existingUser.role === 'PARENT') {
        return NextResponse.json({
          success: false,
          code: 'ROLE_MISMATCH',
          error: 'This email or mobile number is already registered as a Parent account. One email can only be used for either a Parent or a Tutor account. Please use a different email.',
        }, { status: 409 });
      }
      return NextResponse.json({
        success: false,
        code: 'ALREADY_REGISTERED',
        error: 'A tutor with this email or mobile number is already registered. Please log in instead.',
      }, { status: 409 });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create User & Default TutorProfile in a database transaction
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: name.trim(),
          email: cleanEmail,
          phone: cleanPhone,
          passwordHash,
          role: 'TUTOR',
        }
      });

      const profile = await tx.tutorProfile.create({
        data: {
          userId: user.id,
          status: 'DRAFT', // Onboarding in progress
          experienceYears: 0,
        }
      });

      return { user, profile };
    });

    // Send instant Telegram alert to team on Step-1 Sign Up
    try {
      await sendTelegramTutorAlert({
        name: result.user.name,
        phone: cleanPhone,
        email: cleanEmail,
        highestDegree: 'Onboarding Started (Step 1)',
      });
    } catch (tgErr) {
      console.error('Failed to send Step-1 tutor Telegram alert:', tgErr);
    }

    const res = NextResponse.json({
      success: true,
      userId: result.user.id,
      name: result.user.name,
      email: result.user.email,
      role: result.user.role,
      message: 'Initial registration successful. Please complete your profile.'
    });

    return setSessionCookie(res, {
      userId: result.user.id,
      email: result.user.email,
      role: 'TUTOR',
      name: result.user.name,
    });

  } catch (error: any) {
    console.error('[TUTOR_REGISTER_API_ERROR]:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'An internal server error occurred during registration.' 
    }, { status: 500 });
  }
}
