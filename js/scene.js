/* Hiên Nhà Bun — dựng căn phòng, ánh sáng theo giờ thật, thời tiết, mùa */
(function () {
  'use strict';
  const B = window.B, U = B.util, A = B.art;
  let L = null;

  const rgb = (h) => { const n = Number.parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const hash = (str) => { let h = 2166136261; for (const char of str) { h ^= char.codePointAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
  const el = (id) => document.getElementById(id);

  function weather() {
    if (B.time.weatherPreview) return B.time.weatherPreview;
    const d = new Date(B.now()), r = hash(U.dateKey(d) + ':' + Math.floor(d.getHours() / 6));
    if (r < 0.16) return 'rain';
    if (r < 0.4) return 'cloudy';
    return 'clear';
  }
  function season() {
    const m = new Date(B.now()).getMonth() + 1;
    if (m >= 2 && m <= 4) return 'spring';
    if (m >= 5 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }

  /* ---------- Bố cục co giãn theo tỉ lệ khung nhìn ---------- */
  function computeLayout() {
    // Chừa chỗ cho thanh hành động ở đáy: sàn nhà kéo dài xuống dưới để Bun không bị che
    const r = el('scene').getBoundingClientRect(), rw = Math.max(240, r.width), rh = Math.max(240, r.height);
    const barPx = window.matchMedia('(max-width: 860px)').matches ? 72 : 92;
    const W = Math.round(U.clamp((730 * rw) / Math.max(140, rh - barPx), 940, 1800));
    const scale = rw / W, H = Math.round(rh / scale), bottom = Math.round(800 + barPx / scale);
    const lvl = B.S.house.level;
    const win = { cx: Math.round(W * 0.43), w: lvl >= 3 ? 300 : 220, top: 150, bot: 372 };
    win.x1 = win.cx - win.w / 2; win.x2 = win.cx + win.w / 2;
    const desk = { x: 26, w: 226, top: 412 };
    const lay = {
      W, H, top: bottom - H, bottom, lvl, win, desk,
      deskLamp: { x: desk.x + 82, y: desk.top - 60 },
      jar: { x: desk.x + desk.w - 16, y: desk.top - 18 },
      shelf: { cx: Math.round(W * 0.705), w: 184, y: lvl >= 4 ? 372 : 352 },
      door: { x: W - 172, w: 130, top: 192 },
      rug: { cx: Math.round(W * 0.43), cy: 692, rx: Math.min(250, Math.round(W * 0.2)), ry: 58 },
      bed: { cx: Math.round(W * 0.72), cy: 652 },
      bowls: { fx: 96, fy: 744, wx: 172, wy: 756 },
      plant: { x: W - 54, y: 668 },
      lamp: { x: Math.round(win.x2 + 52), y: 556 },
      toys: { toy_ball: { x: Math.round(W * 0.57), y: 776 }, toy_rope: { x: Math.round(W * 0.86), y: 760 }, toy_duck: { x: Math.round(W * 0.3), y: 612 } },
      floor: { x1: 80, x2: W - 80, y1: 592, y2: 768 },
    };
    // Bể kính và khu rừng đặt cửa sổ, cửa, bàn, kệ ở chỗ khác căn phòng
    if (B.habitats) B.habitats.layout(lay, B.floors?.viewHab()); else lay.hab = 'room';
    // Phòng của cún và phốc theo phong cách "Cozy Nature": cửa sổ lớn nhìn ra vườn ở giữa, ghế ngồi cạnh cửa sổ bên dưới,
    // tường trái có tủ trang trí (từ cấp 4 là lò sưởi) và kệ gỗ nổi, góc sofa với thảm lông và bàn trà ở phía trước bên phải.
    // Khung cảnh trên điện thoại và laptop chỉ rộng khoảng 940 nên cửa sổ lớn lên theo chiều cao, chiều rộng lấy hết phần tường còn lại.
    if (lay.hab === 'room') {
      const enc = B.floors ? B.floors.enclosures() : {}, T = lay.top;
      // Có trăn ở nhờ thì bể kính đặt trên tủ trang trí, lò sưởi (cấp 4) chuyển sang khoảng tường giữa cửa sổ và cửa ra vào
      const fireLeft = lvl >= 4 && !enc.tank, fireRight = lvl >= 4 && !!enc.tank;
      const sx = 26, sbw = Math.round(Math.max(U.clamp(W * 0.17, 160, 270), enc.tank ? 214 : 0));
      lay.desk = { x: sx, w: sbw, top: 446 };
      lay.side = { fire: fireLeft };
      const cx = Math.round(sx + sbw / 2), sy = 320;
      lay.shelf = { cx, w: sbw + 12, y: sy };
      lay.jar = { x: sx + sbw - 12, y: sy - 18 };
      // Ánh đèn buổi tối (thay cho đèn bàn): đèn quả nhót treo dưới kệ; có bể kính trên tủ thì là đèn lồng trên kệ, có lò sưởi thì đèn lồng trên bệ
      if (enc.tank) lay.deskLamp = { x: lay.jar.x - 36, y: sy - 22 };
      else if (fireLeft) { const fs = Math.min(1, sbw / 224); lay.deskLamp = { x: Math.round(cx + 74 * fs), y: Math.round(540 - (540 - 350) * fs) }; }
      else lay.deskLamp = { x: cx, y: 354 };
      // Có bể kính thì lò sưởi là bếp lò gang nhỏ (ống khói lên trần) để cửa sổ không bị thu hẹp
      const rLim = W - 198, fw = fireRight ? 88 : 0;
      const xa = sx + sbw + 46, xb = rLim - (fw ? fw + 52 : 34), avail = Math.max(240, xb - xa);
      // Cấp 3 "Cửa sổ lớn" mở hết khoảng tường giữa, các cấp đầu nhỏ hơn một chút
      const ww = Math.round(Math.min(lvl >= 3 ? 720 : 640, lvl >= 3 ? avail : avail * 0.93));
      // Màn rộng còn dư tường thì cửa sổ lệch trái một chút, chừa khoảng tường phải cho khung ảnh và chậu cây
      lay.win = { cx: Math.round(xa + (avail - ww) * 0.3 + ww / 2), w: ww, top: Math.max(T + 52, 92), bot: 404 };
      lay.win.x1 = lay.win.cx - ww / 2; lay.win.x2 = lay.win.cx + ww / 2;
      lay.seat = { x1: Math.round(lay.win.x1 - 26), x2: Math.round(lay.win.x2 + 26), y: 448 };
      if (fireLeft) lay.fire = { x: lay.shelf.cx, y: 522, w: sbw };
      if (fireRight) lay.fire = { x: Math.round(rLim - fw / 2), y: 506, w: fw, stove: true };
      // Tranh treo tường (đồ mua trong tiệm): khoảng tường bên phải cửa sổ nếu đủ rộng, không thì phía trên kệ bên trái
      const ra = lay.win.x2 + 40, rb = rLim - (fw ? fw + 30 : 0), upY = lay.shelf.y - 126;
      lay.right = rb - ra >= 110 && !fw ? { cx: Math.round((ra + rb) / 2), w: rb - ra } : null;
      lay.upper = upY - 58 > T + 46 ? { y: upY } : null;
      if (lay.right && lay.right.w >= 150) lay.art = { x: lay.right.cx, y: Math.max(T + 128, 236) };
      else lay.art = lay.upper ? { x: lay.shelf.cx, y: upY } : null;
      lay.sofa = { x: W - 150, y: 784 };
      lay.bed.cx = Math.round(W * 0.55); lay.bed.cy = 640;
      lay.rug.cx = Math.round(W * 0.3); lay.rug.cy = 700; lay.rug.rx = Math.min(lay.rug.rx, 150);
      lay.plant = { x: 300, y: 598 };
      lay.lamp = { x: fireRight ? Math.round(lay.win.x1 - 20) : Math.round(Math.min(lay.win.x2 + 64, W - 226)), y: 556 };
      lay.toys.toy_rope = { x: Math.round(W * 0.3), y: 782 };
      if (enc.tank) {
        lay.tank = { cx, x1: cx - 70, x2: cx + 70, y1: 548, y2: 556, lift: 116, top: 366, base: 446 };
      }
    }
    // Vị trí người dùng đã kéo thả (lưu trong house.pos) đè lên vị trí mặc định; tầng của bạn khác dùng vị trí đã cất của chỗ ở đó
    const ov = (B.floors?.viewingOther() ? B.S.house.stash?.[lay.hab]?.pos : B.S.house.pos) || {}, at = (k) => ov[k] && Number.isFinite(+ov[k].x) && Number.isFinite(+ov[k].y) ? { x: U.clamp(ov[k].x, 40, W - 40), y: U.clamp(ov[k].y, 560, 790) } : null;
    const sofa = lay.sofa && at('sofa'); if (sofa) lay.sofa = { x: sofa.x, y: sofa.y };
    // Vùng sau lưng sofa và bàn trà: Bun và các bạn không dừng lại ở đó
    lay.block = lay.sofa ? [{ x1: lay.sofa.x - 336, x2: lay.sofa.x + 175, y1: lay.sofa.y - 150, y2: lay.sofa.y + 40 }] : [];
    const bed = at('bed'); if (bed) { lay.bed.cx = bed.x; lay.bed.cy = bed.y; }
    const rug = at('rug'); if (rug) { lay.rug.cx = rug.x; lay.rug.cy = rug.y; }
    const plant = at('plant'); if (plant) { lay.plant.x = plant.x; lay.plant.y = plant.y; }
    const lamp = at('lamp'); if (lamp) { lay.lamp.x = lamp.x; lay.lamp.y = lamp.y; }
    const foodBowl = at('bowlFood'); if (foodBowl) { lay.bowls.fx = foodBowl.x; lay.bowls.fy = foodBowl.y; }
    const waterBowl = at('bowlWater'); if (waterBowl) { lay.bowls.wx = waterBowl.x; lay.bowls.wy = waterBowl.y; }
    Object.keys(lay.toys).forEach((k) => { const toy = at(k); if (toy) lay.toys[k] = { x: toy.x, y: toy.y }; });
    // Chỗ đậu (sofa, bậc tháp mèo, thân cây, bánh xe, hang trốn) tính sau cùng vì đi theo vị trí đồ đã kéo thả
    lay.perches = B.habitats?.perches ? B.habitats.perches(lay) : [];
    return lay;
  }

  /* ---------- Từng phần của căn phòng ---------- */
  function defs() {
    // Sàn gỗ màu mật ong ấm (lên cấp thì gỗ đậm và bóng hơn)
    const up = L.lvl >= 2, fb = up ? '#D9A469' : '#DFB688', fl = up ? '#BF8650' : '#C99D6C', fa = up ? '#E2B077' : '#E6C196', w = L.win;
    return `<defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1"><stop id="skyTop" offset="0" stop-color="#8EC3EA"/><stop id="skyBot" offset="1" stop-color="#DDF0F7"/></linearGradient>
      <pattern id="floorPat" width="280" height="92" patternUnits="userSpaceOnUse" y="540">
        <rect width="280" height="92" fill="${fb}"/><rect y="46" width="280" height="46" fill="${fa}"/>
        <path d="M0,0.8 h280 M0,46 h280 M96,0 v46 M226,46 v46" stroke="${fl}" stroke-width="1.6"/>
        <path d="M12,14 q40,-5 70,2 M130,30 q50,-6 110,0 M30,66 q60,6 120,-2 M240,74 q16,-4 30,0" stroke="${fl}" stroke-width="1" fill="none" opacity=".55"/>
      </pattern>
      <linearGradient id="floorShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A2616" stop-opacity=".26"/><stop offset=".22" stop-color="#3A2616" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".07"/></linearGradient>
      <linearGradient id="wallShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6B4A32" stop-opacity=".12"/><stop offset=".55" stop-color="#6B4A32" stop-opacity="0"/></linearGradient>
      <clipPath id="winClip"><rect x="${w.x1}" y="${w.top}" width="${w.w}" height="${w.bot - w.top}" rx="3"/></clipPath>
    </defs>`;
  }

  // Trần gỗ có dầm và đèn âm trần nhỏ, như phòng khách trong ảnh mẫu (cấp 4 có thêm xà to bên dưới)
  function ceilingSVG() {
    const W = L.W, T = L.top;
    let s = `<rect x="0" y="${T}" width="${W}" height="20" fill="#E5C9A2"/><rect x="0" y="${T + 20}" width="${W}" height="6" fill="#CFA77A"/><rect x="0" y="${T + 26}" width="${W}" height="3" fill="#000" opacity=".06"/>`;
    for (let i = 0; i < 5; i++) {
      const x = Math.round((W * (i + 0.5)) / 5);
      s += `<rect x="${x - 16}" y="${T}" width="32" height="46" rx="4" fill="#A97A4C"/><rect x="${x - 16}" y="${T}" width="32" height="9" fill="#BD8D5C"/><rect x="${x + 9}" y="${T}" width="7" height="46" rx="2" fill="#000" opacity=".1"/>`;
    }
    for (let i = 1; i < 5; i++) s += `<ellipse cx="${Math.round((W * i) / 5)}" cy="${T + 29}" rx="15" ry="4.5" fill="#FFF3D9"/><ellipse cx="${Math.round((W * i) / 5)}" cy="${T + 28}" rx="9" ry="2.4" fill="#fff" opacity=".8"/>`;
    return s;
  }
  // Lá trầu bà nhỏ (dùng cho chậu rủ dây trên kệ và chậu treo)
  const GREENS = ['#7FA65E', '#93B870', '#6A9450', '#A3C47E'];
  const pothosLeaf = (x, y, rot, c) => `<path d="M0,0 C-8,-4 -10,-14 -3,-17 C0,-18 1,-15 0,-13 C-1,-15 0,-18 3,-17 C10,-14 8,-4 0,0Z" fill="${c}" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot})"/>`;
  function vines(px, y, lens) {
    let s = '';
    lens.forEach(([dx, len, sw], i) => {
      const x0 = px + dx;
      s += `<path d="M${x0},${y} q${sw * 10},${len / 2} ${sw * 4},${len}" stroke="#5E8A44" stroke-width="2" fill="none"/>`;
      for (let k = 1; k * 15 < len; k++) {
        const t = (k * 15) / len;
        s += pothosLeaf(x0 + sw * 10 * 2 * t * (1 - t) + sw * 4 * t * t, y + k * 15, (k % 2 ? 1 : -1) * 40 + 180, GREENS[(k + i) % 4]);
      }
    });
    return s;
  }
  // Chậu cây nhỏ đặt trên kệ hay trên tủ: chậu kem, vài tán lá tròn
  const potPlant = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s || 1})"><path d="M-13,0 L-15,-22 L15,-22 L13,0Z" fill="#F3E4CC"/><rect x="-16" y="-25" width="32" height="6" rx="3" fill="#E6D2B2"/>
    <circle cx="-9" cy="-33" r="10" fill="#7FA65E"/><circle cx="9" cy="-35" r="11" fill="#93B870"/><circle cx="0" cy="-45" r="9" fill="#6A9450"/></g>`;
  // Lọ thủy tinh cắm cẩm tú cầu trắng (trên tủ trang trí, bàn trà)
  function hydrangea(x, y, s) {
    const bloom = [[-12, -50], [8, -54], [-2, -64], [16, -42], [-18, -40], [3, -42], [-8, -58], [12, -60]].map(([bx, by], i) => `<circle cx="${bx}" cy="${by}" r="${i % 2 ? 9 : 10.5}" fill="${i % 3 ? '#FBF7EE' : '#F1ECE0'}"/><circle cx="${bx - 2}" cy="${by - 2}" r="2" fill="#E3DDCD"/>`).join('');
    return `<g transform="translate(${x},${y}) scale(${s || 1})"><path d="M-5,0 C-15,-6 -15,-26 -4,-32 L6,-32 C17,-26 17,-6 7,0Z" fill="#DDEBE7" opacity=".9" stroke="#BCD2CC" stroke-width="1.5"/>
      <path d="M1,-4 v-30 M-3,-6 l-3,-28 M5,-6 l3,-28" stroke="#7FA36B" stroke-width="1.6"/><ellipse cx="-22" cy="-38" rx="11" ry="5" fill="#7FA36B" transform="rotate(-30 -22 -38)"/><ellipse cx="24" cy="-36" rx="11" ry="5" fill="#8DB37A" transform="rotate(30 24 -36)"/>${bloom}</g>`;
  }
  // Chồng sách nằm
  const books = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s || 1})"><rect x="-22" y="-9" width="44" height="9" rx="2" fill="#9DB08A"/><rect x="-19" y="-17" width="38" height="8" rx="2" fill="#E9DFCB"/><rect x="-21" y="-24" width="40" height="7" rx="2" fill="#C98F62"/></g>`;
  // Hoa văn kẻ ô của chăn len xanh (vắt trên ghế cửa sổ và tay sofa)
  const plaid = (id) => `<pattern id="${id}" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#8FAA72"/><rect width="22" height="7" fill="#A6BE8A"/><rect width="7" height="22" fill="#A6BE8A" opacity=".8"/><path d="M0,15.5 h22 M15.5,0 v22" stroke="#6E8A56" stroke-width="1.6"/></pattern>`;
  // Thảm lông lớn màu kem: mép xù bằng những búi lông tròn, mặt thảm có các sợi lông cong
  function shaggyRug(w, h) {
    let edge = '', tuft = '';
    const per = 2 * (w + h), n = Math.round(per / 15);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * per;
      let x, y;
      if (t < w) { x = -w / 2 + t; y = -h / 2; } else if (t < w + h) { x = w / 2; y = -h / 2 + (t - w); } else if (t < 2 * w + h) { x = w / 2 - (t - w - h); y = h / 2; } else { x = -w / 2; y = h / 2 - (t - 2 * w - h); }
      edge += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${7 + (i % 3)}" fill="${i % 2 ? '#F1E7D6' : '#F4EBDD'}"/>`;
    }
    for (let i = 0; i < 70; i++) { const x = -w / 2 + 14 + hash('rgx' + i) * (w - 34), y = -h / 2 + 10 + hash('rgy' + i) * (h - 20); tuft += `M${x.toFixed(1)},${y.toFixed(1)} q3.5,-6 7,0 `; }
    return `<ellipse cx="0" cy="${h / 2 + 4}" rx="${w / 2 + 12}" ry="12" fill="#000" opacity=".07"/>${edge}<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="18" fill="#F6EEE2"/><path d="${tuft}" stroke="#E6D8C1" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
  // Góc sofa: sofa kem mềm có gối xanh, gối kem in dấu chân, chăn len kẻ ô xanh vắt tay ghế;
  // bên trái là bàn trà gỗ tròn có lọ cẩm tú cầu trắng và chồng sách (cùng một món khi sắp xếp phòng)
  function sofaArt() {
    const tx = -262;
    const paw = (c) => `<g fill="${c}"><ellipse cx="0" cy="6" rx="9" ry="7"/><circle cx="-9" cy="-5" r="3.8"/><circle cx="-3" cy="-11" r="3.8"/><circle cx="4" cy="-11" r="3.8"/><circle cx="10" cy="-5" r="3.8"/></g>`;
    return `<defs>${plaid('sofaPlaid')}</defs><ellipse cx="-20" cy="5" rx="210" ry="14" fill="#000" opacity=".12"/>
      <g fill="#7A5535"><rect x="-138" y="-14" width="10" height="17" rx="3"/><rect x="128" y="-14" width="10" height="17" rx="3"/></g>
      <rect x="-144" y="-152" width="288" height="100" rx="34" fill="#F1E5D2"/><path d="M-98,-140 v76 M-33,-142 v78 M33,-142 v78 M98,-140 v76" stroke="#E3D3BA" stroke-width="2.5" stroke-linecap="round"/>
      <rect x="-152" y="-76" width="304" height="64" rx="24" fill="#F6ECDD"/><path d="M-140,-22 h280" stroke="#E7D8C1" stroke-width="3" stroke-linecap="round"/>
      <rect x="-130" y="-90" width="128" height="36" rx="16" fill="#FBF5EA"/><rect x="2" y="-90" width="128" height="36" rx="16" fill="#FBF5EA"/>
      <rect x="-178" y="-118" width="54" height="106" rx="26" fill="#ECDDC6"/><rect x="124" y="-118" width="54" height="106" rx="26" fill="#ECDDC6"/>
      <ellipse cx="-151" cy="-112" rx="27" ry="10" fill="#F4EADA"/><ellipse cx="151" cy="-112" rx="27" ry="10" fill="#F4EADA"/>
      <g transform="translate(-90,-108) rotate(-8)"><rect x="-35" y="-31" width="70" height="62" rx="19" fill="#8DA66F"/><path d="M-30,24 q30,8 60,0" stroke="#7C955F" stroke-width="3" fill="none"/></g>
      <g transform="translate(-18,-110) rotate(5)"><rect x="-33" y="-30" width="66" height="60" rx="18" fill="#FBF6EC"/><path d="M-30,24 q30,7 60,0" stroke="#EDE3D2" stroke-width="3" fill="none"/>${paw('#C9A27A')}</g>
      <g transform="translate(68,-106) rotate(-4)"><rect x="-33" y="-29" width="66" height="58" rx="18" fill="#9DB57F"/><path d="M-28,22 q28,7 56,0" stroke="#87A06B" stroke-width="3" fill="none"/></g>
      <path d="M104,-124 C128,-130 152,-124 170,-116 L174,-34 C156,-26 132,-28 112,-38Z" fill="url(#sofaPlaid)"/><path d="M112,-38 C132,-28 156,-26 174,-34" stroke="#F1E9DA" stroke-width="3.4" fill="none" stroke-dasharray="1.5 4.5" stroke-linecap="round"/>
      <path d="M104,-124 C128,-130 152,-124 170,-116" stroke="#000" stroke-opacity=".08" stroke-width="3" fill="none"/>
      <ellipse cx="${tx}" cy="4" rx="78" ry="10" fill="#000" opacity=".1"/>
      <g fill="#8A6240"><rect x="${tx - 52}" y="-40" width="10" height="42" rx="3"/><rect x="${tx + 42}" y="-40" width="10" height="42" rx="3"/></g><g fill="#7A5535"><rect x="${tx - 30}" y="-38" width="8" height="30" rx="3"/><rect x="${tx + 22}" y="-38" width="8" height="30" rx="3"/></g>
      <ellipse cx="${tx}" cy="-38" rx="76" ry="17" fill="#A8774A"/><ellipse cx="${tx}" cy="-43" rx="76" ry="17" fill="#C69460"/><ellipse cx="${tx - 6}" cy="-46" rx="58" ry="10" fill="#fff" opacity=".1"/>
      ${books(tx + 34, -46, 0.9)}${hydrangea(tx - 18, -48, 0.9)}`;
  }

  function wallSVG() {
    const W = L.W, up = L.lvl >= 2;
    // Tường kem ấm như phòng khách trong ảnh mẫu
    let s = `<rect x="0" y="-1400" width="${W}" height="1940" fill="${up ? '#F7E5CC' : '#F2E0C6'}"/><rect x="0" y="${L.top}" width="${W}" height="${540 - L.top}" fill="url(#wallShade)"/>`;
    if (up) {
      // Ốp chân tường bằng gỗ sáng thay cho màu xanh lạnh
      let g = '';
      for (let x = 23; x < W; x += 46) g += `M${x},414 v108 `;
      s += `<rect x="0" y="404" width="${W}" height="136" fill="#E8CCA4"/><path d="${g}" stroke="#D7B486" stroke-width="2"/><rect x="0" y="396" width="${W}" height="10" fill="#F6E7CF"/><rect x="0" y="406" width="${W}" height="2" fill="#000" opacity=".06"/>`;
    } else {
      s += `<path d="M${W * 0.62},40 l8,26 l-6,18 l10,22" stroke="#E0CBAA" stroke-width="2" fill="none"/><ellipse cx="${W * 0.2}" cy="230" rx="64" ry="26" fill="#EAD5B6" opacity=".6"/><ellipse cx="${W * 0.86}" cy="120" rx="40" ry="18" fill="#EAD5B6" opacity=".5"/>`;
    }
    s += ceilingSVG();
    if (L.lvl >= 4) {
      s += `<rect x="0" y="${L.top}" width="${W}" height="30" fill="#8A6240"/><rect x="0" y="${L.top + 30}" width="${W}" height="5" fill="#000" opacity=".12"/>`;
      [0.08, 0.5, 0.92].forEach((f) => (s += `<rect x="${W * f - 12}" y="${L.top + 30}" width="24" height="16" rx="3" fill="#7A5535"/>`));
    }
    s += `<rect x="0" y="540" width="${W}" height="${L.bottom - 536}" fill="url(#floorPat)"/><rect x="0" y="540" width="${W}" height="262" fill="url(#floorShade)"/>
      <rect x="0" y="526" width="${W}" height="16" fill="${up ? '#EFE5CF' : '#DFCFB3'}"/><rect x="0" y="540" width="${W}" height="3" fill="#000" opacity=".1"/>`;
    return s;
  }

  function windowSVG() {
    const w = L.win, x1 = w.x1, x2 = w.x2, top = w.top, bot = w.bot, cx = w.cx, h = bot - top, se = season();
    const foliage = { spring: '#9CC58A', summer: '#6FA860', autumn: '#D98F3F', winter: '#8DA889' }[se];
    const hill = { spring: '#B5D3A0', summer: '#9CC48C', autumn: '#C9C08A', winter: '#BCCBB5' }[se];
    const dim = (c) => `class="dim" data-c="${c}" fill="${c}"`;
    let stars = '', rain = '', fall = '';
    const nStar = Math.round(16 * Math.max(1, w.w / 260)), nRain = Math.round(30 * Math.max(1, w.w / 240));
    for (let i = 0; i < nStar; i++) stars += `<circle class="star" cx="${(x1 + hash('sx' + i) * w.w).toFixed(1)}" cy="${(top + hash('sy' + i) * h * 0.5).toFixed(1)}" r="${(0.8 + hash('sr' + i) * 1.2).toFixed(1)}" fill="#fff" style="animation-delay:${(hash('sd' + i) * 4).toFixed(1)}s"/>`;
    for (let i = 0; i < nRain; i++) rain += `<path class="drop" d="M${(x1 - 6 + hash('rx' + i) * (w.w + 70)).toFixed(1)},${(top - 30 + hash('ry' + i) * h * 0.3).toFixed(1)} l-7,26" style="animation-delay:${(-hash('rd' + i) * 1.2).toFixed(2)}s;animation-duration:${(0.55 + hash('rs' + i) * 0.4).toFixed(2)}s"/>`;
    if (se === 'autumn' || se === 'spring') {
      const col = se === 'autumn' ? ['#D98F3F', '#C96F2E', '#E2B04A'] : ['#F6C9D2', '#F3B6C2', '#FBE3E8'];
      for (let i = 0; i < 10; i++) fall += `<ellipse class="leaf" cx="${(x1 + 20 + hash('fx' + i) * (w.w - 40)).toFixed(1)}" cy="${(top + 30 + hash('fy' + i) * 60).toFixed(1)}" rx="${se === 'autumn' ? 6 : 4}" ry="${se === 'autumn' ? 3.5 : 3}" fill="${col[i % 3]}" style="animation-delay:${(-hash('fd' + i) * 14).toFixed(1)}s;animation-duration:${(10 + hash('fs' + i) * 8).toFixed(1)}s"/>`;
    }
    // Vườn cây ngoài cửa sổ: hàng cây xa, vài cây gần có thân, bãi cỏ và bụi hoa thấp (màu lá theo mùa, tối dần theo giờ)
    const far = mix(foliage, hill, 0.5), deep = mix(foliage, '#2F5A36', 0.26), lineY = bot - h * 0.42;
    let garden = '';
    const n = Math.max(6, Math.round(w.w / 60));
    for (let i = 0; i <= n; i++) garden += `<circle cx="${(x1 - 20 + (i / n) * (w.w + 40)).toFixed(1)}" cy="${(lineY + 12 - hash('ty' + i) * 26).toFixed(1)}" r="${(30 + hash('tl' + i) * 22).toFixed(1)}" ${dim(far)}/>`;
    garden += `<rect x="${x1}" y="${lineY + 8}" width="${w.w}" height="${bot - lineY}" ${dim(far)}/>`;
    const tree = (tx, base, r, c) => `<path d="M${tx - 6},${base} L${tx - 3},${base - r * 1.6} L${tx + 3},${base - r * 1.6} L${tx + 6},${base}Z" ${dim('#7A5A3C')}/>
      <circle cx="${tx}" cy="${base - r * 1.9}" r="${r}" ${dim(c)}/><circle cx="${tx - r * 0.78}" cy="${base - r * 1.5}" r="${r * 0.72}" ${dim(mix(c, '#ffffff', 0.1))}/>
      <circle cx="${tx + r * 0.8}" cy="${base - r * 1.46}" r="${r * 0.7}" ${dim(mix(c, '#000000', 0.08))}/><circle cx="${tx + r * 0.18}" cy="${base - r * 2.55}" r="${r * 0.64}" ${dim(mix(c, '#ffffff', 0.16))}/>`;
    garden += tree(x1 + w.w * 0.5, bot - 34, h * 0.12, mix(foliage, far, 0.4));
    garden += tree(x1 + w.w * 0.13, bot - 18, h * 0.2, foliage) + tree(x2 - w.w * 0.17, bot - 16, h * 0.23, mix(foliage, '#000000', 0.04));
    garden += `<path d="M${x1},${bot - 30} Q${cx},${bot - 48} ${x2},${bot - 28} V${bot} H${x1}Z" ${dim(mix(hill, '#6F8762', 0.25))}/>`;
    for (let x = x1 + 10, i = 0; x < x2; x += 34 + hash('bx' + i) * 18, i++) garden += `<circle cx="${x.toFixed(1)}" cy="${bot - 6}" r="${(14 + hash('br' + i) * 9).toFixed(1)}" ${dim(i % 2 ? deep : mix(deep, foliage, 0.4))}/>`;
    for (let i = 0; i < 9; i++) garden += `<circle cx="${(x1 + 16 + hash('fl' + i) * (w.w - 32)).toFixed(1)}" cy="${(bot - 12 - hash('fh' + i) * 14).toFixed(1)}" r="3" ${dim(['#FBF7EE', '#F3B6C2', '#F6D36B'][i % 3])}/>`;
    const cid = placedNow().curtain || 'cur0', cur = A.CURTAIN[cid] || A.CURTAIN.cur0;
    // Rèm vải buông hai bên tới mặt đệm ghế cửa sổ, tối kéo lại kín cả khung kính lớn
    const pw = Math.round(w.w * 0.09) + 26, cs = ((w.w / 2 + 44) / pw).toFixed(3), ph = (L.seat ? L.seat.y + 2 : bot + 30) - (top - 28);
    const panel = (side) => {
      const px = side < 0 ? x1 - 44 : x2 + 44 - pw;
      let folds = '';
      for (let i = 1; i < 4; i++) folds += `M${px + (pw * i) / 4},${top - 24} v${ph - 4} `;
      const check = cid === 'cur2' ? [0.15, 0.45, 0.75].map((f) => `M${px},${(top + ph * f).toFixed(0)} h${pw}`).join(' ') : '';
      return `<g class="curtain ${side < 0 ? 'cl' : 'cr'}" style="--cs:${cs}"><path d="M${px},${top - 28} h${pw} v${ph} q${-pw / 8},10 ${-pw / 4},0 t${-pw / 4},0 t${-pw / 4},0 t${-pw / 4},0Z" fill="${cur.a}"/>${check ? `<path d="${check}" stroke="${cur.b}" stroke-width="10" opacity=".5"/>` : ''}<path d="${folds}" stroke="${cur.b}" stroke-width="2.5" opacity=".7"/></g>`;
    };
    // Rèm tre cuộn phía trên khung kính
    let slats = '';
    for (let y = top - 4; y < top + 34; y += 5) slats += `M${x1 - 2},${y} h${w.w + 4} `;
    const blind = `<rect x="${x1 - 4}" y="${top - 8}" width="${w.w + 8}" height="44" fill="#CDA36C"/><path d="${slats}" stroke="#B48852" stroke-width="1.3"/><rect x="${x1 - 6}" y="${top + 34}" width="${w.w + 12}" height="6" rx="3" fill="#A87A48"/>
      <path d="M${x1 + w.w * 0.2},${top + 40} v26 M${x2 - w.w * 0.2},${top + 40} v26" stroke="#E8D2AE" stroke-width="1.6"/><circle cx="${x1 + w.w * 0.2}" cy="${top + 68}" r="3" fill="#E8D2AE"/><circle cx="${x2 - w.w * 0.2}" cy="${top + 68}" r="3" fill="#E8D2AE"/>`;
    const pot = (x) => `<g transform="translate(${x},${bot + 4})"><path d="M-10,0 L-12,-16 L12,-16 L10,0Z" fill="#C97B4A"/><circle cx="-6" cy="-24" r="8" fill="#7FA36B"/><circle cx="6" cy="-27" r="9" fill="#8DB37A"/><circle cx="1" cy="-34" r="4" fill="#F0A6A0"/></g>`;
    const mull = [1, 2, 3].map((k) => { const x = x1 + (w.w * k) / 4, t = k === 2 ? 10 : 7; return `<rect x="${(x - t / 2).toFixed(1)}" y="${top}" width="${t}" height="${h}" fill="#C69460"/><rect x="${(x - t / 2).toFixed(1)}" y="${top}" width="2" height="${h}" fill="#fff" opacity=".18"/>`; }).join('');
    return `<g id="window">
      <rect x="${x1 - 17}" y="${top - 17}" width="${w.w + 34}" height="${h + 30}" rx="7" fill="#000" opacity=".08" transform="translate(4,7)"/>
      <rect x="${x1 - 17}" y="${top - 17}" width="${w.w + 34}" height="${h + 30}" rx="7" fill="#C69460"/><rect x="${x1 - 7}" y="${top - 7}" width="${w.w + 14}" height="${h + 12}" rx="3" fill="#A8774A"/>
      <g clip-path="url(#winClip)">
        <rect x="${x1}" y="${top}" width="${w.w}" height="${h}" fill="url(#skyGrad)"/>
        <g id="stars">${stars}</g>
        <circle id="sun" r="24" fill="#FFEFB0"/>
        <g id="moon"><circle r="15" fill="#F6F1DC"/><circle cx="-4" cy="-3" r="3" fill="#E4DEC4"/><circle cx="5" cy="4" r="2" fill="#E4DEC4"/></g>
        <g id="clouds"><g class="cloud c1"><ellipse cx="${x1 + 60}" cy="${top + 66}" rx="42" ry="14" ${dim('#FFFFFF')}/><ellipse cx="${x1 + 90}" cy="${top + 57}" rx="26" ry="13" ${dim('#FFFFFF')}/></g>
          <g class="cloud c2"><ellipse cx="${x1 + w.w * 0.66}" cy="${top + 92}" rx="36" ry="12" ${dim('#FFFFFF')}/><ellipse cx="${x1 + w.w * 0.66 - 24}" cy="${top + 85}" rx="22" ry="11" ${dim('#FFFFFF')}/></g></g>
        ${garden}
        <g id="fall">${fall}</g>
        <rect id="overcast" x="${x1}" y="${top}" width="${w.w}" height="${h}" fill="#93A0AE" opacity="0"/>
        <g id="rain" style="display:none">${rain}</g>
        <path d="M${x1 + 18},${bot - 20} L${x1 + w.w * 0.16},${top + 50} L${x1 + w.w * 0.16 + 26},${top + 50} L${x1 + 44},${bot - 20}Z M${x1 + w.w * 0.56},${bot - 40} L${x1 + w.w * 0.66},${top + 60} L${x1 + w.w * 0.66 + 14},${top + 60} L${x1 + w.w * 0.56 + 14},${bot - 40}Z" fill="#fff" opacity=".1"/>
      </g>
      ${mull}${blind}
      <rect x="${x1 - 26}" y="${bot + 2}" width="${w.w + 52}" height="13" rx="5" fill="#D2A46E"/><rect x="${x1 - 22}" y="${bot + 14}" width="${w.w + 44}" height="3" fill="#000" opacity=".1"/>
      ${L.lvl >= 3 ? pot(x1 + 34) + pot(x2 - 34) : ''}
      <path d="M${x1 - 44},${top - 30} h${w.w + 88}" stroke="#8A6240" stroke-width="7" stroke-linecap="round"/><circle cx="${x1 - 46}" cy="${top - 30}" r="7" fill="#8A6240"/><circle cx="${x2 + 46}" cy="${top - 30}" r="7" fill="#8A6240"/>
      <g id="curtains">${panel(-1)}${panel(1)}</g>
    </g>`;
  }

  /* ---------- Ghế ngồi cạnh cửa sổ ---------- */
  // Đệm kem, gối tựa xanh và gối in dấu chân, chăn len kẻ ô vắt một đầu; bên dưới là ngăn kéo và hộc để giỏ mây, sách
  function seatSVG() {
    const st = L.seat, x1 = st.x1, x2 = st.x2, y = st.y, w = x2 - x1, base = 540;
    const units = Math.max(3, Math.round(w / 118)), uw = (w - 16) / units;
    let front = '';
    for (let i = 0; i < units; i++) {
      const ux = x1 + 8 + i * uw + 4, iw = uw - 8, iy = y + 30, ih = base - 18 - iy;
      let kind = i % 2 ? 'basket' : 'drawer';
      if (i === units - 1) kind = 'books';
      if (kind === 'drawer') { front += `<rect x="${ux.toFixed(1)}" y="${iy}" width="${iw.toFixed(1)}" height="${ih}" rx="4" fill="#D3A673"/><rect x="${(ux + iw / 2 - 14).toFixed(1)}" y="${iy + ih / 2 - 3}" width="28" height="6" rx="3" fill="#8A6240"/>`; continue; }
      front += `<rect x="${ux.toFixed(1)}" y="${iy}" width="${iw.toFixed(1)}" height="${ih}" rx="3" fill="#8E6440"/><rect x="${ux.toFixed(1)}" y="${iy}" width="${iw.toFixed(1)}" height="5" fill="#000" opacity=".12"/>`;
      if (kind === 'basket') {
        const bw = Math.min(iw * 0.42, 46), bh = ih * 0.66;
        [ux + iw * 0.27, ux + iw * 0.73].forEach((bx) => {
          let weave = '';
          for (let k = 1; k < 4; k++) weave += `M${(bx - bw / 2).toFixed(1)},${(base - 18 - (bh * k) / 4).toFixed(1)} h${bw.toFixed(1)} `;
          for (let k = 1; k < 5; k++) weave += `M${(bx - bw / 2 + (bw * k) / 5).toFixed(1)},${(base - 18 - bh).toFixed(1)} v${bh.toFixed(1)} `;
          front += `<rect x="${(bx - bw / 2).toFixed(1)}" y="${(base - 18 - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="#D9B07A"/><path d="${weave}" stroke="#BE9460" stroke-width="1.4"/><rect x="${(bx - bw / 2 - 2).toFixed(1)}" y="${(base - 20 - bh).toFixed(1)}" width="${(bw + 4).toFixed(1)}" height="6" rx="3" fill="#C49A62"/>`;
        });
      } else {
        const cols = ['#9DB08A', '#E9DFCB', '#C98F62', '#B5C79A', '#E7C9A0'];
        for (let k = 0, bx = ux + 8; bx < ux + iw - 14 && k < 7; k++) { const bw = 9 + (k % 3) * 2, bh = ih * (0.62 + (k % 3) * 0.1); front += `<rect x="${bx.toFixed(1)}" y="${(base - 18 - bh).toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="2" fill="${cols[k % 5]}"/>`; bx += bw + 2; }
      }
    }
    const pillow = (x, c, rot, paw) => `<g transform="translate(${x.toFixed(1)},${y - 26}) rotate(${rot})"><rect x="-31" y="-28" width="62" height="56" rx="17" fill="${c}"/><path d="M-27,22 q27,7 54,0" stroke="#000" stroke-opacity=".08" stroke-width="3" fill="none"/>${paw ? `<g fill="${paw}" transform="translate(0,2)"><ellipse cx="0" cy="6" rx="8" ry="6.5"/><circle cx="-8" cy="-4" r="3.4"/><circle cx="-3" cy="-10" r="3.4"/><circle cx="4" cy="-10" r="3.4"/><circle cx="9" cy="-4" r="3.4"/></g>` : ''}</g>`;
    let pillows = pillow(x1 + 44, '#F6EEE0', -6) + pillow(x1 + 98, '#8DA66F', 4) + pillow(x1 + 152, '#FAF3E6', -3, '#C9A27A');
    if (w > 420) pillows += pillow(x2 - 118, '#9DB57F', 5) + pillow(x2 - 68, '#F6EEE0', -4);
    let fringe = '';
    for (let fx = x2 - 150; fx < x2 - 38; fx += 6) fringe += `M${fx},${y + 62 + Math.sin(fx / 9) * 2} v7 `;
    return `<g id="seat"><defs>${plaid('seatPlaid')}</defs>
      <rect x="${x1}" y="${y + 14}" width="${w}" height="${base - y - 14}" fill="#C99A66"/><rect x="${x1}" y="${base - 12}" width="${w}" height="12" fill="#A8774A"/>${front}
      <rect x="${x1 - 6}" y="${y + 12}" width="${w + 12}" height="10" rx="3" fill="#B9874F"/><rect x="${x1}" y="538" width="${w}" height="8" fill="#000" opacity=".06"/>
      ${pillows}
      <rect x="${x1 - 4}" y="${y - 8}" width="${w + 8}" height="24" rx="10" fill="#F2E8D8"/><rect x="${x1 - 2}" y="${y - 8}" width="${w + 4}" height="9" rx="5" fill="#FBF5EA"/>
      <path d="M${(x1 + w / 3).toFixed(1)},${y - 6} v20 M${(x1 + (2 * w) / 3).toFixed(1)},${y - 6} v20" stroke="#E3D4BC" stroke-width="2"/>
      <path d="M${x2 - 156},${y - 10} C${x2 - 120},${y - 14} ${x2 - 70},${y - 12} ${x2 - 34},${y - 8} L${x2 - 30},${y + 64} C${x2 - 70},${y + 70} ${x2 - 110},${y + 58} ${x2 - 150},${y + 62}Z" fill="url(#seatPlaid)"/>
      <path d="M${x2 - 156},${y - 10} C${x2 - 120},${y - 14} ${x2 - 70},${y - 12} ${x2 - 34},${y - 8}" stroke="#000" stroke-opacity=".08" stroke-width="3" fill="none"/><path d="${fringe}" stroke="#F1E9DA" stroke-width="2" stroke-linecap="round"/></g>`;
  }

  /* ---------- Tường trái: tranh hoặc khung ảnh, kệ gỗ nổi có cúp và lọ sao, đèn quả nhót ---------- */
  // Khung ảnh nhỏ treo tường: thỏ, chiếc lá, dấu chân (vẽ nét đơn giản như ảnh mẫu)
  function frame(x, y, w, h, kind) {
    let inner = '';
    if (kind === 'bunny') inner = `<g fill="none" stroke="#C9A27A" stroke-width="2.4" stroke-linecap="round"><ellipse cx="-8" cy="-14" rx="5" ry="13"/><ellipse cx="8" cy="-14" rx="5" ry="13"/><circle cx="0" cy="8" r="14"/></g><circle cx="-5" cy="6" r="1.8" fill="#8A6240"/><circle cx="5" cy="6" r="1.8" fill="#8A6240"/><path d="M-2,11 h4" stroke="#C98F62" stroke-width="2" stroke-linecap="round"/>`;
    else if (kind === 'leaf') inner = `<path d="M0,22 V-20" stroke="#7F9A62" stroke-width="2"/>${[-14, -4, 6].map((ly, i) => `<ellipse cx="${i % 2 ? 7 : -7}" cy="${ly}" rx="8" ry="4" fill="#93B276" transform="rotate(${i % 2 ? -30 : 30} ${i % 2 ? 7 : -7} ${ly})"/><ellipse cx="${i % 2 ? -7 : 7}" cy="${ly + 5}" rx="8" ry="4" fill="#A8C28C" transform="rotate(${i % 2 ? 30 : -30} ${i % 2 ? -7 : 7} ${ly + 5})"/>`).join('')}`;
    else inner = `<g fill="#B07D4C"><ellipse cx="0" cy="8" rx="12" ry="10"/><circle cx="-13" cy="-6" r="5"/><circle cx="-5" cy="-15" r="5"/><circle cx="5" cy="-15" r="5"/><circle cx="13" cy="-6" r="5"/></g>`;
    return `<g transform="translate(${Math.round(x)},${Math.round(y)})"><rect x="${-w / 2 + 2}" y="${-h / 2 + 4}" width="${w}" height="${h}" rx="3" fill="#000" opacity=".07"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3" fill="#C69460"/><rect x="${-w / 2 + 6}" y="${-h / 2 + 6}" width="${w - 12}" height="${h - 12}" fill="#FBF3E4"/>${inner}</g>`;
  }
  // Đèn lồng nhỏ có nến (sáng lên khi bật đèn buổi tối)
  const lantern = (x, y) => `<g transform="translate(${x},${y})"><rect x="-12" y="-6" width="24" height="6" rx="2" fill="#5A4636"/><rect x="-10" y="-34" width="20" height="28" rx="3" fill="#F6E9CF" opacity=".55"/><path d="M-10,-6 V-34 M10,-6 V-34 M0,-6 V-34" stroke="#5A4636" stroke-width="2.2"/>
    <rect class="desk-bulb" x="-4" y="-24" width="8" height="14" rx="3" fill="#F1E2C0"/><path d="M-13,-34 L0,-45 L13,-34Z" fill="#5A4636"/><circle cx="0" cy="-49" r="4" fill="none" stroke="#5A4636" stroke-width="2"/></g>`;
  function leftWallSVG() {
    const S = B.S, sh = L.shelf, y = sh.y, x1 = sh.cx - sh.w / 2, x2 = sh.cx + sh.w / 2, cx = sh.cx;
    const wid = placedNow().wall, artLeft = !!(wid && L.art && L.art.x === cx);
    let s = artLeft ? `<g transform="translate(${L.art.x},${L.art.y})"><g id="wallArt">${A.wall(wid, S.bun.outfit)}</g></g>` : '';
    if (L.upper && !artLeft) s += frame(cx - 40, L.upper.y, 60, 74, 'bunny') + frame(cx + 38, L.upper.y + 12, 52, 64, 'leaf');
    s += `<path d="M${x1 + 18},${y + 9} l10,16 M${x2 - 18},${y + 9} l-10,16" stroke="#96693F" stroke-width="5" stroke-linecap="round"/>
      <rect x="${x1}" y="${y}" width="${sh.w}" height="12" rx="4" fill="#B98552"/><rect x="${x1 + 3}" y="${y + 1.5}" width="${sh.w - 6}" height="3" rx="1.5" fill="#fff" opacity=".2"/>`;
    // Chậu trầu bà rủ dây ở đầu trái, cúp ở giữa, lọ sao việc xong ở đầu phải (có bể kính thì thêm đèn lồng cạnh lọ sao)
    s += vines(x1 + 28, y + 4, [[-14, 52, -1], [0, 76, 1], [12, 44, -1]]) + potPlant(x1 + 28, y, 0.9);
    const lamp = !!L.tank, xs = x1 + 58, xe = (lamp ? L.deskLamp.x - 18 : L.jar.x - 24), trophies = S.house.trophies || [];
    const step = trophies.length ? Math.min(30, (xe - xs - 26) / Math.max(1, trophies.length - 1)) : 0;
    trophies.forEach((id, i) => (s += `<g transform="translate(${(xs + 13 + i * step).toFixed(1)},${y})">${A.trophy(id)}</g>`));
    const used = trophies.length ? xs + 26 + (trophies.length - 1) * step : xs;
    if (xe - used > 34) s += `<g transform="translate(${Math.round(used + 8)},${y})"><rect x="0" y="-28" width="10" height="28" rx="2" fill="#9DB08A"/><rect x="11" y="-24" width="9" height="24" rx="2" fill="#D99A4E"/><rect x="21" y="-30" width="10" height="30" rx="2" fill="#E9DCC3" transform="rotate(7 26 0)"/></g>`;
    if (lamp) s += lantern(L.deskLamp.x, y);
    s += `<g transform="translate(${L.jar.x},${y})"><rect x="-13" y="-38" width="26" height="38" rx="8" fill="#EAF2EE" opacity=".75" stroke="#B8C7BF" stroke-width="1.5"/><rect x="-10" y="-43" width="20" height="7" rx="3" fill="#C89B66"/><g id="jarStars"></g></g>`;
    // Đèn quả nhót treo dưới kệ (tủ trang trí không có bể kính hay lò sưởi)
    if (!lamp && !L.side?.fire) {
      const lx = L.deskLamp.x, ly = L.deskLamp.y;
      s += `<path d="M${lx},${y + 12} V${ly - 16}" stroke="#5A4232" stroke-width="1.6"/><rect x="${lx - 5}" y="${ly - 18}" width="10" height="7" rx="2" fill="#8A6240"/><circle class="desk-bulb" cx="${lx}" cy="${ly}" r="11" fill="#F1E2C0" stroke="#D2B98E" stroke-width="1.5"/><circle cx="${lx - 4}" cy="${ly - 4}" r="3" fill="#fff" opacity=".55"/>`;
    }
    return s;
  }

  /* ---------- Tủ trang trí (từ cấp 4 không có bể kính thì là lò sưởi) ---------- */
  function sideSVG() {
    if (L.side?.fire) return fireplaceSVG(L.fire.x, L.fire.w, true);
    const k = L.desk, x = k.x, w = k.w, top = k.top, dw = Math.round(w * 0.56), bh = 528 - top - 22;
    let s = `<ellipse cx="${x + w / 2}" cy="540" rx="${w / 2 + 8}" ry="6" fill="#000" opacity=".08"/>
      <rect x="${x + 10}" y="526" width="9" height="14" rx="2" fill="#7A5535"/><rect x="${x + w - 19}" y="526" width="9" height="14" rx="2" fill="#7A5535"/>
      <rect x="${x}" y="${top + 8}" width="${w}" height="${528 - top - 8}" rx="4" fill="#C99A66"/>
      <rect x="${x + 8}" y="${top + 18}" width="${dw / 2 - 10}" height="${bh}" rx="3" fill="#D3A673"/><rect x="${x + dw / 2 + 2}" y="${top + 18}" width="${dw / 2 - 10}" height="${bh}" rx="3" fill="#D3A673"/>
      <rect x="${x + dw / 2 - 12}" y="${top + 18 + bh / 2 - 9}" width="5" height="18" rx="2.5" fill="#8A6240"/><rect x="${x + dw / 2 + 7}" y="${top + 18 + bh / 2 - 9}" width="5" height="18" rx="2.5" fill="#8A6240"/>`;
    const dx = x + dw, dwid = w - dw - 8, dh = (bh - 8) / 3;
    for (let i = 0; i < 3; i++) s += `<rect x="${dx}" y="${(top + 18 + i * (dh + 4)).toFixed(1)}" width="${dwid}" height="${dh.toFixed(1)}" rx="3" fill="#D3A673"/><rect x="${dx + dwid / 2 - 10}" y="${(top + 18 + i * (dh + 4) + dh / 2 - 2.5).toFixed(1)}" width="20" height="5" rx="2.5" fill="#8A6240"/>`;
    s += `<rect x="${x - 6}" y="${top}" width="${w + 12}" height="12" rx="4" fill="#B9874F"/><rect x="${x - 3}" y="${top + 1.5}" width="${w + 6}" height="3" rx="1.5" fill="#fff" opacity=".22"/>`;
    // Không có bể kính: lọ cẩm tú cầu, chồng sách (tủ đủ rộng) và đèn lồng nến trên mặt tủ; đầu trái để trống cho mèo nhảy lên ngồi
    if (!L.tank) s += hydrangea(Math.round(x + w * 0.5), top, 0.95) + (w >= 200 ? books(Math.round(x + w * 0.72), top, 0.85) : '') + lantern(x + w - 22, top);
    return s;
  }
  // Lò sưởi đá có bệ gỗ (cấp 4), thu nhỏ cho vừa khoảng tường; bệ có nến, chậu cây và đèn lồng
  function fireplaceSVG(cx, fw, withLamp) {
    const y = 372, s = Math.min(1, fw / 224);
    let g = `<rect x="${cx - 98}" y="${y + 12}" width="196" height="${528 - y}" fill="#DCC8AA"/>
        <path d="M${cx - 98},${y + 52} h196 M${cx - 98},${y + 92} h40 M${cx + 58},${y + 92} h40 M${cx - 98},${y + 132} h40 M${cx + 58},${y + 132} h40 M${cx - 50},${y + 12} v40 M${cx + 40},${y + 12} v40 M${cx - 78},${y + 52} v40 M${cx + 78},${y + 52} v40 M${cx - 70},${y + 92} v40 M${cx + 70},${y + 92} v40" stroke="#C9B492" stroke-width="2" fill="none"/>
        <path d="M${cx - 56},540 V${y + 112} a56,50 0 0 1 112,0 V540Z" fill="#3A2A22"/>
        <rect x="${cx - 36}" y="524" width="72" height="12" rx="6" fill="#7A5535"/><rect x="${cx - 26}" y="514" width="52" height="11" rx="5.5" fill="#8A6240" transform="rotate(-8 ${cx} 519)"/>
        <g id="fire" transform="translate(${cx},524)"><path class="flame f1" d="M-22,0 C-30,-26 -8,-34 -6,-62 C8,-44 30,-30 22,0Z" fill="#F2A03E"/><path class="flame f2" d="M-12,0 C-16,-18 -2,-22 0,-40 C8,-26 18,-18 12,0Z" fill="#FFD56B"/></g>
        <rect x="${cx - 112}" y="${y}" width="224" height="15" rx="5" fill="#96693F"/>`;
    g += [[-86, 26], [-72, 18]].map(([dx, hh]) => `<rect x="${cx + dx - 5}" y="${y - hh}" width="10" height="${hh}" rx="2" fill="#FBF3E4"/><ellipse class="desk-bulb" cx="${cx + dx}" cy="${y - hh - 6}" rx="3.5" ry="6" fill="#F1E2C0"/>`).join('');
    g += potPlant(cx - 28, y, 0.8) + (withLamp ? lantern(cx + 74, y) : books(cx + 70, y, 0.8));
    return `<g transform="translate(${cx},540) scale(${s.toFixed(3)}) translate(${-cx},-540)">${g}</g>`;
  }

  // Bếp lò gang nhỏ đặt trên nền gạch, ống khói lên trần, ấm men xanh trên nóc (cấp 4 khi phòng có bể kính)
  function stoveSVG(cx) {
    const T = L.top - 4;
    return `<g id="stove"><rect x="${cx - 8}" y="${T}" width="16" height="${430 - T}" fill="#45403C"/><rect x="${cx - 11}" y="${T + 40}" width="22" height="7" rx="2" fill="#35312E"/><rect x="${cx - 11}" y="418" width="22" height="9" rx="2" fill="#35312E"/>
      <rect x="${cx - 46}" y="528" width="92" height="14" rx="3" fill="#CDB89A"/><path d="M${cx - 15},528 v14 M${cx + 15},528 v14" stroke="#B9A282" stroke-width="1.5"/>
      <path d="M${cx - 26},520 l-4,9 M${cx + 26},520 l4,9" stroke="#2E2A28" stroke-width="5" stroke-linecap="round"/>
      <rect x="${cx - 32}" y="432" width="64" height="90" rx="12" fill="#45403C"/><rect x="${cx - 37}" y="425" width="74" height="11" rx="4" fill="#35312E"/>
      <rect x="${cx - 21}" y="450" width="42" height="54" rx="8" fill="#2A1E18" stroke="#5E5753" stroke-width="3"/>
      <g id="fire" transform="translate(${cx},502) scale(.56)"><path class="flame f1" d="M-22,0 C-30,-26 -8,-34 -6,-62 C8,-44 30,-30 22,0Z" fill="#F2A03E"/><path class="flame f2" d="M-12,0 C-16,-18 -2,-22 0,-40 C8,-26 18,-18 12,0Z" fill="#FFD56B"/></g>
      <rect x="${cx + 22}" y="472" width="5" height="16" rx="2.5" fill="#8A8480"/><rect x="${cx - 24}" y="510" width="48" height="4" rx="2" fill="#5E5753"/>
      <g transform="translate(${cx - 6},425)"><path d="M-14,0 C-16,-20 16,-20 14,0Z" fill="#9DB57F"/><path d="M12,-10 q10,-2 12,-10" stroke="#9DB57F" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-8,-14 q8,-12 16,0" stroke="#5E5753" stroke-width="2" fill="none"/><circle cx="0" cy="-17" r="2.4" fill="#5E5753"/></g></g>`;
  }
  /* ---------- Khoảng tường giữa cửa sổ và cửa ra vào ---------- */
  // Cây bàng Singapore lá to trong chậu kem (góc tường trái, khoảng tường phải)
  function tallPlant(x, y, sc) {
    const leaves = [[0, -262, 4], [-30, -232, -28], [30, -222, 26], [-38, -186, -40], [36, -172, 38], [-26, -140, -24], [24, -118, 22], [4, -204, 8], [-12, -300, -10]];
    return `<g transform="translate(${Math.round(x)},${y}) scale(${sc})"><ellipse cx="0" cy="2" rx="36" ry="7" fill="#000" opacity=".1"/><path d="M0,-44 C-5,-130 5,-210 0,-300" stroke="#6B5A3A" stroke-width="5" fill="none"/>
      ${leaves.map(([lx, ly, r], i) => `<g transform="rotate(${r} ${lx} ${ly})"><ellipse cx="${lx}" cy="${ly}" rx="21" ry="33" fill="${['#6E9A50', '#7FAA5C', '#5E8A44'][i % 3]}"/><path d="M${lx},${ly + 30} V${ly - 28}" stroke="#4F7A3A" stroke-width="1.4"/></g>`).join('')}
      <path d="M-27,0 L-31,-46 L31,-46 L27,0Z" fill="#F3E4CC"/><rect x="-34" y="-52" width="68" height="10" rx="5" fill="#E6D2B2"/></g>`;
  }
  // Chậu cây treo dây đan rủ lá từ trần
  function macrame(x, y0, len) {
    const py = y0 + len;
    return `<path d="M${x},${y0} V${py - 34} M${x},${py - 34} L${x - 16},${py - 6} M${x},${py - 34} L${x + 16},${py - 6}" stroke="#E8D2AE" stroke-width="2"/>
      ${vines(x, py + 4, [[-14, 44, -1], [2, 64, 1], [14, 40, -1]])}<path d="M-16,0 C-16,16 16,16 16,0Z" transform="translate(${x},${py - 6})" fill="#F3E4CC"/>
      <circle cx="${x - 10}" cy="${py - 12}" r="9" fill="#7FA65E"/><circle cx="${x + 9}" cy="${py - 14}" r="10" fill="#93B870"/><circle cx="${x}" cy="${py - 22}" r="8" fill="#6A9450"/>`;
  }
  function rightWallSVG() {
    let s = L.fire?.stove ? stoveSVG(L.fire.x) : '';
    const r = L.right;
    if (!r) return s;
    const wid = placedNow().wall, artHere = !!(wid && L.art && L.art.x === r.cx);
    if (artHere) s += `<g transform="translate(${L.art.x},${L.art.y})"><g id="wallArt">${A.wall(wid, B.S.bun.outfit)}</g></g>`;
    else s += frame(r.cx, Math.max(L.top + 128, 236), 60, 72, 'paw');
    if (r.w >= 170) s += macrame(Math.round(r.cx + Math.min(70, r.w * 0.3)), L.top + 46, 110);
    if (!placedNow().lamp) s += tallPlant(r.cx, 552, 0.62);
    return s;
  }
  // Nền căn phòng của cún: tường, cửa sổ lớn và ghế cửa sổ, tường trái, tủ hoặc lò sưởi, khoảng tường phải, cửa ra vào
  function roomBG(full) {
    const lights = full && placedNow().lights ? `<g id="stringLights">${A.lights(L.W, 78)}</g>` : '';
    // Ảnh của người dùng treo trên cùng để cửa sổ lớn, kệ hay tủ không che mất ảnh đã treo từ trước
    const photos = full && B.photos ? B.photos.svg(L) : '';
    return defs() + wallSVG() + lights + windowSVG() + seatSVG() + leftWallSVG() + sideSVG() + rightWallSVG() + doorSVG() + (L.tank ? '' : tallPlant(L.desk.x - 4, 566, 0.64)) + photos;
  }

  function doorSVG() {
    const x = L.door.x, w = L.door.w, top = L.door.top, h = 540 - top, glass = L.lvl >= 5;
    let s = `<rect x="${x - 12}" y="${top - 12}" width="${w + 24}" height="${h + 12}" rx="6" fill="#EADDC4"/>`;
    if (glass) {
      const gh = h - 74;
      s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="#F7EEDC"/>
        <clipPath id="doorClip"><rect x="${x + 12}" y="${top + 12}" width="${w - 24}" height="${gh}" rx="4"/></clipPath>
        <g clip-path="url(#doorClip)"><rect x="${x}" y="${top}" width="${w}" height="${h}" fill="url(#skyGrad)"/>
          <path class="dim" data-c="#9CC48C" fill="#9CC48C" d="M${x},${top + gh * 0.62} q${w / 2},-40 ${w},-10 V540 H${x}Z"/>
          <circle class="dim" data-c="#6FA860" fill="#6FA860" cx="${x + 30}" cy="${top + gh * 0.66}" r="26"/><circle class="dim" data-c="#7FB26E" fill="#7FB26E" cx="${x + 96}" cy="${top + gh * 0.74}" r="20"/>
          <circle class="dim" data-c="#F0A6A0" fill="#F0A6A0" cx="${x + 62}" cy="${top + gh * 0.86}" r="5"/><circle class="dim" data-c="#F6D36B" fill="#F6D36B" cx="${x + 80}" cy="${top + gh * 0.92}" r="4"/><circle class="dim" data-c="#F0A6A0" fill="#F0A6A0" cx="${x + 40}" cy="${top + gh * 0.94}" r="4"/></g>
        <path d="M${x + w / 2},${top + 12} v${gh} M${x + 12},${top + 12 + gh / 2} h${w - 24}" stroke="#F7EEDC" stroke-width="6"/>`;
    } else {
      s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${L.lvl >= 2 ? '#C99A63' : '#BF9E76'}"/>
        <rect x="${x + 16}" y="${top + 18}" width="${w - 32}" height="${h * 0.42}" rx="5" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="3"/>
        <rect x="${x + 16}" y="${top + h * 0.42 + 36}" width="${w - 32}" height="${h * 0.58 - 56}" rx="5" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="3"/>`;
    }
    s += `<circle cx="${x + 18}" cy="${top + h * 0.56}" r="7" fill="#E4B54C"/><circle cx="${x + 18}" cy="${top + h * 0.56}" r="3" fill="#C9962B"/>
      <rect x="${x - 14}" y="548" width="${w + 28}" height="22" rx="7" fill="#B88A5A"/><path d="M${x},559 h${w}" stroke="#D9B383" stroke-width="3" stroke-dasharray="10 8"/>`;
    if (B.rest.activeAt(B.now()))
      s += `<g transform="translate(${x + w / 2 + 6},${top + h * 0.3}) rotate(-4)" font-family="Quicksand, sans-serif" font-weight="700" font-size="11" fill="#6B4A32" text-anchor="middle"><rect x="-38" y="-24" width="76" height="48" rx="3" fill="#FFF8E6"/><circle cx="0" cy="-18" r="3" fill="#D5503F"/><text x="0" y="0">Bà đang</text><text x="0" y="14">trông Bun</text></g>`;
    B.S.generations.slice(-3).forEach((g, i) => {
      s += `<g transform="translate(${x - 46},${top + 44 + i * 62})"><circle r="25" fill="#96693F"/><circle r="20" fill="#F3E6CC"/><g transform="translate(0,5) scale(.3)" class="bun static" data-eyes="open" data-mouth="calm">${A.head(g.outfit)}</g></g>`;
    });
    return s;
  }

  // Đồ đang bày ở tầng đang xem: tầng của Bun dùng house.placed, tầng của bạn khác dùng đồ của chỗ ở đó
  const placedNow = () => (B.floors?.viewingOther() ? B.floors.furnish(L.hab) : B.S.house.placed);
  /* ---------- Bể kính cho trăn ở nhờ trong phòng cún: đặt trên tủ trang trí, đèn sưởi thấp trên nắp (kệ gỗ ngay phía trên) ---------- */
  // Cả bể kính là vùng bấm của bạn sống trong bể (trăn nhỏ, khó bấm trúng); lớp kính trước không chặn cú bấm
  function tankSVG(t, who) {
    const x1 = t.x1 - 26, x2 = t.x2 + 26, top = t.top, base = t.base, w = x2 - x1;
    let chips = '';
    for (let i = 0; i < 16; i++) chips += `<ellipse cx="${x1 + 10 + ((i * 31) % (w - 20))}" cy="${base - 6 - (i % 3) * 3}" rx="5" ry="2.4" fill="${['#8A4C31', '#6E3A24', '#9C6042'][i % 3]}"/>`;
    const tap = who ? ` data-friend-tap data-id="${who}" style="cursor:pointer"` : '';
    const back = `<g class="tank-part" data-y="540"${tap}>
      <rect x="${x1}" y="${top}" width="${w}" height="${base - top}" fill="#5E4434"/><rect x="${x1}" y="${top}" width="${w}" height="${base - top}" fill="#2A1A12" opacity=".35"/>
      <path d="M${x1 + 8},${base - 8} C${x1 + 30},${top + 40} ${x1 + 60},${top + 30} ${x1 + 80},${top + 20}" stroke="#CDB89E" stroke-width="6" fill="none" stroke-linecap="round"/>
      ${[0, 1, 2, 3].map((i) => `<path d="M${x2 - 18 - i * 10},${base - 4} q${i % 2 ? 8 : -8},-20 ${i % 2 ? 2 : -4},-${34 + i * 6}" stroke="#6FAE52" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}
      <rect x="${x1}" y="${base - 14}" width="${w}" height="14" fill="#7A4430"/>${chips}</g>`;
    const front = `<g class="tank-part" data-y="560" pointer-events="none"><rect x="${x1}" y="${top}" width="${w}" height="${base - top}" fill="#DDEFF5" opacity=".12"/>
      <path d="M${x1 + 14},${top + 6} L${x1 + 34},${top + 6} L${x1 + 18},${base - 4} L${x1 - 2},${base - 4}Z" fill="#fff" opacity=".22"/>
      <rect x="${x1 - 4}" y="${top - 8}" width="${w + 8}" height="10" rx="3" fill="#2B2826"/><rect x="${x1 - 4}" y="${base - 2}" width="${w + 8}" height="6" rx="2" fill="#2B2826"/><rect x="${x1 - 4}" y="${top}" width="5" height="${base - top}" fill="#2B2826"/><rect x="${x2 - 1}" y="${top}" width="5" height="${base - top}" fill="#2B2826"/>
      <g transform="translate(${x2 - 40},${top - 8})"><path d="M4,0 C4,-18 32,-18 32,0Z" fill="#3A3634"/><ellipse class="heat-bulb" cx="18" cy="-1" rx="11" ry="3.5" fill="#8A7A6A"/></g></g>`;
    return back + front;
  }
  function actorsSVG(still) {
    const S = B.S, other = !!B.floors?.viewingOther(), p = placedNow(), pos = other ? {} : (S.house.pos || {}), stored = S.house.stored || [];
    // Mọi món trên sàn đều mang data-obj để trình sắp xếp phòng chọn, kéo, lật, đổi cỡ được (chỉ ở tầng của Bun)
    const tf = (key, x, y, dy) => { const o = pos[key] || {}, sc = o.s || 1; return `${other ? '' : `data-obj="${key}" `}data-y="${y + (dy || 0)}" transform="translate(${x},${y}) scale(${((o.f ? -1 : 1) * sc).toFixed(2)},${sc.toFixed(2)})"`; };
    // Thảm lông lớn dưới góc sofa và bàn trà nằm dưới cùng, thảm của Bun trải chồng lên trên
    let s = L.sofa ? `<g id="loungeRug" transform="translate(${L.sofa.x - 196},${L.sofa.y - 20})">${shaggyRug(Math.min(600, L.W * 0.56), 124)}</g>` : '';
    s += p.rug ? `<g id="rugG" ${other ? '' : 'data-obj="rug"'} ${tf('rug', L.rug.cx, L.rug.cy).replace(/data-obj="rug" /, '')}>${A.rug(p.rug, L.rug.rx, L.rug.ry)}</g>` : '<g id="rugG"></g>';
    s += '<g id="sorted">';
    if (L.tank) s += tankSVG(L.tank, still ? null : B.floors?.cur().pets.find((q) => B.floors.enclosure(q) === 'tank')?.id);
    if (p.bed) {
      const bed = A.bed(p.bed);
      s += `<g ${tf('bed', L.bed.cx, L.bed.cy, -3)}><ellipse cx="0" cy="16" rx="142" ry="14" fill="#000" opacity=".1"/>${bed.back}</g>`;
      s += `<g ${tf('bed', L.bed.cx, L.bed.cy, 3)}>${bed.front}</g>`;
    }
    if (p.lamp) s += `<g id="floorLamp" ${tf('lamp', L.lamp.x, L.lamp.y)}>${A.lamp(p.lamp)}</g>`;
    // Bát của Bun: ở tầng của bạn khác thì ẩn đi (vẫn giữ để phần cập nhật bát không bị lỗi)
    s += `<g id="bowlFood" ${tf('bowlFood', L.bowls.fx, L.bowls.fy)}${other ? ' style="display:none"' : ''}></g><g id="bowlWater" ${tf('bowlWater', L.bowls.wx, L.bowls.wy)}${other ? ' style="display:none"' : ''}></g>`;
    // Đồ chơi: tầng của Bun bày đồ Bun đã mua; tầng của bạn khác có sẵn món chính của chỗ ở đó
    const toyIds = other ? B.floors.toys(L.hab) : S.house.owned.filter((id) => id.startsWith('toy_') && !stored.includes(id) && (!B.inHab || B.inHab(B.item(id))));
    toyIds.forEach((id) => {
      const q = L.toys[id];
      if (q) s += `<g class="toy" data-toy="${id}" ${tf(id, q.x, q.y)}>${A.toy(id)}</g>`;
    });
    if (p.plant) s += `<g ${tf('plant', L.plant.x, L.plant.y)}>${A.plant(p.plant)}</g>`;
    if (L.sofa) s += `<g class="sofa" ${tf('sofa', L.sofa.x, L.sofa.y)}>${sofaArt()}</g>`;
    // Đồ riêng của các bạn sống ở tầng này, mỗi bạn một góc (bạn trong bể kính thì đồ nhỏ lại, đặt trên đáy bể)
    if (B.pets?.objects) B.pets.objects(L).forEach((o) => {
      if (o.fixed) s += `<g class="pet-obj" data-owner="${o.pet.id}" data-y="${o.y}" transform="translate(${o.x},${o.y - (o.lift || 0)}) scale(${o.s || 1})">${o.html}</g>`;
      else s += `<g class="pet-obj" data-owner="${o.pet.id}" ${tf(o.key, o.x, o.y)}>${o.html}</g>`;
    });
    s += (still ? still() : (B.friends ? B.friends.svg() : '') + A.bun({ id: 'bun', outfit: S.bun.outfit })) + '</g>';
    return s;
  }

  /* ---------- Ảnh chụp một tầng cho màn "Cả nhà": nền, đồ đạc, chuồng, bể và các bạn ngồi yên ở góc của mình ---------- */
  function snapshot(i, tag) {
    const keep = L, back = B.floors.peek(i), f = B.floors.list()[i];
    let out = '';
    try {
      L = computeLayout();
      const still = () => {
        let s = '';
        const sit = (sp, x, y, sc, outfit, lift) => `<g data-y="${Math.round(y)}" transform="translate(${Math.round(x)},${Math.round(y - (lift || 0))}) scale(${sc.toFixed(2)})">${A.bun({ species: sp, pose: 'sit', outfit: outfit || {}, mood: 'happy' })}</g>`;
        const k = (sp) => (B.CREATURES?.[sp]?.scale || 1), fs = (sp) => (B.friends?.size ? B.friends.size(sp) : 0.8) * 0.9;
        if (f.bun) s += sit(B.S.bun.species, L.rug.cx - 40, L.rug.cy + 30, 0.86 * k(B.S.bun.species), B.S.bun.outfit);
        const objs = B.pets?.objects ? B.pets.objects(L) : [];
        f.pets.forEach((p, n) => {
          const enc = B.floors.enclosure(p), bed = objs.find((o) => o.pet === p && o.it.role === 'bed');
          if (enc === 'tank' && L.tank) s += sit(p.kind, L.tank.cx - 20, L.tank.y1 + 2, 0.5 * fs(p.kind), null, L.tank.lift);
          else if (bed) s += sit(p.kind, bed.x + 70, bed.y + 24, fs(p.kind));
          else s += sit(p.kind, L.rug.cx + 90 + n * 60, L.rug.cy + 20, fs(p.kind));
        });
        return s;
      };
      const bg = L.hab && L.hab !== 'room' ? B.habitats.bg(L) : roomBG(false);
      out = `<svg viewBox="0 150 ${L.W} 650" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${bg}<g class="snap-actors">${actorsSVG(still)}</g>${B.habitats ? B.habitats.front(L) : ''}</svg>`;
    } catch (e) { out = ''; }
    back(); L = keep;
    // Đổi tên id (kể cả trong url(#...) và href) để ảnh chụp không lấy nhầm gradient, hoa văn của cảnh chính
    const t = tag || 'sn' + i + '-';
    return out.replace(/\bid="([^"]+)"/g, `id="${t}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${t}$1)`).replace(/href="#([^"]+)"/g, `href="#${t}$1"`).replace(/data-obj="[^"]*"/g, '');
  }
  // Xếp các món trong ảnh chụp theo chiều sâu như cảnh chính
  function sortIn(root) {
    root.querySelectorAll('[id$="sorted"]').forEach((g) => Array.from(g.children).sort((a, b) => +a.dataset.y - +b.dataset.y).forEach((c) => g.appendChild(c)));
  }

  /* ---------- Dựng cảnh ---------- */
  function build() {
    if (B.habitats) B.habitats.ensure();
    L = computeLayout();
    const vb = `0 ${L.top} ${L.W} ${L.H}`;
    ['svgBg', 'svgActors', 'svgMul', 'svgGlow'].forEach((id) => { el(id).setAttribute('viewBox', vb); el(id).setAttribute('preserveAspectRatio', 'xMidYMax slice'); });
    if (L.hab && L.hab !== 'room') el('svgBg').innerHTML = B.habitats.bg(L);
    else el('svgBg').innerHTML = roomBG(true);
    el('svgActors').innerHTML = actorsSVG();
    el('svgMul').innerHTML = `<defs><radialGradient id="cut"><stop offset="0" stop-color="#FFF6E0" stop-opacity="1"/><stop offset=".42" stop-color="#FFF0CF" stop-opacity=".72"/><stop offset="1" stop-color="#FFF0CF" stop-opacity="0"/></radialGradient></defs>
      <rect id="amb" x="0" y="-1400" width="${L.W}" height="3400" fill="#ffffff"/><g id="cuts"></g>`;
    el('svgGlow').innerHTML = `<defs><radialGradient id="halo"><stop offset="0" stop-color="#FFE7A8" stop-opacity=".75"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>
      <linearGradient id="beamG" x1="0" y1="0" x2="0" y2="1"><stop id="beamC1" offset="0" stop-color="#FFF3D0" stop-opacity=".9"/><stop id="beamC2" offset="1" stop-color="#FFF3D0" stop-opacity=".1"/></linearGradient>
      <filter id="soft" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="8"/></filter></defs>
      <polygon id="beam" fill="url(#beamG)" opacity="0"/><polygon id="patch" filter="url(#soft)" opacity="0"/><g id="halos"></g>${B.habitats ? B.habitats.front(L) : ''}`;
    sortAll();
    updateBowls(); updateJar(); updateLight();
    B.emit('sceneBuilt', L);
  }

  /* ---------- Ánh sáng theo giờ ---------- */
  const KEYS = [
    { h: 0, top: '#0E1730', bot: '#222C4C', amb: '#5A5F8E', beam: 0, bc: '#FFF3D0', star: 1, dark: 0.74 },
    { h: 4.6, top: '#0E1730', bot: '#222C4C', amb: '#5A5F8E', beam: 0, bc: '#FFF3D0', star: 1, dark: 0.74 },
    { h: 5.6, top: '#2C3760', bot: '#B98FA0', amb: '#9A8FB0', beam: 0, bc: '#FFE7C2', star: 0.4, dark: 0.5 },
    { h: 6.5, top: '#8FB2DC', bot: '#FBD2B0', amb: '#F3D3BE', beam: 0.4, bc: '#FFE7C2', star: 0, dark: 0.12 },
    { h: 8, top: '#8EC3EA', bot: '#DDF0F7', amb: '#FFF4E3', beam: 0.55, bc: '#FFF3D0', star: 0, dark: 0 },
    { h: 12, top: '#7DBAEA', bot: '#D6EEFA', amb: '#FFFFFF', beam: 0.3, bc: '#FFFBEA', star: 0, dark: 0 },
    { h: 15.5, top: '#86BDE6', bot: '#E6EEDD', amb: '#FFF2DA', beam: 0.55, bc: '#FFE6AE', star: 0, dark: 0 },
    { h: 17, top: '#8CAFD8', bot: '#FBD79C', amb: '#FFDDAE', beam: 0.85, bc: '#FFC978', star: 0, dark: 0.04 },
    { h: 18, top: '#6F7FB5', bot: '#F6A77A', amb: '#EDB093', beam: 0.5, bc: '#FFA766', star: 0, dark: 0.18 },
    { h: 18.9, top: '#3B4578', bot: '#B9788A', amb: '#9C88AA', beam: 0, bc: '#FFA766', star: 0.3, dark: 0.46 },
    { h: 20, top: '#141D3A', bot: '#2A3355', amb: '#666896', beam: 0, bc: '#FFF3D0', star: 1, dark: 0.7 },
    { h: 24, top: '#0E1730', bot: '#222C4C', amb: '#5A5F8E', beam: 0, bc: '#FFF3D0', star: 1, dark: 0.74 },
  ];
  function sample(h) {
    h = ((h % 24) + 24) % 24;
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = U.clamp((h - a.h) / (b.h - a.h), 0, 1), n = (k) => a[k] + (b[k] - a[k]) * t;
    return { top: mix(a.top, b.top, t), bot: mix(a.bot, b.bot, t), amb: mix(a.amb, b.amb, t), bc: mix(a.bc, b.bc, t), beam: n('beam'), star: n('star'), dark: n('dark') };
  }
  function curtainsClosed(h) {
    const S = B.S;
    if (B.time.preview != null) return h >= 22.5 || h < 5.5;
    return h >= 22.5 || h < 5 || (S.day.eveningDone && h >= 19) || (!S.day.morningDone && h < 12);
  }
  let lightState = {};
  function updateSky(h, wx, k, w) {
    let top = k.top, bot = k.bot;
    if (wx === 'rain') { top = mix(top, '#6F7C8C', 0.6); bot = mix(bot, '#A9B4BE', 0.6); }
    else if (wx === 'cloudy') { top = mix(top, '#9AA9B8', 0.35); bot = mix(bot, '#D5DCE0', 0.35); }
    if (!el('skyTop')) return; // bể kính không có bầu trời
    el('skyTop').setAttribute('stop-color', top); el('skyBot').setAttribute('stop-color', bot);
    const dp = (h - 5.6) / 13, np = (((h - 18.6) % 24) + 24) % 24 / 11;
    updateSun(dp, wx, w); updateMoon(np, wx, w);
    el('stars').setAttribute('opacity', (k.star * (wx === 'clear' ? 1 : 0.15)).toFixed(2));
    U.$$('#svgBg .dim').forEach((e) => e.setAttribute('fill', mix(e.dataset.c, '#0C1430', k.dark)));
    let overcast = 0;
    if (wx === 'rain') overcast = 0.5;
    else if (wx === 'cloudy') overcast = 0.22;
    el('overcast').setAttribute('opacity', overcast);
    el('rain').style.display = wx === 'rain' ? '' : 'none';
    el('clouds').setAttribute('opacity', wx === 'clear' ? 0.9 : 0.5);
  }
  function updateSun(dp, wx, w) {
    const sun = el('sun');
    if (dp <= 0 || dp >= 1 || wx === 'rain') { sun.style.display = 'none'; return; }
    sun.style.display = '';
    sun.setAttribute('cx', (w.x1 + dp * w.w).toFixed(1));
    sun.setAttribute('cy', (w.bot - 40 - Math.sin(Math.PI * dp) * (w.bot - w.top) * 0.95).toFixed(1));
    sun.setAttribute('opacity', wx === 'cloudy' ? 0.45 : 1);
    sun.setAttribute('fill', mix('#FFEFB0', '#FFB36B', Math.pow(Math.abs(dp - 0.5) * 2, 3)));
  }
  function updateMoon(np, wx, w) {
    const moon = el('moon');
    if (np <= 0 || np >= 1 || wx !== 'clear') { moon.style.display = 'none'; return; }
    moon.style.display = '';
    moon.setAttribute('transform', `translate(${(w.x1 + 20 + np * (w.w - 40)).toFixed(1)},${(w.bot - 70 - Math.sin(Math.PI * np) * (w.bot - w.top) * 0.55).toFixed(1)})`);
  }
  function lampSources(S, lampOn) {
    const src = [];
    if (!lampOn) return src;
    src.push({ x: L.deskLamp.x, y: L.deskLamp.y + 30, r: 440, a: 1, halo: 64, hy: L.deskLamp.y });
    const lamp = placedNow().lamp;
    if (lamp) { const y = L.lamp.y - (B.item(lamp)?.glow ?? (lamp === 'lamp1' ? 250 : 170)); src.push({ x: L.lamp.x, y: y + 40, r: 420, a: 1, halo: lamp === 'lamp1' ? 70 : 84, hy: y }); }
    if (placedNow().lights) for (let x = 85; x < L.W; x += 190) src.push({ x, y: 100, r: 170, a: 0.75, halo: 0 });
    return src;
  }
  function effectSources(S, lampOn, fireOn, dark) {
    const src = [];
    if (fireOn) src.push({ x: L.fire ? L.fire.x : L.shelf.cx, y: L.fire ? L.fire.y - 20 : 500, r: lampOn ? 340 : 280, a: 1, halo: 78, hy: L.fire ? L.fire.y - 30 : 500, cls: 'flick' });
    if (!lampOn && dark) src.push({ x: L.jar.x, y: L.jar.y, r: 110, a: 0.55, halo: 26, hy: L.jar.y });
    return src;
  }
  function drawLightSources(S, lampOn, fireOn, dark, extra) {
    const sources = lampSources(S, lampOn).concat(effectSources(S, lampOn, fireOn, dark), extra || []);
    el('cuts').innerHTML = sources.map((source) => `<circle class="${source.cls || ''}" cx="${source.x}" cy="${source.y}" r="${source.r}" fill="url(#cut)" opacity="${source.a}"/>`).join('');
    el('halos').innerHTML = sources.filter((source) => source.halo).map((source) => `<circle class="${source.cls || ''}" cx="${source.x}" cy="${source.hy}" r="${source.halo * 1.7}" fill="url(#halo)" opacity=".55"/>`).join('');
  }
  function updateBeam(h, wx, k, w, lampOn, closed) {
    let weatherFactor = 1;
    if (wx === 'rain') weatherFactor = 0.08;
    else if (wx === 'cloudy') weatherFactor = 0.45;
    let ba = k.beam * weatherFactor, bc = k.bc, dx = -150 + 300 * U.clamp((h - 6) / 12, 0, 1);
    if (ba < 0.02 && (h >= 20 || h < 4.6) && wx === 'clear' && !lampOn) { ba = 0.3; bc = '#C9D6FF'; dx = 70; }
    if (closed) ba *= 0.12;
    const beam = el('beam'), patch = el('patch');
    if (ba <= 0.015) { beam.setAttribute('opacity', 0); patch.setAttribute('opacity', 0); return; }
    const p1 = w.x1 + dx, p2 = w.x2 + dx, q1 = p1 + dx * 0.45 - 12, q2 = p2 + dx * 0.45 + 12;
    beam.setAttribute('points', `${w.x1},${w.top} ${w.x2},${w.top} ${q2},736 ${q1},736`);
    patch.setAttribute('points', `${p1},604 ${p2},604 ${q2},736 ${q1},736`);
    patch.setAttribute('fill', bc); el('beamC1').setAttribute('stop-color', bc); el('beamC2').setAttribute('stop-color', bc);
    beam.setAttribute('opacity', (ba * 0.42).toFixed(3)); patch.setAttribute('opacity', (ba * 0.62).toFixed(3));
  }
  function updateLight() {
    if (!L) return;
    const S = B.S, h = B.time.visualHour(), wx = weather(), k = sample(h), w = L.win, scene = el('scene');
    updateSky(h, wx, k, w);

    const dark = h >= 17.7 || h < 6.6;
    const lightsOff = (S.day.eveningDone && B.time.preview == null && (h >= 19 || h < 5)) || h >= 23.5 || h < 5;
    const lampOn = (dark || (wx === 'rain' && h >= 15.5)) && !lightsOff;
    const fireOn = L.lvl >= 4 && (dark || season() === 'winter' || wx === 'rain');
    let amb = k.amb;
    if (wx === 'rain') amb = mix(amb, '#8E97AB', 0.3); else if (wx === 'cloudy') amb = mix(amb, '#C9CCD3', 0.15);
    if (lampOn) amb = mix(amb, '#DDBB96', 0.36);
    el('amb').setAttribute('fill', amb);

    const closed = B.habitats?.open(L.hab) ? false : curtainsClosed(h);
    const hab = B.habitats ? B.habitats.light(L, { h, dark, closed, lampOn }) : { extra: [], handledBeam: false };
    drawLightSources(S, lampOn, fireOn, dark, hab.extra);

    if (!hab.handledBeam) updateBeam(h, wx, k, w, lampOn, closed);

    scene.classList.toggle('lamp-on', lampOn);
    scene.classList.toggle('fire-on', fireOn);
    scene.classList.toggle('is-dark', dark);
    scene.classList.toggle('curtains-closed', closed);
    const hand = U.$('#wallArt .clock-h');
    if (hand) {
      const d = new Date(B.now()), hh = B.time.preview != null ? h : d.getHours() + d.getMinutes() / 60, mm = B.time.preview != null ? (h % 1) * 60 : d.getMinutes();
      hand.setAttribute('transform', `rotate(${(hh % 12) * 30})`);
      U.$('#wallArt .clock-m').setAttribute('transform', `rotate(${mm * 6})`);
    }
    lightState = { lampOn, fireOn, dark, lightsOff, closed, wx, h };
    return lightState;
  }

  function updateBowls() {
    if (!L) return;
    const st = B.S.bun.stats;
    const lv = (v) => {
      if (v > 60) return 2;
      if (v > 28) return 1;
      return 0;
    };
    if (el('bowlFood')) el('bowlFood').innerHTML = A.bowl('food', lv(st.hunger));
    if (el('bowlWater')) el('bowlWater').innerHTML = A.bowl('water', lv(st.thirst));
  }
  function updateJar() {
    const g = el('jarStars');
    if (!g) return;
    const n = Math.min(12, B.tasks.stats(B.time.today()).done);
    let s = '';
    for (let i = 0; i < n; i++) s += `<polygon class="jar-star" points="${A.starPts(-7 + (i % 3) * 7, -6 - Math.floor(i / 3) * 8, 3.8)}" fill="#F2C14E"/>`;
    g.innerHTML = s;
  }

  /* ---------- Thứ tự trước sau ---------- */
  function sortAll() {
    const g = el('sorted'), bun = el('bun');
    Array.from(g.children).filter((c) => c !== bun).sort((a, b) => +a.dataset.y - +b.dataset.y).forEach((c) => g.appendChild(c));
    placeBun(bun?._y ?? 700);
  }
  function placeBun(y) {
    const g = el('sorted'), bun = el('bun');
    if (!g || !bun) return;
    bun._y = y;
    let before = null;
    for (const c of g.children) { if (c !== bun && +c.dataset.y > y) { before = c; break; } }
    if (bun.nextElementSibling !== before) before ? before.before(bun) : g.append(bun);
  }
  function moveToy(id, x, y) {
    const t = U.$(`#sorted .toy[data-toy="${id}"]`);
    if (!t) return;
    t.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
    if (Math.abs(+t.dataset.y - y) > 4) { t.dataset.y = Math.round(y); sortAll(); }
  }

  /* ---------- Chuyển đổi toạ độ ---------- */
  function toScreen(x, y) {
    const svg = el('svgActors'), pt = svg.createSVGPoint();
    pt.x = x; pt.y = y;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m), r = el('scene').getBoundingClientRect();
    return { x: p.x - r.left, y: p.y - r.top };
  }
  function fromScreen(cx, cy) {
    const svg = el('svgActors'), pt = svg.createSVGPoint();
    pt.x = cx; pt.y = cy;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function spots() {
    return {
      door: { x: L.door.x + L.door.w / 2 - 14, y: 604 },
      window: { x: L.win.cx, y: 598 },
      desk: { x: L.desk.x + L.desk.w / 2 + 34, y: 606 },
      rug: { x: L.rug.cx, y: L.rug.cy + 8 },
      // Chưa có giường (đã cất vào kho) thì Bun ngủ trên thảm
      bed: placedNow().bed ? { x: L.bed.cx, y: L.bed.cy, lift: B.item(placedNow().bed)?.lift || 0 } : { x: L.rug.cx + 40, y: L.rug.cy + 10 },
      food: { x: L.bowls.fx + 96, y: L.bowls.fy - 6 },
      water: { x: L.bowls.wx + 96, y: L.bowls.wy - 6 },
      front: { x: Math.round(L.W * 0.5), y: 744 },
      fire: L.fire ? { x: U.clamp(L.fire.x - 80, L.floor.x1 + 30, L.floor.x2 - 30), y: Math.max(604, L.fire.y + 36) } : { x: L.shelf.cx - 20, y: 604 },
    };
  }

  // Đẩy một điểm đích ra khỏi vùng bị đồ to che (sau lưng sofa, trong chuồng quây) ra mép gần nhất còn nằm trên sàn
  function free(x, y) {
    const f = L && L.floor;
    for (const b of (L && L.block) || []) {
      if (!(x > b.x1 && x < b.x2 && y > b.y1 && y < b.y2)) continue;
      const opts = [{ x: b.x1 - 24, y }, { x: b.x2 + 24, y }, { x, y: b.y1 - 12 }].filter((p) => !f || (p.x >= f.x1 && p.x <= f.x2 && p.y >= f.y1 && p.y <= f.y2));
      if (!opts.length) return { x: f ? U.clamp(b.x2 + 24, f.x1, f.x2) : b.x2 + 24, y };
      return opts.reduce((a, p) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(a.x - x, a.y - y) ? p : a));
    }
    return { x, y };
  }
  B.scene = { build, free, snapshot, sortIn, placed: () => placedNow(), updateLight, updateBowls, updateJar, sortAll, placeBun, moveToy, toScreen, fromScreen, spots, weather, season, layout: () => L, light: () => lightState, mix, sky: (h) => sample(h) };
})();
