/* Hiên Nhà Bun — cài như ứng dụng (PWA): đăng ký service worker để mở được khi mất mạng,
   giữ lời mời cài của Chrome / Edge cho nút "Cài Hiên Nhà Bun" trong Cài đặt, và hướng dẫn từng loại máy.
   Không cần App Store hay CH Play: biểu tượng nằm ở màn hình chính, menu Start, thanh tác vụ hoặc Dock. */
(function () {
  'use strict';
  const B = window.B;
  const HINT_KEY = 'hnb_install_hint';
  let deferred = null;

  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  // Trình duyệt nhúng trong Zalo, Facebook, Messenger, Instagram... không cài được ứng dụng web
  const inApp = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\//i.test(ua);
  const standalone = () => ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;

  /* ---------- Service worker ---------- */
  const canSW = 'serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
  if (canSW) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* không đăng ký được: trang vẫn chạy bình thường */ }); });

  /* ---------- Lời mời cài của Chrome / Edge ---------- */
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // không hiện thanh mời mặc định; dùng nút trong Cài đặt và một lời nhắc nhẹ
    deferred = e;
    hintOnce();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    remember();
    B.ui?.toast('Đã cài Hiên Nhà Bun. Từ giờ bạn có thể mở Bun ngay từ biểu tượng trên máy.', { icon: 'home', ms: 6000 });
  });

  function remember() { try { localStorage.setItem(HINT_KEY, '1'); } catch (e) { /* bỏ qua */ } }
  function hinted() { try { return localStorage.getItem(HINT_KEY) === '1'; } catch (e) { return true; } }
  // Nhắc một lần duy nhất trên mỗi máy, khi không có hộp thoại nào đang mở
  function hintOnce() {
    if (hinted() || standalone()) return;
    setTimeout(function tryHint() {
      if (hinted() || standalone()) return;
      if (B.ui?.state?.modals?.length) { setTimeout(tryHint, 15000); return; }
      remember();
      B.ui?.toast('Bạn có thể cài Hiên Nhà Bun như một ứng dụng: mở Cài đặt, chọn "Cài như ứng dụng".', { icon: 'download', ms: 7000 });
    }, 30000);
  }
  // iPhone, iPad không có lời mời cài: nhắc khi đang mở bằng Safari
  if (isIOS && !inApp) window.addEventListener('load', hintOnce);

  async function prompt() {
    if (!deferred) return false;
    const e = deferred;
    deferred = null;
    e.prompt();
    const choice = await e.userChoice.catch(() => null);
    return choice?.outcome === 'accepted';
  }

  /* ---------- Mục "Cài như ứng dụng" trong Cài đặt ---------- */
  function guide() {
    if (inApp) return 'Bạn đang mở trang bên trong một ứng dụng khác (ví dụ Zalo, Facebook). Hãy mở bằng Safari trên iPhone hoặc Chrome trên Android để cài.';
    if (isIOS) return 'Trên iPhone, iPad: mở trang bằng Safari, bấm nút Chia sẻ (ô vuông có mũi tên lên), rồi chọn <b>"Thêm vào MH chính"</b>.';
    if (isAndroid) return 'Trên Android: mở trang bằng Chrome, bấm menu <b>⋮</b>, rồi chọn <b>"Cài đặt ứng dụng"</b> hoặc <b>"Thêm vào màn hình chính"</b>.';
    return 'Trên máy tính: với Chrome hoặc Edge, bấm biểu tượng cài đặt ở cuối thanh địa chỉ, hoặc menu <b>⋮</b> → <b>"Cài đặt Hiên Nhà Bun"</b>. Với Safari trên Mac: menu <b>Tệp</b> → <b>"Thêm vào Dock"</b>. Firefox trên máy tính chưa hỗ trợ cài ứng dụng web.';
  }
  function html(ic) {
    const guest = !(B.account && B.account.mode === 'account');
    let body;
    if (standalone()) body = '<p>Bạn đang mở Hiên Nhà Bun như một ứng dụng. Biểu tượng nằm trên màn hình chính, menu Start, thanh tác vụ hoặc Dock.</p>';
    else if (deferred) body = `<p>Thêm biểu tượng Hiên Nhà Bun vào máy để mở nhanh, toàn màn hình như một ứng dụng. Không cần tải từ cửa hàng.</p>
        <div class="row"><button class="btn soft sm" data-install>${ic ? ic('download') : ''}Cài Hiên Nhà Bun</button></div>`;
    else body = `<p>Thêm biểu tượng Hiên Nhà Bun vào máy để mở nhanh, toàn màn hình như một ứng dụng. Không cần tải từ cửa hàng.</p><p>${guide()}</p>`;
    // iPhone giữ dữ liệu của ứng dụng trên màn hình chính tách riêng với Safari
    const note = isIOS && guest ? '<p class="hint">Lưu ý: trên iPhone, ứng dụng ở màn hình chính có bộ nhớ riêng, không dùng chung với Safari. Hãy đăng nhập tài khoản để mang Bun sang, hoặc xuất tệp sao lưu ở nơi cũ rồi nhập ở nơi mới.</p>' : '';
    return `<div class="set-sec"><h3>Cài như ứng dụng</h3>${body}${note}</div>`;
  }

  B.install = { html, prompt, standalone, canPrompt: () => !!deferred };
})();
