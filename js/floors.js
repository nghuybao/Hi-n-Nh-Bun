/* Hiên Nhà Bun — nhà nhiều tầng: mỗi bạn sống ở chỗ hợp với loài mình.
   Loài nào ở chung được thì ở chung một tầng (cún, phốc hươu và mèo chung phòng; trăn ở bể kính đặt trên tủ trong phòng cún).
   Thỏ, nhím và koala cần không gian riêng nên luôn có tầng riêng: vườn rào của thỏ, chuồng gỗ của nhím, khu rừng của koala.
   Khi có từ hai tầng trở lên, màn "Cả nhà" vẽ một ngôi nhà trên cây, bấm vào tầng nào thì phóng to vào tầng đó. */
(function () {
  'use strict';
  const B = window.B, U = B.util, esc = U.esc;
  // Mỗi kiểu chỗ ở đón được những loài nào
  const HOST = {
    room: ['dog', 'minpin', 'cat', 'snake'],
    catio: ['cat', 'dog', 'minpin'],
    run: ['rabbit'],
    hogpen: ['hedgehog'],
    terrarium: [], // Bun là trăn (chọn từ đầu hay đời mới): bể kính riêng một tầng, không bạn nào ở chung
    forest: [],
  };
  const NATIVE = { dog: 'room', minpin: 'room', cat: 'catio', rabbit: 'run', hedgehog: 'hogpen', snake: 'terrarium', koala: 'forest' };
  // Ở nhờ trong phòng của cún: trăn có bể kính trên tủ
  const ENCLOSE = { room: { snake: 'tank' } };
  // Tầng của bạn khác có sẵn món đồ chơi chính của chỗ ở đó để bạn ấy dùng
  const TOYS = { hogpen: ['toy_wheel'], terrarium: ['toy_branch'], run: ['toy_tunnel'], catio: ['toy_post'] };
  let view = 0, treeEl = null, chipEl = null, lastCount = 0;

  /* ---------- Chia tầng ---------- */
  function list() {
    const S = B.S, me = S.bun.species || 'dog', floors = [{ hab: B.habitat(me), bun: true, pets: [] }];
    (S.pets || []).forEach((p) => {
      let f = floors.find((fl) => (HOST[fl.hab] || []).includes(p.kind) && !fl.pets.some((q) => q.kind === p.kind));
      if (!f) { f = { hab: NATIVE[p.kind] || 'room', bun: false, pets: [] }; floors.push(f); }
      f.pets.push(p);
    });
    return floors;
  }
  const cur = () => { const l = list(); if (view >= l.length) view = 0; return l[view]; };
  const viewingOther = () => !cur().bun;
  const here = (p) => cur().pets.some((q) => q.id === p.id);
  const floorOf = (p) => list().find((f) => f.pets.some((q) => q.id === p.id));
  function enclosure(p) {
    const f = floorOf(p);
    return f ? ENCLOSE[f.hab]?.[p.kind] || null : null;
  }
  // Tầng đang xem cần chuồng quây hay bể kính không
  function enclosures() {
    const f = cur(), out = {};
    f.pets.forEach((p) => { const e = ENCLOSE[f.hab]?.[p.kind]; if (e) out[e] = true; });
    return out;
  }
  // Đồ bày ở tầng của bạn: dùng bộ đồ đã cất của chỗ ở đó (nếu từng sống ở đó), không thì bộ đồ khởi đầu
  function furnish(hab) {
    const st = B.S.house.stash?.[hab]?.placed, start = B.habitats?.starter(hab) || {};
    return { ...start, ...(st || {}), bed: null, lamp: st?.lamp || null, lights: null };
  }
  function names(f) {
    const who = (f.bun ? [B.S.bun.name] : []).concat(f.pets.map((p) => p.name));
    if (who.length > 3) return `${who[0]} và ${who.length - 1} bạn`;
    return who.length <= 2 ? who.join(' và ') : `${who.slice(0, -1).join(', ')} và ${who.at(-1)}`;
  }
  const capf = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const title = (f) => `${capf(B.habitats.name(f.hab))} của ${names(f)}`;

  /* ---------- Chuyển tầng ---------- */
  function go(i) {
    const l = list();
    view = U.clamp(i, 0, l.length - 1);
    if (B.popover?.close) B.popover.close();
    const pop = document.getElementById('popover'); if (pop) pop.hidden = true;
    document.getElementById('bubble')?.classList.remove('on');
    B.scene.build();
    renderChip();
    B.emit('floor', view);
  }
  const home = () => { if (view !== 0) go(0); };
  // Xem tạm một tầng mà không dựng lại cảnh (dùng khi chụp ảnh nhỏ cho màn cả nhà)
  function peek(i) { const was = view; view = i; return () => { view = was; }; }

  /* ---------- Nút "Cả nhà" ở góc màn hình ---------- */
  function renderChip() {
    if (!chipEl) return;
    const l = list(), multi = l.length > 1;
    chipEl.hidden = !multi;
    if (!multi) return;
    const f = cur();
    chipEl.innerHTML = `${B.icon ? B.icon('home') : ''}<span><b>Cả nhà</b>${f.bun ? '' : `<small>${esc(title(f))}</small>`}</span>`;
    chipEl.setAttribute('aria-label', `Xem cả nhà, đang ở ${title(f)}`);
  }

  /* ---------- Màn "Cả nhà": ngôi nhà trên cây ---------- */
  function treeBG() {
    let leaves = '';
    const blob = [[500, 120, 300], [300, 170, 190], [700, 170, 190], [170, 260, 140], [830, 260, 140], [400, 60, 170], [610, 60, 170]];
    blob.forEach(([x, y, r], i) => (leaves += `<circle cx="${x}" cy="${y}" r="${r}" fill="${['#5E9A4A', '#6FAA55', '#4E8A3E'][i % 3]}"/>`));
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 120 + (i % 5) * 40; leaves += `<circle cx="${(500 + Math.cos(a) * r * 1.6).toFixed(0)}" cy="${(170 + Math.sin(a) * r * 0.55).toFixed(0)}" r="${18 + (i % 4) * 6}" fill="${['#86C064', '#7DB862', '#9CCB70'][i % 3]}" opacity=".9"/>`; }
    for (let i = 0; i < 14; i++) leaves += `<circle cx="${(140 + i * 52).toFixed(0)}" cy="${(110 + (i % 3) * 60).toFixed(0)}" r="5" fill="${['#F3B6C2', '#FFFFFF', '#F6D36B'][i % 3]}"/>`;
    return `<svg class="tree-bg" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="tvSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE3F4"/><stop offset="1" stop-color="#F4F0DA"/></linearGradient></defs>
      <rect width="1000" height="1000" fill="url(#tvSky)"/>
      <path d="M0,820 C180,760 320,800 500,780 S840,750 1000,800 V1000 H0Z" fill="#A9CF7E"/><path d="M0,900 C200,860 380,900 520,880 S820,860 1000,890 V1000 H0Z" fill="#86BC5C"/>
      <path d="M300,1000 C330,900 320,760 330,560 C334,420 360,330 400,280 L600,280 C640,330 666,420 670,560 C680,760 670,900 700,1000Z" fill="#8E5A36"/>
      <path d="M330,980 C240,960 200,990 150,1000 M670,980 C760,960 800,990 850,1000 M360,960 C320,930 270,940 240,960" stroke="#7A4A2C" stroke-width="22" fill="none" stroke-linecap="round"/>
      ${[380, 430, 560, 620].map((x, i) => `<path d="M${x},${300 + i * 20} q${i % 2 ? 10 : -10},300 0,640" stroke="#7A4A2C" stroke-width="5" fill="none" opacity=".5"/>`).join('')}
      <path d="M340,520 C260,500 200,470 150,420 M660,500 C740,480 800,440 860,400" stroke="#8E5A36" stroke-width="26" fill="none" stroke-linecap="round"/>
      <circle cx="150" cy="410" r="60" fill="#6FAA55"/><circle cx="860" cy="390" r="64" fill="#5E9A4A"/>
      <path d="M200,470 v40 M810,440 v40" stroke="#6B4A32" stroke-width="2"/><rect x="190" y="510" width="20" height="26" rx="6" fill="#F6D36B"/><rect x="800" y="480" width="20" height="26" rx="6" fill="#F6D36B"/>
      ${leaves}</svg>`;
  }
  function roomHTML(f, i) {
    // Ảnh chụp thật của tầng (nền, đồ đạc, các bạn ngồi ở góc của mình); không dựng được thì dùng hình nhỏ của chỗ ở
    const snap = B.scene.snapshot ? B.scene.snapshot(i) : '';
    const pic = snap || B.habitats.thumb(f.hab, B.S.house.level).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ');
    const who = (f.bun ? [B.S.bun.name] : []).concat(f.pets.map((p) => p.name));
    return `<button class="tree-room ${i === view ? 'here' : ''}" data-floor="${i}" aria-label="${esc(title(f))}">
      <span class="tree-scene">${pic}</span><span class="tree-label"><b>Tầng ${i + 1}</b>${esc(capf(B.habitats.name(f.hab)))}<small>${who.map(esc).join(' · ')}</small></span></button>`;
  }
  function openTree(mark) {
    if (!treeEl) return;
    const l = list();
    if (l.length < 2) return;
    const world = treeEl.parentElement, wide = world.clientWidth > 760 && l.length >= 3, rows = wide ? Math.ceil(l.length / 2) : l.length;
    const rh = Math.round(U.clamp((world.clientHeight - 170 - (rows - 1) * 14) / rows, 118, 220));
    treeEl.innerHTML = `${treeBG()}<div class="tree-scroll"><div class="tree-head"><div><strong>Nhà trên cây</strong><span>Bấm vào một tầng để ghé thăm</span></div><button class="round tree-x" data-tree-close aria-label="Đóng">${B.icon ? B.icon('x') : '×'}</button></div>
      <div class="tree-rooms ${wide ? 'two' : ''}" style="--rh:${rh}px">${l.map(roomHTML).reverse().join('')}</div></div>`;
    if (B.scene.sortIn) B.scene.sortIn(treeEl);
    if (mark != null) treeEl.querySelector(`[data-floor="${mark}"]`)?.classList.add('new');
    treeEl.hidden = false;
    treeEl.classList.remove('zoom');
    treeEl.style.transformOrigin = '';
    requestAnimationFrame(() => treeEl.classList.add('on'));
    treeEl.querySelector(`[data-floor="${view}"]`)?.focus({ preventScroll: true });
  }
  function closeTree() {
    if (!treeEl || treeEl.hidden) return;
    treeEl.classList.remove('on', 'zoom');
    treeEl.hidden = true;
  }
  // Bấm vào một tầng: phóng to vào đúng ô đó rồi hiện tầng ấy
  function zoomInto(btn) {
    const i = +btn.dataset.floor, box = treeEl.getBoundingClientRect(), r = btn.getBoundingClientRect();
    treeEl.style.transformOrigin = `${r.left + r.width / 2 - box.left}px ${r.top + r.height / 2 - box.top}px`;
    go(i);
    const reduce = document.documentElement.classList.contains('reduce-motion');
    if (reduce) { closeTree(); return; }
    treeEl.classList.add('zoom');
    setTimeout(closeTree, 460);
  }

  /* ---------- Khởi động ---------- */
  function init() {
    const world = document.getElementById('world');
    if (!world) return;
    treeEl = document.createElement('div');
    treeEl.id = 'homeTree'; treeEl.className = 'home-tree'; treeEl.hidden = true;
    treeEl.setAttribute('role', 'dialog'); treeEl.setAttribute('aria-label', 'Cả nhà');
    world.appendChild(treeEl);
    treeEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-tree-close]')) return closeTree();
      const b = e.target.closest('[data-floor]');
      if (b) zoomInto(b);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && treeEl && !treeEl.hidden) closeTree(); });
    chipEl = document.createElement('button');
    chipEl.id = 'floorChip'; chipEl.className = 'sky-chip floor-chip'; chipEl.hidden = true;
    document.querySelector('.hud-tl')?.appendChild(chipEl);
    chipEl.addEventListener('click', () => openTree());
    // Bấm chăm sóc Bun khi đang ở tầng của bạn khác: về tầng của Bun trước
    document.getElementById('actions')?.addEventListener('click', () => home(), true);
    document.getElementById('btnRoom')?.addEventListener('click', () => home(), true);
    // Bạn mới về ở tầng khác (chỗ ở riêng hoặc tầng của bạn khác): mở màn cả nhà, nhấp nháy tầng của bạn ấy
    B.on('pets', (pet) => {
      const l = list(), fi = pet ? l.findIndex((f) => f.pets.some((q) => q.id === pet.id)) : -1;
      if (fi > -1 && fi !== view) setTimeout(() => openTree(fi), 700);
      lastCount = l.length; renderChip();
    });
    B.on('sceneBuilt', renderChip);
    lastCount = list().length;
    renderChip();
    // Có nhiều tầng thì mở màn cả nhà ngay khi vào app
    if (lastCount > 1) setTimeout(() => openTree(), 400);
  }

  B.floors = { init, list, cur, go, home, peek, here, floorOf, enclosure, enclosures, furnish, toys: (h) => TOYS[h] || [], viewingOther, viewHab: () => cur().hab, title, openTree, closeTree, get view() { return view; } };
})();
