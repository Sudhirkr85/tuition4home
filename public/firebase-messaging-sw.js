/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyCHts-LlUuIXBqHoYFVYMeS2g3qv4Ip9zU',
  authDomain: 'tuitionforhome.firebaseapp.com',
  projectId: 'tuitionforhome',
  storageBucket: 'tuitionforhome.firebasestorage.app',
  messagingSenderId: '684688682910',
  appId: '1:684688682910:web:ee7ccf34b4be72b0e0708f',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'TuitionForHome';
  const options = {
    body: payload.notification?.body || 'You have a new chat message.',
    icon: '/icon.png',
    badge: '/icon.png',
    data: {
      url: payload.data?.url || '/parent/dashboard?tab=chats',
    },
  };
  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
