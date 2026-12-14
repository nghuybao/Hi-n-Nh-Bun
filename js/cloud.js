/* Hiên Nhà Bun — kết nối Supabase: đọc cấu hình công khai, đăng nhập, gọi dữ liệu.
   Chỉ dùng khóa công khai (publishable/anon). Không có khóa bí mật nào trong mã trình duyệt. */
(function () {
  'use strict';
  const B = window.B;
  const CFG_KEY = 'hien-nha-bun:cloudcfg', BUCKET = 'photos';
  let client = null, cfg = null;

  const wait = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), ms))]);
  const isLocal = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  // Khóa bí mật (service role / sb_secret_) tuyệt đối không được nằm ở trình duyệt
  function looksSecret(key) {
    if (/^sb_secret_/.test(key)) return true;
    const p = String(key).split('.');
    if (p.length === 3) { try { return JSON.parse(atob(p[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; } }
    return false;
  }
  function valid(c) {
    if (!c || !c.url || !c.key) return false;
    if (looksSecret(c.key)) { console.error('Hiên Nhà Bun: cấu hình chứa khóa bí mật, đã từ chối sử dụng.'); return false; }
    if (c.mock) return isLocal();
    return /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/.test(c.url) || (isLocal() && /^http:\/\/(localhost|127\.0\.0\.1):\d+\/?$/.test(c.url));
  }
  async function loadConfig() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (e) { cached = null; }
    if (location.protocol === 'file:') return null; // mở thẳng từ tệp: chỉ dùng chế độ khách
    try {
      // config.json do GitHub Actions tạo lúc triển khai (chỉ chứa địa chỉ dự án và khóa công khai)
      const r = await wait(fetch('config.json', { cache: 'no-store', credentials: 'omit' }), 3500);
      if (r.ok) {
        const j = await r.json();
        const c = j && j.url && j.key ? { url: j.url, key: j.key, mock: !!j.mock } : null;
        try { if (valid(c)) localStorage.setItem(CFG_KEY, JSON.stringify(c)); else localStorage.removeItem(CFG_KEY); } catch (e) { /* bỏ qua */ }
        return valid(c) ? c : null;
      }
      if (r.status === 404) return null;
    } catch (e) { /* mất mạng: dùng cấu hình đã nhớ */ }
    return valid(cached) ? cached : null;
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  /* ---------- Lỗi: gom về vài loại và câu tiếng Việt ---------- */
  function info(err) {
    if (!err) return { kind: 'other', msg: 'Có lỗi không rõ.' };
    const code = err.code || '', m = String(err.message || err.error_description || err || ''), st = err.status || 0;
    if (code === 'timeout' || /Failed to fetch|NetworkError|Load failed|fetch failed|network/i.test(m) || err.name === 'AuthRetryableFetchError') return { kind: 'network', msg: 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.' };
    if (m === 'conflict') return { kind: 'conflict', rev: Number(err.hint) || null, msg: 'Thiết bị khác vừa lưu dữ liệu mới hơn.' };
    if (m === 'cloud_not_empty') return { kind: 'cloud_not_empty', msg: 'Tài khoản này đã có dữ liệu.' };
    if (m === 'no_save') return { kind: 'no_save', msg: 'Tài khoản chưa có dữ liệu trên máy chủ.' };
    if (code === 'invalid_credentials' || /invalid login credentials/i.test(m)) return { kind: 'credentials', msg: 'Email hoặc mật khẩu chưa đúng. Nếu quên mật khẩu, hãy bấm "Quên mật khẩu?".' };
    if (code === 'email_not_confirmed' || /email not confirmed/i.test(m)) return { kind: 'unconfirmed', msg: 'Email này chưa được xác nhận. Hãy nhập mã xác nhận đã gửi qua email.' };
    if (code === 'user_already_exists' || code === 'email_exists' || /already registered|already exists/i.test(m)) return { kind: 'exists', msg: 'Email này đã có tài khoản. Hãy đăng nhập, hoặc bấm "Quên mật khẩu?" để đặt lại.' };
    if (code === 'same_password' || /different from the old/i.test(m)) return { kind: 'weak', msg: 'Mật khẩu mới cần khác mật khẩu cũ.' };
    if (code === 'weak_password' || /password should|weak password|password.*(short|characters)/i.test(m)) return { kind: 'weak', msg: 'Mật khẩu chưa đủ mạnh. Hãy dùng ít nhất 8 ký tự, có cả chữ và số.' };
    if (code === 'otp_expired' || /expired|invalid.*(otp|token)|token.*(invalid|expired)/i.test(m)) return { kind: 'otp', msg: 'Mã không đúng hoặc đã hết hạn. Hãy kiểm tra lại, hoặc bấm gửi lại mã mới.' };
    if (st === 429 || /rate limit|over_.*rate|too many/i.test(code + m)) return { kind: 'rate', msg: 'Bạn thao tác hơi nhanh. Hãy chờ khoảng một phút rồi thử lại.' };
    if (code === 'email_address_invalid' || /invalid.*email|email.*invalid|validation_failed/i.test(code + m)) return { kind: 'email', msg: 'Địa chỉ email chưa đúng. Hãy kiểm tra lại.' };
    if (code === 'signup_disabled' || code === 'email_provider_disabled' || /signups? not allowed|disabled/i.test(m)) return { kind: 'disabled', msg: 'Tạo tài khoản đang tạm tắt.' };
    if (st === 401 || code === 'PGRST301' || code === '28000' || /JWT|not_authenticated|session/i.test(m)) return { kind: 'auth', msg: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' };
    return { kind: 'other', msg: 'Có lỗi xảy ra: ' + m.slice(0, 140) };
  }
  // Gói kết quả supabase-js {data, error} thành Promise: lỗi thì ném ra
  const unwrap = (r) => { if (r && r.error) throw r.error; return r ? r.data : null; };

  B.cloud = {
    info,
    get enabled() { return !!client; },
    get config() { return cfg; },
    // Gọi một lần lúc khởi động. Không có cấu hình hoặc không tải được thư viện thì chỉ có chế độ khách.
    async init() {
      cfg = await loadConfig();
      if (!cfg) return false;
      try {
        let lib = window.supabase;
        if (cfg.mock) { await loadScript('tests/mock-supabase.js'); lib = window.BunMockSupabase; }
        if (!lib || !lib.createClient) return false;
        client = lib.createClient(cfg.url.replace(/\/$/, ''), cfg.key, {
          auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'hien-nha-bun-auth' },
        });
        return true;
      } catch (e) { console.error(e); client = null; return false; }
    },
    async session() {
      if (!client) return null;
      const r = await wait(client.auth.getSession(), 8000);
      return (r && r.data && r.data.session) || null;
    },
    onAuth(fn) { if (client) client.auth.onAuthStateChange((evt, s) => setTimeout(() => fn(evt, s), 0)); },
    redirectTo: () => location.origin + location.pathname,
    /* ---------- Email và mật khẩu. Mật khẩu chỉ đi thẳng tới Supabase Auth (được băm ở đó), không lưu ở trình duyệt ---------- */
    async signUp(email, password) {
      const d = await wait(client.auth.signUp({ email, password, options: { emailRedirectTo: B.cloud.redirectTo() } }), 20000).then(unwrap);
      // Khi bật xác nhận email, Supabase không báo lỗi với email đã có tài khoản mà trả về người dùng rỗng
      if (d && d.user && !d.session && Array.isArray(d.user.identities) && !d.user.identities.length) throw Object.assign(new Error('User already registered'), { code: 'user_already_exists' });
      return d; // có session: vào luôn; không có: cần nhập mã xác nhận gửi qua email
    },
    signIn(email, password) { return wait(client.auth.signInWithPassword({ email, password }), 20000).then(unwrap); },
    verifySignup(email, token) { return client.auth.verifyOtp({ email, token, type: 'signup' }).then(unwrap); },
    resendSignup(email) { return client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: B.cloud.redirectTo() } }).then(unwrap); },
    // Quên mật khẩu: gửi mã 6 số qua email, nhập mã ngay trong ứng dụng rồi đặt mật khẩu mới
    sendReset(email) { return client.auth.resetPasswordForEmail(email, { redirectTo: B.cloud.redirectTo() }).then(unwrap); },
    verifyReset(email, token) { return client.auth.verifyOtp({ email, token, type: 'recovery' }).then(unwrap); },
    setPassword(password) { return wait(client.auth.updateUser({ password }), 20000).then(unwrap); },
    async user() { const r = await client.auth.getUser(); return unwrap(r).user; },
    signOut() { return client.auth.signOut({ scope: 'local' }).then((r) => { if (r && r.error) throw r.error; }); },

    /* ---------- Dữ liệu (mọi bảng đều có RLS: chỉ đọc, ghi được dữ liệu của chính mình) ---------- */
    head() { return wait(client.from('game_saves').select('rev,updated_at,device_id').maybeSingle().then(unwrap), 10000); },
    load() { return wait(client.rpc('load_game').then(unwrap), 25000); },
    summary() { return wait(client.rpc('game_summary').then(unwrap), 15000); },
    createSave(a) {
      return wait(client.rpc('create_save', { p_migration_id: a.migrationId, p_sections: a.sections, p_opening: a.opening, p_source: a.source, p_summary: a.summary || {}, p_device: a.device }).then(unwrap), 45000);
    },
    save(a) {
      return wait(client.rpc('save_game', { p_base_rev: a.base, p_sections: a.sections, p_events: a.events, p_device: a.device }).then(unwrap), 30000);
    },
    touchProfile(uid) { return client.from('profiles').upsert({ id: uid, last_seen_at: new Date().toISOString() }).then(unwrap).catch(() => null); },

    /* ---------- Ảnh: thư mục riêng <user_id>/ trong kho "photos" (riêng tư) ---------- */
    photoPath: (uid, id) => `${uid}/${id}.jpg`,
    uploadPhoto(uid, id, blob) { return wait(client.storage.from(BUCKET).upload(B.cloud.photoPath(uid, id), blob, { upsert: true, contentType: blob.type || 'image/jpeg' }).then(unwrap), 60000); },
    downloadPhoto(uid, id) { return wait(client.storage.from(BUCKET).download(B.cloud.photoPath(uid, id)).then(unwrap), 60000); },
    listPhotos(uid) { return wait(client.storage.from(BUCKET).list(uid, { limit: 1000 }).then(unwrap), 20000); },
    removePhotos(uid, ids) { return ids.length ? client.storage.from(BUCKET).remove(ids.map((id) => B.cloud.photoPath(uid, id))).then(unwrap) : Promise.resolve(); },
  };
})();
