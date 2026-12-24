/**
 * Runs beside the web version of Strata, even while it is closed. It keeps the game's files, so that the page opens
 * without a connection, and shows notifications. The Android and iPhone apps do not use it.
 */
const KEPT = 'strata-files';
const SLOW = 4000;
const PAGE = '/';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  const first = async () => {
    const response = await fetch(PAGE);
    if (response.ok) await keep(await caches.open(KEPT), response);
  };
  e.waitUntil(first().catch(() => {}));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Google sign-in lives under /__/, and phones ask for music in parts, which must go straight through.
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return;
  if (e.request.mode === 'navigate' && url.pathname === PAGE) e.respondWith(page(e));
  else if (url.pathname.startsWith('/assets/')) e.respondWith(asset(e));
});

/** The newest page if the connection allows, and otherwise the one from last time. */
async function page(e) {
  const files = await caches.open(KEPT);
  const old = await files.match(PAGE);
  const fresh = fetch(e.request);
  e.waitUntil(fresh.then((response) => response.ok && keep(files, response.clone())).catch(() => {}));
  if (!old) return fresh;
  const late = new Promise((done) => setTimeout(done, SLOW, old));
  return Promise.race([fresh.then((r) => (r.ok ? r : old)), late]).catch(() => old);
}

/**
 * Keeps a new version of the page. First come the files it cannot open without, so that a version that only half
 * arrived never replaces one that works. Files that the new version no longer has are dropped.
 */
async function keep(files, response) {
  const html = await response.clone().text();
  const list = await (await fetch('/files.json', { cache: 'no-cache' })).json();
  const needed = new Set();
  const add = (name) => {
    const { file, css = [], imports = [] } = list[name];
    if (needed.has(file)) return;
    for (const path of [file, ...css]) needed.add(path);
    imports.forEach(add);
  };
  add('index.html');
  // A release may land between the two requests. The next visit then sorts it out.
  if (!html.includes(list['index.html'].file)) return;
  for (const path of needed) {
    if (await files.match(`/${path}`)) continue;
    const file = await fetch(`/${path}`);
    if (!file.ok) return;
    await files.put(`/${path}`, file);
  }
  await files.put(PAGE, response);
  const all = new Set(Object.values(list).flatMap((f) => [f.file, ...(f.css ?? []), ...(f.assets ?? [])]));
  for (const { url } of await files.keys()) {
    const path = new URL(url).pathname;
    if (path !== PAGE && !all.has(path.slice(1))) await files.delete(url);
  }
}

/** These files never change: a new version has a new name. */
async function asset(e) {
  const files = await caches.open(KEPT);
  const kept = await files.match(e.request);
  if (kept) return kept;
  const response = await fetch(e.request);
  if (response.ok) e.waitUntil(files.put(e.request, response.clone()).catch(() => {}));
  // A release has replaced the version that is open.
  else if (response.status === 404) (await self.clients.get(e.clientId))?.postMessage({ strata: 'old' });
  return response;
}

const isMatch = (id) => typeof id === 'string' && /^[a-z0-9]{12}$/.test(id);
const windows = () => self.clients.matchAll({ type: 'window' });

self.addEventListener('push', (e) => {
  let sent = {};
  try {
    sent = e.data.json();
  } catch {
    // An iPhone takes the permission away if a message shows nothing, so something is always shown.
  }
  const title = sent.notification?.title ?? 'Strata';
  const match = isMatch(sent.data?.match) ? sent.data.match : '';
  const about = sent.data?.about === 'chat' ? 'chat' : '';
  const show = async () => {
    await self.registration.showNotification(title, {
      body: sent.notification?.body ?? 'Something happened in one of your matches.',
      icon: '/icon-192.png',
      // A reminder replaces the one before it. Messages never take the place of a reminder.
      tag: about ? `chat-${match}` : match || 'test',
      renotify: true,
      data: { match, about },
    });
    for (const open of await windows())
      if (open.visibilityState === 'visible') open.postMessage({ strata: 'arrived', match, about, title });
  };
  e.waitUntil(show());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { match, about } = e.notification.data ?? {};
  const go = async () => {
    const [open] = await windows();
    if (!open)
      return self.clients.openWindow(match ? `/?match=${match}${about ? `&about=${about}` : ''}` : '/');
    open.postMessage({ strata: 'tapped', match, about, title: '' });
    await open.focus();
  };
  e.waitUntil(go());
});
