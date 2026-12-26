import { NextResponse } from 'next/server';
import { sendTelegramNotification } from '@/lib/telegram';
import prisma from '@/lib/prisma';
import { DEFAULT_SUPPORT_PHONE } from '@/lib/constants';
import { checkRateLimit, getClientIp, tooManyRequestsResponse } from '@/lib/rate-limit';

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`help-submit:ip:${ip}`, 5, 10 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequestsResponse(
        limit.retryAfterSeconds,
        'You have submitted several support requests recently. Please wait a few minutes.'
      );
    }

    const body = await req.json();
    const category = typeof body?.category === 'string' ? body.category.trim().slice(0, 80) : 'General';
    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const phone = typeof body?.phone === 'string' ? body.phone.replace(/\D/g, '').slice(-10) : '';
    const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1000) : '';

    if (!name || phone.length < 10 || !message) {
      return NextResponse.json(
        { success: false, error: 'Please provide your name, 10-digit mobile number, and issue details.' },
        { status: 400 }
      );
    }

    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const text =
      `🆘 <b>HELP / SUPPORT REQUEST</b>\n\n` +
      `🏷️ <b>Topic:</b> ${escapeHtml(category)}\n` +
      `👤 <b>Name:</b> ${escapeHtml(name)}\n` +
      `📞 <b>Phone:</b> +91 ${phone}\n` +
      `📝 <b>Issue:</b> ${escapeHtml(message)}\n` +
      `\n⏰ <i>${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</i>`;

    await sendTelegramNotification({
      text,
      buttons: [
        [
          {
            text: '💬 WhatsApp User',
            url: `https://wa.me/91${phone}?text=${encodeURIComponent(`Hello ${name}, regarding your TuitionForHome support request (${category}).`)}`,
          },
          {
            text: '🛡️ Admin Panel',
            url: 'https://tuitionforhome.com/admin',
          },
        ],
      ],
    }).catch(() => {});

    let supportPhone = DEFAULT_SUPPORT_PHONE;
    try {
      const cfg = await prisma.platformConfig.findUnique({
        where: { id: 'global_config' },
        select: { helplinePhones: true },
      });
      if (cfg?.helplinePhones) supportPhone = cfg.helplinePhones;
    } catch {}

    return NextResponse.json({
      success: true,
      supportPhone,
    });
  } catch (err) {
    console.error('[HELP_API_ERROR]:', err);
    return NextResponse.json(
      { success: false, error: 'Could not submit your request. Please try again.' },
      { status: 500 }
    );
  }
}
