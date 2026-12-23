/**
 * Telegram Notification Service for TuitionForHome
 * Dispatches real-time alerts for Parent Leads, Teacher Registrations, and Chat Events.
 */

interface SendTelegramMessageOptions {
  text: string;
  buttons?: Array<Array<{ text: string; url: string }>>;
}

export async function sendTelegramNotification({ text, buttons }: SendTelegramMessageOptions): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || !chatId) {
    console.warn('[TELEGRAM] Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID; skipping alert.');
    return false;
  }

  try {
    const buildPayload = (targetChatId: string | number) => {
      const p: Record<string, unknown> = {
        chat_id: targetChatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      };
      if (buttons && buttons.length > 0) {
        p.reply_markup = {
          inline_keyboard: buttons,
        };
      }
      return p;
    };

    let response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPayload(chatId)),
    });

    let data = await response.json();

    // If Telegram upgraded a group to a supergroup, automatically retry with migrate_to_chat_id
    if (!data.ok && data.parameters?.migrate_to_chat_id) {
      const newSupergroupId = data.parameters.migrate_to_chat_id;
      response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(newSupergroupId)),
      });
      data = await response.json();
    }

    if (!data.ok) {
      console.error('[TELEGRAM_API_RESPONSE_ERROR]:', data);
    }
    return Boolean(data.ok);
  } catch (error) {
    console.error('[TELEGRAM_ALERT_ERROR]:', error);
    return false;
  }
}

/**
 * Sends an instant Telegram alert when a new parent lead is submitted.
 */
export async function sendTelegramLeadAlert(lead: {
  parentName: string;
  parentPhone: string;
  locality?: string;
  formattedAddress?: string;
  latitude?: number | null;
  longitude?: number | null;
  gradeClass: string;
  subjectsNeeded: string[];
  preferredMode: string;
  requestedTutorName?: string;
}) {
  const cleanPhone = lead.parentPhone.replace(/\D/g, '').slice(-10);
  const locationText = lead.formattedAddress || lead.locality || 'Gurgaon';
  const subjectsText = lead.subjectsNeeded.length > 0 ? lead.subjectsNeeded.join(', ') : 'Not specified';

  const text = `🚨 <b>NEW STUDENT / PARENT LEAD</b>\n\n` +
    `👤 <b>Parent Name:</b> ${lead.parentName}\n` +
    `📞 <b>Phone:</b> +91 ${cleanPhone}\n` +
    `📍 <b>Locality:</b> ${locationText}\n` +
    `📚 <b>Class & Subjects:</b> ${lead.gradeClass} — ${subjectsText}\n` +
    `🎯 <b>Teaching Mode:</b> ${lead.preferredMode === 'OFFLINE_HOME' ? '🏡 Offline Home Tuition' : lead.preferredMode === 'ONLINE_LIVE' ? '💻 Online Live' : '✨ Both Home & Online'}\n` +
    (lead.requestedTutorName ? `👨‍🏫 <b>Requested Tutor:</b> ${lead.requestedTutorName}\n` : '') +
    `\n⏰ <i>Received at: ${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</i>`;

  const buttons: Array<Array<{ text: string; url: string }>> = [
    [
      { text: '💬 WhatsApp Parent', url: `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${lead.parentName}, this is regarding your home tuition inquiry on TuitionForHome (SSSAM Academy).`)}` },
      ...(lead.latitude && lead.longitude
        ? [{ text: '🗺️ Map', url: `https://www.google.com/maps?q=${lead.latitude},${lead.longitude}` }]
        : []),
    ],
    [
      { text: '🛡️ Admin Panel', url: 'https://tuitionforhome.com/admin' },
    ],
  ];

  return sendTelegramNotification({ text, buttons });
}

/**
 * Sends an instant Telegram alert when a new teacher registers or submits profile for verification.
 */
export async function sendTelegramTutorAlert(tutor: {
  name: string;
  phone: string;
  email?: string;
  highestDegree?: string;
  teachingMode?: string;
  subjects?: string[];
  serviceAreas?: string[];
  experienceYears?: number;
  travelRadiusKm?: number;
}) {
  const cleanPhone = tutor.phone.replace(/\D/g, '').slice(-10);
  const subjectsText = tutor.subjects && tutor.subjects.length > 0 ? tutor.subjects.join(', ') : 'Not specified';
  const sectorsText = tutor.serviceAreas && tutor.serviceAreas.length > 0 ? tutor.serviceAreas.slice(0, 5).join(', ') : 'Gurgaon';

  const text = `👨‍🏫 <b>NEW TEACHER REGISTRATION</b>\n\n` +
    `👤 <b>Teacher Name:</b> ${tutor.name}\n` +
    `📞 <b>Phone:</b> +91 ${cleanPhone}\n` +
    (tutor.email ? `📧 <b>Email:</b> ${tutor.email}\n` : '') +
    `🎓 <b>Degree:</b> ${tutor.highestDegree || 'Graduate'}\n` +
    `⏳ <b>Experience:</b> ${tutor.experienceYears ?? 0} Years\n` +
    `📚 <b>Subjects:</b> ${subjectsText}\n` +
    `📍 <b>Preferred Sectors:</b> ${sectorsText}\n` +
    `🚗 <b>Travel Radius:</b> ${tutor.travelRadiusKm || 5} km\n` +
    `🎯 <b>Mode:</b> ${tutor.teachingMode || 'OFFLINE_HOME'}\n` +
    `\n⏰ <i>Registered at: ${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</i>`;

  const buttons: Array<Array<{ text: string; url: string }>> = [
    [
      { text: '💬 WhatsApp Teacher', url: `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${tutor.name}, welcome to TuitionForHome! We received your tutor registration.`)}` },
    ],
    [
      { text: '🛡️ Admin Panel', url: 'https://tuitionforhome.com/admin' },
    ],
  ];

  return sendTelegramNotification({ text, buttons });
}

/**
 * Sends a Telegram alert when a parent starts a new direct chat with a tutor.
 */
export async function sendTelegramNewChatAlert(chat: {
  roomId: string;
  parentName: string;
  parentPhone?: string | null;
  tutorName: string;
  approxDistanceKm?: number | null;
  parentLocality?: string | null;
}) {
  const cleanPhone = chat.parentPhone ? chat.parentPhone.replace(/\D/g, '').slice(-10) : '';
  const distanceText = typeof chat.approxDistanceKm === 'number'
    ? `${chat.approxDistanceKm.toFixed(1)} km`
    : 'Not specified';

  const text = `💬 <b>NEW DIRECT CHAT STARTED</b>\n\n` +
    `👨‍👩‍👧 <b>Parent:</b> ${chat.parentName}\n` +
    (cleanPhone ? `📞 <b>Parent Phone:</b> +91 ${cleanPhone}\n` : '') +
    `👨‍🏫 <b>Tutor:</b> ${chat.tutorName}\n` +
    `📍 <b>Locality:</b> ${chat.parentLocality || 'Not specified'}\n` +
    `📏 <b>Approx Distance:</b> ${distanceText}\n` +
    `🆔 <b>Room ID:</b> <code>${chat.roomId}</code>\n` +
    `\n⏰ <i>Started at: ${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</i>`;

  const buttons: Array<Array<{ text: string; url: string }>> = [
    [
      ...(cleanPhone
        ? [{ text: '💬 WhatsApp Parent', url: `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${chat.parentName}, this is TuitionForHome Support regarding your chat with ${chat.tutorName}.`)}` }]
        : []),
      { text: '🛡️ Admin Panel', url: `https://tuitionforhome.com/admin?tab=chats&roomId=${encodeURIComponent(chat.roomId)}` },
    ],
  ];

  return sendTelegramNotification({ text, buttons });
}

/**
 * Sends a Telegram alert when a parent–tutor chat crosses the long-chat threshold.
 */
export async function sendTelegramLongChatAlert(chat: {
  roomId: string;
  parentName: string;
  tutorName: string;
  messageCount: number;
  approxDistanceKm?: number | null;
}) {
  const distanceText = typeof chat.approxDistanceKm === 'number'
    ? `${chat.approxDistanceKm.toFixed(1)} km`
    : 'Not specified';

  const text = `🔥 <b>HIGH-ENGAGEMENT CHAT ALERT</b>\n\n` +
    `👨‍👩‍👧 <b>Parent:</b> ${chat.parentName}\n` +
    `👨‍🏫 <b>Tutor:</b> ${chat.tutorName}\n` +
    `💬 <b>Messages:</b> ${chat.messageCount}\n` +
    `📏 <b>Approx Distance:</b> ${distanceText}\n` +
    `🆔 <b>Room ID:</b> <code>${chat.roomId}</code>\n` +
    `\n⏰ <i>Flagged at: ${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST</i>`;

  const buttons: Array<Array<{ text: string; url: string }>> = [
    [
      { text: '🛡️ Review in Admin Panel', url: `https://tuitionforhome.com/admin?tab=chats&roomId=${encodeURIComponent(chat.roomId)}` },
    ],
  ];

  return sendTelegramNotification({ text, buttons });
}
