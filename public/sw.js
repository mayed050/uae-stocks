/* Service Worker — المنصة تعمل بلا اتصال بآخر بيانات محفوظة.
 *
 * الاستراتيجيات:
 * - صفحة HTML (التنقّل): الشبكة أولًا ثم المخزّن — فلا يعلق المستخدم على نسخة قديمة بعد كل نشر، لأن HTML الجديد
 *   يشير إلى ملفات assets/ الجديدة (أسماؤها مُجزّأة بالمحتوى).
 * - ملفات assets/ والخطوط والأيقونات: المخزّن أولًا — اسمها يتغيّر مع محتواها فلا تتقادم.
 * - ملفات البيانات (*.json): الشبكة أولًا ثم المخزّن — الأحدث دائمًا، وآخر نسخة سليمة عند انقطاع الاتصال.
 * - أي طلب لنطاق آخر (الشعارات، TradingView): لا يُعترض.
 */
const VERSION = 'v1'
const STATIC = `static-${VERSION}`
const DATA = `data-${VERSION}`
const SCOPE = new URL(self.registration.scope)

self.addEventListener('install', (event) => {
  // نسخة HTML الأولى لتعمل الزيارة التالية بلا اتصال
  event.waitUntil(caches.open(STATIC).then((c) => c.add(SCOPE.pathname)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== DATA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function networkFirst(req, cacheName, fallbackKey) {
  const cache = await caches.open(cacheName)
  try {
    const res = await fetch(req, { cache: 'no-store' })
    if (res.ok) cache.put(fallbackKey ?? req, res.clone())
    return res
  } catch (err) {
    const hit = await cache.match(fallbackKey ?? req, { ignoreSearch: true })
    if (hit) return hit
    throw err
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(STATIC)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, STATIC, SCOPE.pathname))
  } else if (url.pathname.endsWith('.json') || url.pathname.endsWith('.ics')) {
    event.respondWith(networkFirst(req, DATA))
  } else if (url.pathname.includes('/assets/') || /\.(woff2?|png|svg|webmanifest)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req))
  }
})
