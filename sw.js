/* Hiên Nhà Bun — service worker: cho trang mở được như một ứng dụng, cả khi mạng chập chờn hay mất mạng.
   - Tệp của trang (index.html, css, js, ảnh): luôn lấy bản mới từ mạng trước, nên mỗi lần cập nhật web là ứng dụng có ngay.
     Chỉ dùng bản đã lưu khi mất mạng, hoặc khi mạng chậm quá 3 giây (bản mới vẫn được lưu cho lần mở sau).
   - Thư viện Supabase trên CDN: dùng bản đã lưu, cập nhật ngầm.
   - Không bao giờ lưu hay chặn: máy chủ tài khoản (Supabase), config.json, /api/. Dữ liệu và xu luôn đi thẳng tới máy chủ.
   Chỉ đổi VERSION khi đổi cách lưu; cập nhật trang bình thường không cần đổi. */
const VERSION = 'v1';
const CACHE = 'hien-nha-bun-' + VERSION;
const CDN = ['https://cdn.jsdelivr.net'];
const SLOW_MS = 3000;

// Cài: lưu sẵn trang chính và các tệp nó dùng (đọc từ chính index.html, không cần giữ danh sách riêng)
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch('./', { cache: 'no-cache' });
      if (res.ok) {
        const html = await res.clone().text();
        await cache.put('./', res);
        const urls = [...html.matchAll(/(?:src|href)="([^"#?]+\.(?:js|css|png|svg|webmanifest))"/g)].map((m) => m[1])
          .filter((u) => !/^https?:/.test(u) || CDN.some((h) => u.startsWith(h + '/')));
        await Promise.all(urls.map((u) => cache.add(new Request(u, { cache: 'no-cache', mode: /^https?:/.test(u) ? 'cors' : 'same-origin' })).catch(() => {})));
      }
    } catch (err) { /* đang mất mạng: các tệp sẽ được lưu dần ở lần mở sau */ }
    await self.skipWaiting();
  })());
});

// Kích hoạt: xóa bộ lưu của phiên bản cũ và nhận quản lý các trang đang mở ngay
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('hien-nha-bun-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // nhạc mưa phát theo từng đoạn: để trình duyệt tự lo
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (/\/config\.json$/.test(url.pathname) || url.pathname.includes('/api/')) return;
    event.respondWith(fresh(event, req.mode === 'navigate' ? './' : req));
    return;
  }
  if (CDN.includes(url.origin)) event.respondWith(cdn(event));
});

// Mạng trước, bản đã lưu khi mất mạng hoặc mạng quá chậm. Mọi lần mở trang (kể cả có ?code=... từ email) dùng chung bản index đã lưu.
async function fresh(event, key) {
  const cache = await caches.open(CACHE);
  const net = fetch(event.request).then((res) => {
    if (res.status === 200 && res.type === 'basic') event.waitUntil(cache.put(key, res.clone()));
    return res;
  });
  const saved = await cache.match(key, { ignoreSearch: key === './' });
  if (!saved) return net;
  event.waitUntil(net.catch(() => {}));
  return Promise.race([net.catch(() => saved), new Promise((done) => setTimeout(() => done(saved), SLOW_MS))]);
}

// Thư viện trên CDN (phiên bản cố định, có kiểm tra toàn vẹn): dùng bản đã lưu, tải lại ngầm
async function cdn(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request);
  const net = fetch(event.request).then((res) => {
    if (res.ok && res.type === 'cors') event.waitUntil(cache.put(event.request, res.clone()));
    return res;
  });
  if (!saved) return net;
  event.waitUntil(net.catch(() => {}));
  return saved;
}
