import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import prisma from '@/lib/prisma';

function getFirebaseAdmin(): App | null {
  const existing = getApps();
  if (existing.length > 0) {
    return existing[0];
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
}

export async function sendPushNotification(params: {
  userId: string;
  token: string | null | undefined;
  title: string;
  body: string;
  url: string;
}): Promise<boolean> {
  if (!params.token) return false;
  const app = getFirebaseAdmin();
  if (!app) return false;

  try {
    await getMessaging(app).send({
      token: params.token,
      notification: {
        title: params.title,
        body: params.body,
      },
      data: {
        url: params.url,
      },
      webpush: {
        fcmOptions: {
          link: params.url,
        },
        notification: {
          icon: '/icon.png',
          badge: '/icon.png',
        },
      },
    });
    return true;
  } catch (err: any) {
    const code = err?.code || '';
    if (
      code === 'messaging/registration-token-not-registered' ||
      code === 'messaging/invalid-registration-token'
    ) {
      // Clear stale token automatically
      await prisma.user
        .update({ where: { id: params.userId }, data: { fcmToken: null } })
        .catch(() => {});
    } else {
      console.error('[FCM_PUSH_ERROR]:', code || err?.message);
    }
    return false;
  }
}
