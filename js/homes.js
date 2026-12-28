/* Hiên Nhà Bun — ba chỗ ở riêng theo loài, đăng ký vào habitats.js:
   - Nhà lưới của mèo: khung gỗ, vách lưới, tháp leo lông xù, bậc treo tường, cây rủ.
   - Vườn thỏ: khung gỗ lưới mắt cáo giữa bãi cỏ, ghế gỗ, bục có bậc, ống gỗ để chui.
   - Chuồng gỗ của nhím: bể khung gỗ có đèn trên nóc, nền đất, lá khô, khúc gỗ, bánh xe chạy.
   Dùng chung cơ chế cất đồ theo chỗ ở, cấp nhà, cúp, ảnh và chế độ sắp xếp của habitats.js. */
(function () {
  'use strict';
  const B = window.B, H = B.habitats;
  if (!H || !H.register) return;
  const { rnd, shadow, leaf, rockShape, moss, pothos, trophiesAndWall, portraitsAndRest } = H.kit;
  const f1 = (n) => (+n).toFixed(1);
  const paw = (x, y, s, c) => `<g transform="translate(${x},${y}) scale(${s})" fill="${c}"><ellipse cx="0" cy="3" rx="7" ry="6"/><circle cx="-7.5" cy="-5" r="3"/><circle cx="-2.6" cy="-9.5" r="3"/><circle cx="2.6" cy="-9.5" r="3"/><circle cx="7.5" cy="-5" r="3"/></g>`;
  const jar = (x, y) => `<g transform="translate(${x},${y})"><rect x="-13" y="-38" width="26" height="38" rx="8" fill="#EAF2EE" opacity=".75" stroke="#B8C7BF" stroke-width="1.5"/><rect x="-10" y="-43" width="20" height="7" rx="3" fill="#C89B66"/><g id="jarStars"></g></g>`;
  const flower = (x, y, r, c) => `<g transform="translate(${f1(x)},${f1(y)})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="${-r}" rx="${f1(r * 0.62)}" ry="${f1(r)}" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="${f1(r * 0.55)}" fill="#F2B93B"/></g>`;
  const tuft = (x, y, c) => `<path d="M${f1(x)},${f1(y)} l-4,-10 M${f1(x)},${f1(y)} l1,-13 M${f1(x)},${f1(y)} l6,-9" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`;

  /* ---------- Bầu trời ngoài trời: mặt trời, trăng, sao, mây, mưa chạy theo giờ thật như cửa sổ trong phòng ---------- */
  function skyBlock(L, clip, backdrop) {
    const w = L.win, h = w.bot - w.top, H2 = w.bot - L.top + 320;
    let stars = '', rain = '';
    for (let i = 0; i < 26; i++) stars += `<circle class="star" cx="${f1(w.x1 + rnd(i + 3000) * w.w)}" cy="${f1(w.top + rnd(i + 3040) * h * 0.7)}" r="${f1(0.8 + rnd(i + 3080) * 1.3)}" fill="#fff" style="animation-delay:${f1(rnd(i + 3120) * 4)}s"/>`;
    for (let i = 0; i < 48; i++) rain += `<path class="drop" d="M${f1(rnd(i + 3200) * L.W)},${f1(w.top - 30 + rnd(i + 3220) * 260)} l-7,26" style="animation-delay:${(-rnd(i + 3240) * 1.2).toFixed(2)}s;animation-duration:${(0.55 + rnd(i + 3280) * 0.4).toFixed(2)}s"/>`;
    const cloud = (cx, cy, k, c) => `<g class="cloud ${c}"><ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${44 * k}" ry="${14 * k}" class="dim" data-c="#FFFFFF" fill="#fff"/><ellipse cx="${f1(cx + 26 * k)}" cy="${f1(cy - 9 * k)}" rx="${28 * k}" ry="${13 * k}" class="dim" data-c="#FFFFFF" fill="#fff"/><ellipse cx="${f1(cx - 24 * k)}" cy="${f1(cy - 4 * k)}" rx="${20 * k}" ry="${10 * k}" class="dim" data-c="#FFFFFF" fill="#fff"/></g>`;
    return `<defs><linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1"><stop id="skyTop" offset="0" stop-color="#8EC3EA"/><stop id="skyBot" offset="1" stop-color="#DDF0F7"/></linearGradient><clipPath id="skyClip">${clip}</clipPath></defs>
      <g clip-path="url(#skyClip)"><rect x="-20" y="${L.top - 60}" width="${L.W + 40}" height="${H2}" fill="url(#skyGrad)"/>
        <g id="stars">${stars}</g><circle id="sun" r="26" fill="#FFEFB0"/>
        <g id="moon"><circle r="17" fill="#F6F1DC"/><circle cx="-4" cy="-3" r="3" fill="#E4DEC4"/><circle cx="5" cy="4" r="2" fill="#E4DEC4"/></g>
        <g id="clouds">${cloud(w.x1 + w.w * 0.14, w.top + 52, 1, 'c1')}${cloud(w.x1 + w.w * 0.6, w.top + 98, 0.8, 'c2')}${cloud(w.x1 + w.w * 0.9, w.top + 34, 0.7, 'c1')}</g>
        ${backdrop || ''}
        <rect id="overcast" x="-20" y="${L.top - 60}" width="${L.W + 40}" height="${H2}" fill="#93A0AE" opacity="0"/>
        <g id="rain" style="display:none">${rain}</g></g>`;
  }
  // Ngoài trời không có ô cửa sổ: tắt vệt nắng xiên, chỉ còn trời sáng tối theo giờ
  function openLight() {
    const scene = document.getElementById('scene');
    scene.classList.remove('heat-on');
    ['beam', 'patch'].forEach((id) => document.getElementById(id)?.setAttribute('opacity', 0));
    return { extra: [], handledBeam: true };
  }

  /* ======================= NHÀ LƯỚI CỦA MÈO ======================= */
  const CA = { wood: '#B98552', woodD: '#8E5F38', woodL: '#D9A877', fluff: '#F4ECE2', fluffD: '#DED3C6', grey: '#CBC4BC', greyD: '#ADA59D' };
  // Đệm lông tròn của tháp mèo: mặt trên kem, mép bông xù
  function fluff(cx, y, rx, c1, c2) {
    const n = Math.max(6, Math.round(rx / 7));
    let tufts = '';
    for (let i = 0; i <= n; i++) { const a = Math.PI * (i / n); tufts += `<circle cx="${f1(cx - Math.cos(a) * rx * 0.97)}" cy="${f1(y + 5 + Math.sin(a) * rx * 0.24)}" r="7" fill="${c2}"/>`; }
    return `<ellipse cx="${cx}" cy="${y + 10}" rx="${rx}" ry="${f1(rx * 0.26 + 6)}" fill="${c2}"/>${tufts}<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${f1(rx * 0.26)}" fill="${c1}"/><ellipse cx="${f1(cx - rx * 0.25)}" cy="${f1(y - rx * 0.07)}" rx="${f1(rx * 0.42)}" ry="${f1(rx * 0.08)}" fill="#fff" opacity=".4"/>`;
  }
  // Trụ quấn dây thừng sisal
  function sisal(x, y1, y2, w) {
    let lines = '';
    for (let y = y1 + 4; y < y2; y += 6) lines += `<path d="M${x - w / 2},${y} q${w / 2},3 ${w},0" stroke="#B28C5A" stroke-width="1.6" fill="none"/>`;
    return `<rect x="${x - w / 2}" y="${y1}" width="${w}" height="${y2 - y1}" fill="#DDC292"/>${lines}<rect x="${x - w / 2}" y="${y1}" width="${f1(w * 0.24)}" height="${y2 - y1}" fill="#000" opacity=".09"/><rect x="${f1(x + w * 0.1)}" y="${y1}" width="${f1(w * 0.14)}" height="${y2 - y1}" fill="#fff" opacity=".2"/>`;
  }
  // Tháp mèo: đế lông, hộp trốn cửa tròn, hai trụ sisal, ba tầng đệm, quả bông lủng lẳng
  function catTree(t) {
    const x = t.x, base = t.base, cubTop = base - 94, hole = base - 52;
    let s = `<ellipse cx="${x}" cy="${base + 4}" rx="156" ry="12" fill="#000" opacity=".12"/>`;
    s += sisal(x + 70, 482, base - 18, 26) + sisal(x - 40, 300, cubTop + 4, 30);
    s += `<rect x="${x - 146}" y="${base - 26}" width="284" height="26" rx="11" fill="${CA.fluffD}"/><rect x="${x - 146}" y="${base - 28}" width="284" height="13" rx="6" fill="${CA.fluff}"/>`;
    s += `<rect x="${x - 116}" y="${cubTop}" width="132" height="${base - 24 - cubTop}" rx="18" fill="#E8DED0"/><rect x="${x - 116}" y="${cubTop}" width="132" height="15" rx="7" fill="#F7F0E6"/>
      <ellipse cx="${x - 50}" cy="${hole}" rx="29" ry="26" fill="#6A5442"/><ellipse cx="${x - 50}" cy="${hole + 4}" rx="23" ry="19" fill="#3E2F24"/>`;
    s += fluff(x + 70, 480, 62, CA.fluff, CA.fluffD);
    s += fluff(x - 96, 388, 58, CA.grey, CA.greyD);
    // Tầng trên cùng có vành như một chiếc ổ
    s += fluff(x - 24, 300, 74, CA.fluff, CA.fluffD) + `<path d="M${x - 98},300 C${x - 98},270 ${x + 50},270 ${x + 50},300" stroke="${CA.fluffD}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M${x - 92},296 C${x - 90},276 ${x + 44},276 ${x + 44},296" stroke="#fff" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/>`;
    s += `<path d="M${x - 142},398 q-4,30 2,58" stroke="#8A6A4A" stroke-width="1.6" fill="none"/><circle cx="${x - 140}" cy="462" r="10" fill="#E46F6F"/><circle cx="${x - 143}" cy="459" r="3" fill="#fff" opacity=".5"/>`;
    return s;
  }
  // Bậc lông xù gắn trên một trụ cao để mèo nhảy dần lên kệ
  function wallSteps(L) {
    const st = L.steps, px = L.stepPost;
    let s = sisal(px, st[2].y - 6, L.tree.base - 6, 24) + `<rect x="${px - 36}" y="${L.tree.base - 16}" width="72" height="16" rx="7" fill="${CA.fluffD}"/>`;
    st.forEach((p) => {
      s += `<path d="M${px},${p.y + 14} L${p.x},${p.y + 14}" stroke="${CA.woodD}" stroke-width="8" stroke-linecap="round"/>` + fluff(p.x, p.y, 38, CA.fluff, CA.fluffD);
    });
    return s;
  }
  function catioLayout(L) {
    const W = L.W, T = L.top;
    L.win = { cx: Math.round(W * 0.5), w: Math.round(W * (L.lvl >= 3 ? 0.86 : 0.74)), top: Math.min(140, T + 96), bot: 432 };
    L.desk = { x: 24, w: 196, top: 458 };
    L.deskLamp = { x: 24 + 46, y: 458 - 34 };
    L.jar = { x: 24 + 196 - 30, y: 458 - 18 };
    L.tree = { x: Math.round(W * 0.335), base: 556 };
    L.stepPost = Math.round(W * 0.6);
    L.steps = [{ x: L.stepPost - 50, y: 480 }, { x: L.stepPost + 50, y: 416 }, { x: L.stepPost - 44, y: 352 }];
    L.shelf = { cx: Math.round(W * 0.76), w: 180, y: 318 };
    L.door = { x: W - 186, w: 140, top: 352 };
    L.lamp = { x: Math.round(W * 0.8), y: 566 };
    L.toys.toy_yarn = { x: Math.round(W * 0.56), y: 772 };
    L.toys.toy_post = { x: Math.round(W * 0.14), y: 650 };
    L.fire = { x: Math.round(W * 0.49), y: 556 };
  }
  function catioBG(L) {
    const W = L.W, T = L.top, lvl = L.lvl, d = L.door, k = L.desk, sh = L.shelf, beam = T + 40;
    // Khu vườn sau vách lưới: hàng cây xa, bờ giậu có hoa; cấp 5 thêm ao cá
    let back = '';
    for (let i = 0, x = -30; x < W + 60; i++) { const r = 46 + rnd(i + 4000) * 36; back += `<circle class="dim" data-c="#A6CB92" fill="#A6CB92" cx="${f1(x)}" cy="${f1(436 - rnd(i + 4030) * 54)}" r="${f1(r)}"/>`; x += r * 1.25; }
    for (let i = 0, x = -20; x < W + 60; i++) { const r = 30 + rnd(i + 4060) * 22; back += `<circle class="dim" data-c="${i % 2 ? '#5E9A4A' : '#6FAA55'}" fill="${i % 2 ? '#5E9A4A' : '#6FAA55'}" cx="${f1(x)}" cy="${f1(502 - rnd(i + 4090) * 26)}" r="${f1(r)}"/>`; x += r * 1.3; }
    back += `<rect class="dim" data-c="#5E9A4A" fill="#5E9A4A" x="-10" y="498" width="${W + 20}" height="70"/>`;
    for (let i = 0; i < 44; i++) back += `<circle cx="${f1(rnd(i + 4120) * W)}" cy="${f1(472 + rnd(i + 4160) * 62)}" r="3.4" fill="${['#FFFFFF', '#F6D36B', '#F3B6C2'][i % 3]}"/>`;
    if (lvl >= 5) {
      const px = Math.round(W * 0.47);
      back += `<ellipse cx="${px}" cy="532" rx="170" ry="24" fill="#7E8C86"/><ellipse cx="${px}" cy="530" rx="156" ry="18" fill="#6E9FB4"/><ellipse cx="${px}" cy="528" rx="130" ry="12" fill="#8EC3D8"/>
        <path d="M${px - 60},528 c8,-6 20,-6 26,0 c-6,5 -18,5 -26,0Z M${px + 20},532 c8,-5 18,-5 24,0 c-6,4 -16,4 -24,0Z" fill="#F08A3E"/><circle cx="${px - 100}" cy="526" r="9" fill="#6FAE52"/><circle cx="${px + 96}" cy="530" r="11" fill="#5E9A44"/>`;
    }
    let s = skyBlock(L, `<rect x="0" y="${T - 60}" width="${W}" height="${612 - T}"/>`, back);
    s += `<defs><pattern id="caMesh" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0,6 h12 M6,0 v12" stroke="#3E3A36" stroke-width="1" opacity=".32"/></pattern>
      <linearGradient id="caTurf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6CA448"/><stop offset="1" stop-color="#8DC262"/></linearGradient></defs>
      <rect x="0" y="${beam + 20}" width="${W}" height="${532 - beam - 20}" fill="url(#caMesh)"/>`;
    // Khung gỗ: cột, xà trên, thanh giằng giữa, ván chân
    [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * W)).forEach((x) => (s += `<rect x="${x - 10}" y="${beam}" width="20" height="${556 - beam}" fill="${CA.wood}"/><rect x="${x - 10}" y="${beam}" width="5" height="${556 - beam}" fill="${CA.woodL}" opacity=".6"/><rect x="${x + 6}" y="${beam}" width="4" height="${556 - beam}" fill="${CA.woodD}" opacity=".5"/>`));
    s += `<rect x="0" y="${beam - 6}" width="${W}" height="28" fill="${CA.wood}"/><rect x="0" y="${beam - 6}" width="${W}" height="6" fill="${CA.woodL}"/><rect x="0" y="${beam + 18}" width="${W}" height="4" fill="${CA.woodD}" opacity=".6"/>
      <rect x="0" y="398" width="${W}" height="11" fill="${CA.wood}"/><rect x="0" y="398" width="${W}" height="3" fill="${CA.woodL}"/>
      <rect x="0" y="526" width="${W}" height="26" fill="${CA.woodD}"/><rect x="0" y="526" width="${W}" height="5" fill="${CA.wood}"/>`;
    if (lvl >= 3) s += `<path d="M${f1(W * 0.04)},${beam + 20} L${f1(W * 0.58)},${beam + 14} L${f1(W * 0.3)},${beam + 84}Z" fill="#F3E6CC"/><path d="M${f1(W * 0.04)},${beam + 20} L${f1(W * 0.3)},${beam + 84}" stroke="#E0CDA8" stroke-width="3"/>
      <path d="M${f1(W * 0.52)},${beam + 16} L${f1(W * 0.98)},${beam + 20} L${f1(W * 0.76)},${beam + 72}Z" fill="#E9D5B0"/>`;
    // Nền cỏ nhân tạo
    s += `<rect x="0" y="548" width="${W}" height="${L.bottom - 544}" fill="url(#caTurf)"/><rect x="0" y="548" width="${W}" height="16" fill="#000" opacity=".08"/>`;
    for (let i = 0; i < 80; i++) s += tuft(rnd(i + 4300) * W, 572 + rnd(i + 4360) * 226, i % 2 ? '#5E9440' : '#A3D075');
    // Cửa lưới bên phải
    s += `<g><rect x="${d.x}" y="${d.top}" width="${d.w}" height="${552 - d.top}" fill="#000" opacity=".06"/><rect x="${d.x}" y="${d.top}" width="${d.w}" height="${552 - d.top}" fill="url(#caMesh)"/>
      <path d="M${d.x},${d.top} h${d.w} v${552 - d.top} h-${d.w}Z M${d.x + 14},${d.top + 14} v${524 - d.top} h${d.w - 28} v-${524 - d.top}Z" fill="${CA.wood}" fill-rule="evenodd"/>
      <rect x="${d.x + 14}" y="${(d.top + 552) / 2 - 6}" width="${d.w - 28}" height="12" fill="${CA.wood}"/><path d="M${d.x + 14},${d.top + 14} L${d.x + d.w - 14},${(d.top + 552) / 2 - 6}" stroke="${CA.wood}" stroke-width="9"/>
      <circle cx="${d.x + d.w - 24}" cy="${(d.top + 552) / 2 + 22}" r="6" fill="#C9A646"/>
      <rect x="${d.x + d.w / 2 - 34}" y="${d.top - 34}" width="68" height="24" rx="5" fill="#F3E2C0"/><text x="${d.x + d.w / 2}" y="${d.top - 17}" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="12" fill="#6B4A32">Ra vườn</text></g>`;
    // Kệ gỗ cành cây: cúp và đồ treo tường
    s += `<rect x="${sh.cx - sh.w / 2}" y="${sh.y}" width="${sh.w}" height="14" rx="5" fill="${CA.wood}"/><rect x="${sh.cx - sh.w / 2}" y="${sh.y}" width="${sh.w}" height="4" rx="2" fill="${CA.woodL}"/>
      <path d="M${sh.cx - sh.w / 2 + 24},${sh.y + 14} l14,26 M${sh.cx + sh.w / 2 - 24},${sh.y + 14} l-14,26" stroke="${CA.woodD}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="${sh.cx + sh.w / 2 - 26}" cy="${sh.y - 14}" r="14" fill="#C9A273"/><path d="M${sh.cx + sh.w / 2 - 38},${sh.y - 18} q12,10 24,0 M${sh.cx + sh.w / 2 - 36},${sh.y - 8} q10,-12 22,-2 M${sh.cx + sh.w / 2 - 26},${sh.y - 28} v28" stroke="#9C7448" stroke-width="2" fill="none"/>`;
    s += catTree(L.tree) + wallSteps(L);
    // Tủ gỗ có hốc lót đệm: hũ sao và đèn lồng nhỏ đặt trên nóc
    s += `<g id="desk"><rect x="${k.x}" y="${k.top}" width="${k.w}" height="${556 - k.top}" rx="8" fill="${CA.wood}"/><rect x="${k.x - 6}" y="${k.top - 8}" width="${k.w + 12}" height="14" rx="6" fill="${CA.woodL}"/>
      <rect x="${k.x + 14}" y="${k.top + 20}" width="${k.w / 2 - 22}" height="${520 - k.top}" rx="8" fill="#5E4230"/><ellipse cx="${k.x + k.w / 4 + 4}" cy="${534}" rx="${k.w / 4 - 12}" ry="9" fill="${CA.grey}"/>
      <rect x="${k.x + k.w / 2 + 8}" y="${k.top + 20}" width="${k.w / 2 - 22}" height="${(520 - k.top) / 2 - 4}" rx="6" fill="${CA.woodD}" opacity=".55"/><rect x="${k.x + k.w / 2 + 8}" y="${k.top + 20 + (520 - k.top) / 2 + 4}" width="${k.w / 2 - 22}" height="${(520 - k.top) / 2 - 4}" rx="6" fill="${CA.woodD}" opacity=".55"/>
      <circle cx="${k.x + k.w * 0.75}" cy="${k.top + 20 + (520 - k.top) / 4}" r="4" fill="#F2D9A6"/><circle cx="${k.x + k.w * 0.75}" cy="${k.top + 24 + (520 - k.top) * 0.75}" r="4" fill="#F2D9A6"/>
      <g transform="translate(${L.deskLamp.x},${k.top - 8})"><path d="M-12,0 h24 l-3,-6 h-18Z" fill="#6B4A32"/><path d="M0,-6 v-6" stroke="#6B4A32" stroke-width="2"/><rect class="desk-bulb" x="-12" y="-40" width="24" height="28" rx="9" fill="#D9CBB0"/><path d="M-12,-30 h24 M-12,-21 h24" stroke="#B48A5A" stroke-width="1.6"/><path d="M-8,-40 q8,-10 16,0" stroke="#6B4A32" stroke-width="2.4" fill="none"/></g>
      ${jar(L.jar.x, k.top - 8)}</g>`;
    if (lvl >= 4) {
      const fx = L.fire.x;
      s += `<g transform="translate(${fx},556)"><path d="M-30,0 l-6,10 M30,0 l6,10 M0,0 v10" stroke="#5A4636" stroke-width="5" stroke-linecap="round"/><ellipse cx="0" cy="-36" rx="42" ry="38" fill="#C4683E"/><path d="M-14,-72 L-12,-128 L12,-128 L14,-72Z" fill="#B65C35"/><rect x="-16" y="-136" width="32" height="10" rx="4" fill="#9E4E2C"/>
        <ellipse cx="0" cy="-30" rx="24" ry="18" fill="#3A2218"/><ellipse cx="-14" cy="-52" rx="12" ry="7" fill="#fff" opacity=".14"/>
        <g id="fire" transform="translate(0,-16)"><path class="flame f1" d="M-16,0 C-20,-16 -6,-20 -4,-36 C6,-24 20,-16 16,0Z" fill="#F2A03E"/><path class="flame f2" d="M-8,0 C-10,-10 -2,-14 0,-24 C6,-14 12,-10 8,0Z" fill="#FFD56B"/></g></g>`;
    }
    s += trophiesAndWall(L);
    // Trầu bà rủ từ xà trên, đồ chơi treo nhiều màu và túi bánh thưởng
    s += pothos(Math.round(W * 0.04), beam + 22, lvl >= 2 ? [150, 230, 120, 190] : [130, 190], 1) + pothos(Math.round(W * 0.52), beam + 22, lvl >= 2 ? [120, 200, 150] : [110, 160], 2);
    if (lvl >= 2) s += pothos(Math.round(W * 0.82), beam + 22, [170, 110], 3);
    const hx = Math.round(W * 0.44);
    s += `<path d="M${hx},${beam + 22} v110" stroke="#8A6A4A" stroke-width="1.6"/><circle cx="${hx}" cy="${beam + 136}" r="9" fill="#F2A03E"/><circle cx="${hx}" cy="${beam + 154}" r="8" fill="#7FB4E0"/><circle cx="${hx}" cy="${beam + 170}" r="7" fill="#E77F9A"/><path d="M${hx},${beam + 176} q-8,16 -2,30 M${hx},${beam + 176} q8,14 4,30" stroke="#F6D36B" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    if (lvl >= 2) s += `<path d="M${hx + 70},${beam + 22} v60" stroke="#8A6A4A" stroke-width="1.4"/><path d="M${hx + 60},${beam + 96} q10,-22 20,0Z" fill="#E2B84A"/><circle cx="${hx + 70}" cy="${beam + 98}" r="3" fill="#B58A2A"/>`;
    // Túi bánh thưởng treo phía trên bên phải cửa, chừa chỗ bên trái cho ảnh các đời
    [d.x + d.w - 22, d.x + d.w - 48].forEach((x, i) => (s += `<path d="M${x},${beam + 22} v${40 + i * 18}" stroke="#8A6A4A" stroke-width="1.4"/><path d="M${x - 11},${beam + 62 + i * 18} h22 l-2,30 h-18Z" fill="${i ? '#D9B98C' : '#C9A273'}"/><path d="M${x - 11},${beam + 62 + i * 18} l4,-6 h14 l4,6" fill="${i ? '#C9A273' : '#B48A5A'}"/>${paw(x, beam + 80 + i * 18, 0.45, '#8E6A42')}`));
    s += B.photos ? B.photos.svg(L) : '';
    s += portraitsAndRest(L, CA.wood);
    return s;
  }
  function catioFront(L) {
    const W = L.W, T = L.top;
    return `<g pointer-events="none"><rect x="-6" y="${T}" width="18" height="${L.bottom - T}" fill="${CA.wood}"/><rect x="${W - 12}" y="${T}" width="18" height="${L.bottom - T}" fill="${CA.wood}"/>${pothos(4, T + 40, [90, 140], 5)}</g>`;
  }

  /* ---------- Đồ trong nhà lưới ---------- */
  const CA_BEDS = {
    // Ổ tròn xám in chân mèo
    ca_bed0: () => ({
      back: `<ellipse cx="0" cy="-16" rx="128" ry="42" fill="#B9B1A8"/><ellipse cx="0" cy="-12" rx="104" ry="28" fill="#ECE5DB"/>${paw(-40, -12, 1.1, '#D6CCC0')}${paw(36, -16, 0.9, '#D6CCC0')}`,
      front: `<path d="M-130,-18 C-130,32 130,32 130,-18 C118,12 -118,12 -130,-18Z" fill="#CBC2B8"/><path d="M-118,-2 C-80,18 80,18 118,-2" stroke="#E3DBD1" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>
        ${[-84, -30, 24, 78].map((x, i) => paw(x, 8 + (i % 2) * 3, 0.55, '#F6F1EA')).join('')}`,
    }),
    // Ổ bánh vòng lông xù
    ca_bed1: () => {
      let tufts = '';
      for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18); tufts += `<circle cx="${f1(-Math.cos(a) * 126)}" cy="${f1(-6 + Math.sin(a) * 30)}" r="12" fill="#D9D3CC"/>`; }
      return {
        back: `<ellipse cx="0" cy="-20" rx="132" ry="46" fill="#CFC8C0"/><ellipse cx="0" cy="-14" rx="98" ry="26" fill="#A9A199"/><ellipse cx="0" cy="-12" rx="90" ry="22" fill="#BDB5AD"/>`,
        front: `<path d="M-136,-18 C-136,34 136,34 136,-18 C120,10 -120,10 -136,-18Z" fill="#CFC8C0"/>${tufts}<path d="M-100,6 C-50,20 50,20 100,6" stroke="#fff" stroke-width="4" fill="none" opacity=".35" stroke-linecap="round"/>`,
      };
    },
    // Hộp trốn lông xù cửa tròn: Bun nằm bên trong, nhìn qua lỗ cửa
    ca_bed2: () => ({
      back: `<rect x="-112" y="-158" width="224" height="170" rx="26" fill="#C9BEB0"/><rect x="-96" y="-142" width="192" height="150" rx="20" fill="#6A5646"/>`,
      front: `<path fill-rule="evenodd" d="M-116,12 L-116,-138 Q-116,-162 -92,-162 L92,-162 Q116,-162 116,-138 L116,12Z M-62,8 C-62,-104 62,-104 62,8Z" fill="#EDE4D8"/>
        <path d="M-116,-140 Q-116,-162 -92,-162 L92,-162 Q116,-162 116,-140 L116,-128 L-116,-128Z" fill="#F8F2EA"/>
        <path d="M-62,8 C-62,-104 62,-104 62,8" stroke="#D8CCBE" stroke-width="8" fill="none"/>${[-96, -80, 82, 98].map((x, i) => `<circle cx="${x}" cy="${-110 + (i % 2) * 60}" r="5" fill="#DCD1C4"/>`).join('')}`,
    }),
    // Võng treo trên khung gỗ (nằm cao hơn mặt đất)
    ca_bed3: () => ({
      back: `<path d="M-128,10 L-112,-170 M-96,10 L-112,-170 M128,10 L112,-170 M96,10 L112,-170" stroke="${CA.wood}" stroke-width="12" stroke-linecap="round"/><rect x="-118" y="-176" width="236" height="12" rx="6" fill="${CA.woodD}"/>
        <path d="M-108,-160 L-100,-100 M108,-160 L100,-100" stroke="#8A6A4A" stroke-width="2.2"/><path d="M-102,-100 C-60,-40 60,-40 102,-100 C60,-62 -60,-62 -102,-100Z" fill="#C9B79C"/>`,
      front: `<path d="M-104,-98 C-70,-30 70,-30 104,-98 C86,-58 50,-46 0,-44 C-50,-46 -86,-58 -104,-98Z" fill="#EBDCC1"/><path d="M-80,-66 C-40,-44 40,-44 80,-66" stroke="#D4BE98" stroke-width="3" fill="none" stroke-dasharray="6 6"/>${paw(0, -56, 0.6, '#D4BE98')}`,
    }),
  };
  function caRug(id, rx, ry) {
    if (id === 'ca_rug0') {
      let s = `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#C8A574"/>`;
      for (let i = 1; i < 6; i++) s += `<ellipse cx="0" cy="0" rx="${f1(rx * (1 - i * 0.16))}" ry="${f1(ry * (1 - i * 0.16))}" fill="none" stroke="${i % 2 ? '#DDBE8E' : '#B48E5C'}" stroke-width="${f1(ry * 0.1)}"/>`;
      return s + `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="none" stroke="#A47E4E" stroke-width="3"/>`;
    }
    if (id === 'ca_rug1') {
      const c = ['#E9DCC6', '#9DBFAE', '#F1C9B0', '#C9D6E6', '#F3E3B6'];
      let s = '';
      for (let i = 0; i < 6; i++) s += `<ellipse cx="0" cy="0" rx="${f1(rx * (1 - i * 0.15))}" ry="${f1(ry * (1 - i * 0.15))}" fill="${c[i % c.length]}"/>`;
      return s + `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 7" opacity=".7"/>`;
    }
    return null;
  }
  function caPlant(id) {
    if (id === 'ca_plant1') {
      let g = '';
      for (let i = 0; i < 16; i++) { const x = -26 + i * 3.5, h = 50 + rnd(i + 5000) * 46, b = (rnd(i + 5050) - 0.5) * 30; g += `<path d="M${f1(x)},-40 q${f1(b / 2)},-${f1(h / 2)} ${f1(b)},-${f1(h)}" stroke="${['#7DB862', '#5E9A4A', '#9CCB70'][i % 3]}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`; }
      return `${shadow(40, 7)}${g}<path d="M-34,-42 L34,-42 L28,0 C18,4 -18,4 -28,0Z" fill="#D27A52"/><rect x="-38" y="-48" width="76" height="12" rx="4" fill="#E08E66"/>`;
    }
    if (id === 'ca_plant2') {
      return `${shadow(46, 7)}<path d="M-34,0 L-10,-120 M34,0 L10,-120 M0,4 L0,-120" stroke="${CA.wood}" stroke-width="6" stroke-linecap="round"/><path d="M-26,-150 L26,-150 L20,-118 C12,-114 -12,-114 -20,-118Z" fill="#F1ECE3"/><rect x="-30" y="-156" width="60" height="10" rx="4" fill="#E2DACB"/>
        <g transform="translate(-40,-200)">${pothos(0, 46, [110, 70, 130, 90], 4)}</g><ellipse cx="0" cy="-158" rx="34" ry="12" fill="#6FAE52"/><ellipse cx="-14" cy="-164" rx="14" ry="8" fill="#86C064"/><ellipse cx="16" cy="-163" rx="13" ry="7" fill="#5E9A44"/>`;
    }
    return null;
  }
  function caLamp(id) {
    if (id !== 'ca_lamp1') return null;
    return `${shadow(30, 6)}<rect x="-24" y="-8" width="48" height="8" rx="3" fill="${CA.woodD}"/><rect x="-3" y="-120" width="6" height="114" fill="${CA.wood}"/><path d="M0,-120 q30,0 30,22" stroke="${CA.woodD}" stroke-width="4" fill="none"/>
      <g transform="translate(30,-96)"><path d="M0,0 v8" stroke="#6B4A32" stroke-width="2"/><path class="shade" d="M-16,8 h32 l4,40 h-40Z" fill="#F1E2C0"/><path d="M-14,20 h28 M-15,32 h30 M-6,8 v40 M6,8 v40" stroke="#C49A62" stroke-width="1.8"/><rect x="-20" y="46" width="40" height="6" rx="2" fill="${CA.woodD}"/></g>`;
  }
  function caWall(id) {
    if (id === 'ca_wall1') return `<path d="M-40,-50 h80" stroke="${CA.woodD}" stroke-width="6" stroke-linecap="round"/>${[-30, -12, 6, 24].map((x, i) => `<path d="M${x},-50 v${30 + i * 8}" stroke="#8A6A4A" stroke-width="1.4"/><rect x="${x - 3}" y="${-20 + i * 8}" width="6" height="${26 + (i % 2) * 8}" rx="3" fill="${['#C9D6E6', '#F3E3B6', '#9DBFAE', '#F1C9B0'][i]}"/>`).join('')}<path d="M-3,-50 v74" stroke="#8A6A4A" stroke-width="1.2"/><path d="M-12,30 l12,18 l12,-18Z" fill="#E2B84A"/>`;
    if (id === 'ca_wall2') return `<path d="M-30,-56 l30,-14 l30,14" stroke="#8A6A4A" stroke-width="1.6" fill="none"/><rect x="-56" y="-56" width="112" height="70" rx="12" fill="${CA.woodL}"/><rect x="-48" y="-48" width="96" height="54" rx="8" fill="#F6E7CF"/>${paw(0, -20, 1.6, '#C98B5A')}`;
    return null;
  }
  function caToy(id) {
    if (id === 'toy_yarn') return `${shadow(24, 5)}<circle cx="0" cy="-22" r="22" fill="#F4ECE2"/><path d="M-20,-30 q20,10 40,0 M-22,-18 q22,10 44,0 M-14,-40 q14,8 28,0 M-16,-6 q16,6 32,0" stroke="#E46F6F" stroke-width="5" fill="none"/><circle cx="-7" cy="-30" r="5" fill="#fff" opacity=".45"/>`;
    if (id === 'toy_post') return `${shadow(46, 8)}<rect x="-46" y="-14" width="92" height="16" rx="7" fill="${CA.fluffD}"/><rect x="-46" y="-16" width="92" height="9" rx="4" fill="${CA.fluff}"/>${sisal(0, -150, -14, 30)}<rect x="-30" y="-160" width="60" height="14" rx="6" fill="${CA.fluff}"/><path d="M24,-150 q8,30 2,62" stroke="#8A6A4A" stroke-width="1.6" fill="none"/><circle cx="26" cy="-84" r="9" fill="#7FB4E0"/>`;
    return null;
  }

  /* ======================= VƯỜN THỎ ======================= */
  const RU = { wood: '#B98552', woodD: '#8A5C36', woodL: '#D8A877', grass: '#86BC5C', grassD: '#6CA246' };
  function runLayout(L) {
    const W = L.W, T = L.top;
    L.win = { cx: Math.round(W * 0.5), w: Math.round(W * (L.lvl >= 3 ? 0.86 : 0.76)), top: Math.min(140, T + 96), bot: 430 };
    L.desk = { x: 30, w: 232, top: 474 };
    L.deskLamp = { x: 30 + 44, y: 474 - 34 };
    L.jar = { x: 30 + 232 - 34, y: 474 - 18 };
    L.deck = { x: Math.round(W * 0.6), w: 168, top: 470 };
    L.shelf = { cx: Math.round(W * 0.62), w: 180, y: 318 };
    L.door = { x: W - 188, w: 142, top: 372 };
    L.lamp = { x: Math.round(W * 0.82), y: 570 };
    L.toys.toy_tunnel = { x: Math.round(W * 0.34), y: 760 };
    L.toys.toy_grass = { x: Math.round(W * 0.62), y: 776 };
    L.fire = { x: Math.round(W * 0.42), y: 556 };
  }
  function runBG(L) {
    const W = L.W, T = L.top, lvl = L.lvl, d = L.door, k = L.desk, sh = L.shelf, dk = L.deck, beam = T + 46;
    // Đồi cỏ xa, rặng cây, bụi cây có hoa trắng sau lưới
    let back = `<path class="dim" data-c="#B7D98E" fill="#B7D98E" d="M-20,470 C${W * 0.15},400 ${W * 0.35},420 ${W * 0.5},450 S${W * 0.85},398 ${W + 20},440 V560 H-20Z"/>`;
    for (let i = 0; i < 7; i++) { const x = rnd(i + 6000) * W, y = 430 + rnd(i + 6010) * 20, r = 26 + rnd(i + 6020) * 18; back += `<rect class="dim" data-c="#8A6A4A" fill="#8A6A4A" x="${f1(x - 4)}" y="${f1(y)}" width="8" height="40"/><circle class="dim" data-c="#7FB062" fill="#7FB062" cx="${f1(x)}" cy="${f1(y - r * 0.4)}" r="${f1(r)}"/>`; }
    for (let i = 0, x = -20; x < W + 60; i++) { const r = 28 + rnd(i + 6100) * 24; back += `<circle class="dim" data-c="${i % 2 ? '#4E8A3E' : '#5E9A4A'}" fill="${i % 2 ? '#4E8A3E' : '#5E9A4A'}" cx="${f1(x)}" cy="${f1(510 - rnd(i + 6130) * 24)}" r="${f1(r)}"/>`; x += r * 1.35; }
    back += `<rect class="dim" data-c="#5E9A4A" fill="#5E9A4A" x="-10" y="506" width="${W + 20}" height="60"/>`;
    for (let i = 0; i < 46; i++) back += flower(rnd(i + 6200) * W, 480 + rnd(i + 6240) * 56, 3.2, '#FFFFFF');
    let s = skyBlock(L, `<rect x="0" y="${T - 60}" width="${W}" height="${612 - T}"/>`, back);
    // Lưới mắt cáo lục giác
    s += `<defs><pattern id="ruMesh" width="16" height="14" patternUnits="userSpaceOnUse"><path d="M0,3.5 L8,0 L16,3.5 M8,0 V-1 M0,3.5 V10.5 L8,14 L16,10.5 V3.5" stroke="#5A5650" stroke-width="1" fill="none" opacity=".34"/></pattern>
      <linearGradient id="ruGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6CA246"/><stop offset="1" stop-color="#92C766"/></linearGradient></defs>
      <rect x="0" y="${beam + 18}" width="${W}" height="${530 - beam - 18}" fill="url(#ruMesh)"/>`;
    [0, 0.33, 0.66, 1].map((f) => Math.round(f * W)).forEach((x) => (s += `<rect x="${x - 11}" y="${beam}" width="22" height="${556 - beam}" fill="${RU.wood}"/><rect x="${x - 11}" y="${beam}" width="6" height="${556 - beam}" fill="${RU.woodL}" opacity=".6"/><rect x="${x + 6}" y="${beam}" width="5" height="${556 - beam}" fill="${RU.woodD}" opacity=".5"/>`));
    s += `<rect x="0" y="${beam - 6}" width="${W}" height="26" fill="${RU.wood}"/><rect x="0" y="${beam - 6}" width="${W}" height="6" fill="${RU.woodL}"/>
      <rect x="0" y="530" width="${W}" height="22" fill="${RU.woodD}"/><rect x="0" y="530" width="${W}" height="5" fill="${RU.wood}"/>`;
    if (lvl >= 3) s += `<path d="M-10,${beam + 4} L${f1(W * 0.36)},${beam + 4} L${f1(W * 0.3)},${beam + 70} L-10,${beam + 70}Z" fill="${RU.woodD}"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${f1(-10 + i * W * 0.058)}" y="${beam + 4}" width="${f1(W * 0.05)}" height="66" fill="${i % 2 ? RU.wood : RU.woodL}" opacity=".9"/>`).join('')}<path d="M-10,${beam + 70} L${f1(W * 0.3)},${beam + 70}" stroke="#6B4A32" stroke-width="4"/>`;
    // Bãi cỏ
    s += `<rect x="0" y="548" width="${W}" height="${L.bottom - 544}" fill="url(#ruGrass)"/><rect x="0" y="548" width="${W}" height="14" fill="#000" opacity=".07"/>`;
    for (let i = 0; i < 26; i++) s += `<ellipse cx="${f1((i % 9) * (W / 8) + (rnd(i * 7 + 6300) - 0.5) * 120)}" cy="${f1(584 + Math.floor(i / 9) * 76 + rnd(i * 11 + 6310) * 46)}" rx="${f1(50 + rnd(i * 13 + 6320) * 60)}" ry="${f1(8 + rnd(i * 17 + 6330) * 7)}" fill="${i % 2 ? '#78B050' : '#A1D274'}" opacity=".55"/>`;
    for (let i = 0; i < 90; i++) s += tuft(rnd(i + 6400) * W, 570 + rnd(i + 6460) * 228, i % 2 ? '#5E9440' : '#A9D67A');
    for (let i = 0; i < 26; i++) s += flower(rnd(i + 6520) * W, 590 + rnd(i + 6560) * 200, 3.6, i % 5 ? '#FFFFFF' : '#F6D36B');
    if (lvl >= 2) for (let i = 0; i < 6; i++) s += rockShape(Math.round(d.x - 40 - i * 120), 640 + Math.round(Math.sin(i * 1.3) * 26), 26, 10, '#CFC6B6', 0);
    if (lvl >= 5) {
      const gx = Math.round(W * 0.2), gw = Math.round(W * 0.2);
      s += `<rect x="${gx}" y="536" width="${gw}" height="26" rx="4" fill="${RU.woodD}"/><rect x="${gx + 6}" y="532" width="${gw - 12}" height="12" rx="4" fill="#6B4A2E"/>`;
      for (let i = 0; i < 7; i++) { const x = gx + 18 + i * ((gw - 36) / 6); s += i % 2 ? `<ellipse cx="${f1(x)}" cy="528" rx="14" ry="10" fill="#A8D46A"/><ellipse cx="${f1(x)}" cy="524" rx="8" ry="6" fill="#C6E58E"/>` : `<path d="M${f1(x)},534 l-6,-24 M${f1(x)},534 l0,-28 M${f1(x)},534 l6,-24" stroke="#5E9A44" stroke-width="3" stroke-linecap="round"/><path d="M${f1(x - 4)},534 l4,10 l4,-10Z" fill="#F08A3E"/>`; }
    }
    // Cổng gỗ có thanh chéo
    s += `<g><rect x="${d.x}" y="${d.top}" width="${d.w}" height="${552 - d.top}" fill="url(#ruMesh)"/><path d="M${d.x},${d.top} h${d.w} v${552 - d.top} h-${d.w}Z M${d.x + 14},${d.top + 14} v${524 - d.top} h${d.w - 28} v-${524 - d.top}Z" fill="${RU.wood}" fill-rule="evenodd"/>
      <path d="M${d.x + 14},538 L${d.x + d.w - 14},${d.top + 14}" stroke="${RU.wood}" stroke-width="10"/><rect x="${d.x + d.w - 26}" y="${(d.top + 552) / 2 - 8}" width="20" height="10" rx="3" fill="#8F8A84"/>
      <rect x="${d.x + d.w / 2 - 38}" y="${d.top - 36}" width="76" height="26" rx="5" fill="${RU.woodL}"/><text x="${d.x + d.w / 2}" y="${d.top - 18}" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="12" fill="#5A3E28">Ra đồng cỏ</text></g>`;
    // Kệ ván treo trên khung: cúp và đồ trang trí
    s += `<rect x="${sh.cx - sh.w / 2}" y="${sh.y}" width="${sh.w}" height="14" rx="4" fill="${RU.wood}"/><rect x="${sh.cx - sh.w / 2}" y="${sh.y}" width="${sh.w}" height="4" fill="${RU.woodL}"/><path d="M${sh.cx - sh.w / 2 + 18},${sh.y} V${beam + 20} M${sh.cx + sh.w / 2 - 18},${sh.y} V${beam + 20}" stroke="#8A6A4A" stroke-width="1.8"/>`;
    // Bục gỗ có bậc thang (thỏ nhảy lên ngồi ngắm vườn)
    s += `<g><ellipse cx="${dk.x}" cy="560" rx="${dk.w / 2 + 70}" ry="10" fill="#000" opacity=".12"/>
      <rect x="${dk.x - dk.w / 2 + 10}" y="${dk.top + 10}" width="14" height="${556 - dk.top - 10}" fill="${RU.woodD}"/><rect x="${dk.x + dk.w / 2 - 24}" y="${dk.top + 10}" width="14" height="${556 - dk.top - 10}" fill="${RU.woodD}"/>
      <rect x="${dk.x - dk.w / 2}" y="${dk.top}" width="${dk.w}" height="18" rx="4" fill="${RU.wood}"/><rect x="${dk.x - dk.w / 2}" y="${dk.top}" width="${dk.w}" height="5" rx="2" fill="${RU.woodL}"/>
      <path d="M${dk.x - dk.w / 2 + 4},${dk.top + 6} L${dk.x - dk.w / 2 - 120},550 L${dk.x - dk.w / 2 - 104},556 L${dk.x - dk.w / 2 + 4},${dk.top + 22}Z" fill="${RU.wood}"/><path d="M${dk.x - dk.w / 2 + 4},${dk.top + 6} L${dk.x - dk.w / 2 - 120},550" stroke="${RU.woodL}" stroke-width="4"/>
      ${[0.18, 0.36, 0.54, 0.72, 0.9].map((f) => `<path d="M${f1(dk.x - dk.w / 2 + 4 - f * 124)},${f1(dk.top + 6 + f * (544 - dk.top))} l12,4" stroke="${RU.woodD}" stroke-width="5" stroke-linecap="round"/>`).join('')}</g>`;
    // Ghế gỗ dài: hũ sao và đèn lồng nhỏ đặt trên mặt ghế
    s += `<g id="desk"><rect x="${k.x + 16}" y="${k.top}" width="12" height="${556 - k.top}" fill="${RU.woodD}"/><rect x="${k.x + k.w - 28}" y="${k.top}" width="12" height="${556 - k.top}" fill="${RU.woodD}"/>
      <rect x="${k.x + 8}" y="${k.top - 86}" width="10" height="90" fill="${RU.woodD}"/><rect x="${k.x + k.w - 18}" y="${k.top - 86}" width="10" height="90" fill="${RU.woodD}"/>
      <rect x="${k.x}" y="${k.top - 80}" width="${k.w}" height="14" rx="4" fill="${RU.wood}"/><rect x="${k.x}" y="${k.top - 54}" width="${k.w}" height="14" rx="4" fill="${RU.wood}"/>
      <rect x="${k.x - 8}" y="${k.top}" width="${k.w + 16}" height="16" rx="5" fill="${RU.wood}"/><rect x="${k.x - 8}" y="${k.top}" width="${k.w + 16}" height="5" rx="2" fill="${RU.woodL}"/><path d="M${k.x + 24},${k.top + 34} H${k.x + k.w - 24}" stroke="${RU.woodD}" stroke-width="7"/>
      <g transform="translate(${L.deskLamp.x},${k.top})"><path d="M-12,0 h24 l-3,-6 h-18Z" fill="#5A4636"/><rect class="desk-bulb" x="-11" y="-36" width="22" height="30" rx="5" fill="#D9CBB0"/><path d="M-11,-36 h22 M-11,-6 h22" stroke="#5A4636" stroke-width="3"/><path d="M-6,-36 q6,-10 12,0" stroke="#5A4636" stroke-width="2.4" fill="none"/></g>
      ${jar(L.jar.x, k.top)}</g>`;
    if (lvl >= 4) {
      const fx = L.fire.x;
      s += `<g transform="translate(${fx},556)"><rect x="-26" y="-12" width="52" height="12" rx="3" fill="#A39B93"/><rect x="-10" y="-60" width="20" height="50" fill="#B5ADA4"/><rect x="-34" y="-104" width="68" height="46" rx="6" fill="#C4BCB2"/><rect x="-22" y="-98" width="44" height="32" rx="4" fill="#3A2C24"/>
        <path d="M-44,-104 L0,-136 L44,-104Z" fill="#A39B93"/><circle cx="0" cy="-138" r="6" fill="#A39B93"/>
        <g id="fire" transform="translate(0,-68)"><path class="flame f1" d="M-12,0 C-15,-12 -4,-15 -3,-26 C5,-17 15,-12 12,0Z" fill="#F2A03E"/><path class="flame f2" d="M-6,0 C-7,-7 -1,-10 0,-17 C4,-10 8,-7 6,0Z" fill="#FFD56B"/></g></g>`;
    }
    s += trophiesAndWall(L);
    s += B.photos ? B.photos.svg(L) : '';
    s += portraitsAndRest(L, RU.wood);
    return s;
  }
  function runFront(L) {
    const W = L.W, T = L.top;
    let g = '';
    for (let i = 0; i < 18; i++) g += tuft(rnd(i + 6700) * W, L.bottom - 6 - rnd(i + 6720) * 20, '#5E9440');
    return `<g pointer-events="none"><rect x="-8" y="${T}" width="20" height="${L.bottom - T}" fill="${RU.wood}"/><rect x="${W - 12}" y="${T}" width="20" height="${L.bottom - T}" fill="${RU.wood}"/>${g}</g>`;
  }
  const RU_BEDS = {
    // Gò đất có cửa vòm bằng gỗ: Bun nằm bên trong, nhìn qua cửa
    ru_bed0: () => ({
      back: `<path d="M-132,8 C-132,-150 132,-150 132,8Z" fill="#6E5236"/><path d="M-60,8 C-60,-92 60,-92 60,8Z" fill="#2E2016"/>`,
      front: `<path fill-rule="evenodd" d="M-138,10 C-138,-160 138,-160 138,10Z M-58,8 C-58,-90 58,-90 58,8Z" fill="#9C7650"/>
        <path d="M-138,10 C-138,-160 138,-160 138,10 C120,-118 -120,-118 -138,10Z" fill="#7FB05A"/>${[-110, -70, -24, 24, 70, 110].map((x, i) => tuft(x, -96 - Math.abs(x) * -0.4 - (i % 2) * 6 + (Math.abs(x) > 90 ? 44 : 0), '#5E9440')).join('')}
        <path d="M-62,8 C-62,-96 62,-96 62,8" stroke="${RU.wood}" stroke-width="10" fill="none"/>${[-48, -16, 16, 48].map((x) => `<path d="M${x * 1.2},${-Math.sqrt(Math.max(0, 1 - (x / 62) ** 2)) * 94 + 4} l${x * 0.08},-8" stroke="${RU.woodD}" stroke-width="2"/>`).join('')}
        ${flower(-100, -10, 6, '#fff')}${flower(96, -16, 6, '#fff')}${flower(110, 0, 5, '#F6D36B')}`,
    }),
    // Ổ cỏ khô
    ru_bed1: () => {
      let straw = '';
      for (let i = 0; i < 40; i++) { const a = Math.PI * (i / 39), x = -Math.cos(a) * 124, y = -4 + Math.sin(a) * 26; straw += `<path d="M${f1(x)},${f1(y)} l${f1((rnd(i + 6800) - 0.5) * 30)},${f1(-10 - rnd(i + 6820) * 16)}" stroke="${['#E2C27A', '#CFA95E', '#F0D898'][i % 3]}" stroke-width="3" stroke-linecap="round"/>`; }
      return {
        back: `<ellipse cx="0" cy="-16" rx="132" ry="44" fill="#C9A45E"/><ellipse cx="0" cy="-12" rx="100" ry="26" fill="#B48E4C"/>`,
        front: `<path d="M-136,-16 C-136,32 136,32 136,-16 C118,8 -118,8 -136,-16Z" fill="#DDBA70"/>${straw}`,
      };
    },
    // Nhà gỗ mái cỏ khô, cửa vòm
    ru_bed2: () => ({
      back: `<rect x="-118" y="-150" width="236" height="160" fill="#8A5C36"/><path d="M-70,8 C-70,-100 70,-100 70,8Z" fill="#2E2016"/>`,
      front: `<path fill-rule="evenodd" d="M-122,12 V-140 H122 V12Z M-66,8 C-66,-98 66,-98 66,8Z" fill="${RU.wood}"/>${[-100, -60, -20, 20, 60, 100].map((x) => `<path d="M${x},-140 V12" stroke="${RU.woodD}" stroke-width="2" opacity=".5"/>`).join('')}
        <path d="M-150,-130 L0,-214 L150,-130 L132,-118 L0,-192 L-132,-118Z" fill="#D9B66A"/><path d="M-140,-126 L0,-206 L140,-126" stroke="#B8954E" stroke-width="3" fill="none"/>${[-100, -50, 0, 50, 100].map((x) => `<path d="M${x},${-176 + Math.abs(x) * 0.52} l${x > 0 ? 8 : -8},14" stroke="#B8954E" stroke-width="2"/>`).join('')}
        <path d="M-66,8 C-66,-98 66,-98 66,8" stroke="${RU.woodD}" stroke-width="8" fill="none"/><rect x="-40" y="-176" width="80" height="22" rx="4" fill="${RU.woodL}"/><path d="M-14,-165 a6,6 0 1,1 12,0 M2,-165 a6,6 0 1,1 12,0" stroke="#E46F6F" stroke-width="3" fill="none"/>`,
    }),
  };
  function ruRug(id, rx, ry) {
    if (id === 'ru_rug0') {
      let s = `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#5E9A44" opacity=".85"/>`;
      for (let i = 0; i < 26; i++) { const x = (rnd(i + 6900) - 0.5) * rx * 1.6, y = (rnd(i + 6930) - 0.5) * ry * 1.4; s += [0, 120, 240].map((a) => `<circle cx="${f1(x + Math.cos((a * Math.PI) / 180) * 5)}" cy="${f1(y + Math.sin((a * Math.PI) / 180) * 3)}" r="5" fill="${i % 3 ? '#7DB862' : '#8CC46E'}"/>`).join(''); }
      for (let i = 0; i < 8; i++) s += flower((rnd(i + 6960) - 0.5) * rx * 1.5, (rnd(i + 6980) - 0.5) * ry * 1.2, 3.4, '#fff');
      return s;
    }
    if (id === 'ru_rug1') {
      let s = `<rect x="${-rx}" y="${-ry}" width="${rx * 2}" height="${ry * 2}" rx="${ry * 0.7}" fill="#E2C27A"/>`;
      for (let y = -ry + 8; y < ry - 4; y += 9) s += `<path d="M${-rx + 14},${y} H${rx - 14}" stroke="${(y / 9) % 2 ? '#CFA95E' : '#F0D898'}" stroke-width="5" stroke-dasharray="14 6"/>`;
      return s + `<rect x="${-rx}" y="${-ry}" width="${rx * 2}" height="${ry * 2}" rx="${ry * 0.7}" fill="none" stroke="#B48E4C" stroke-width="4"/>`;
    }
    return null;
  }
  function ruPlant(id) {
    if (id === 'ru_plant1') {
      let s = shadow(56, 8);
      [[-30, -40, 34], [26, -44, 38], [0, -70, 40], [-8, -30, 30], [36, -24, 26]].forEach(([x, y, r], i) => (s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${['#4E8A3E', '#5E9A4A', '#6FAA55'][i % 3]}"/>`));
      for (let i = 0; i < 14; i++) s += flower(-50 + rnd(i + 7000) * 100, -100 + rnd(i + 7020) * 84, 5, '#fff');
      return s;
    }
    if (id === 'ru_plant2') {
      let s = `${shadow(54, 7)}<rect x="-52" y="-34" width="104" height="34" rx="4" fill="${RU.wood}"/><rect x="-52" y="-34" width="104" height="6" fill="${RU.woodL}"/><path d="M-52,-17 H52" stroke="${RU.woodD}" stroke-width="2"/><rect x="-46" y="-40" width="92" height="10" rx="4" fill="#6B4A2E"/>`;
      [-30, -10, 10, 30].forEach((x) => (s += `<path d="M${x},-40 l-8,-30 M${x},-40 l0,-36 M${x},-40 l8,-30" stroke="#5E9A44" stroke-width="3.4" stroke-linecap="round"/><path d="M${x - 5},-40 l5,10 l5,-10Z" fill="#F08A3E"/>`));
      return s;
    }
    return null;
  }
  function ruLamp(id) {
    if (id !== 'ru_lamp1') return null;
    return `${shadow(30, 6)}<rect x="-8" y="-150" width="16" height="150" fill="${RU.woodD}"/><rect x="-8" y="-150" width="5" height="150" fill="${RU.wood}"/><path d="M0,-146 h40" stroke="${RU.woodD}" stroke-width="6"/>
      <g transform="translate(36,-144)"><path d="M0,0 v8" stroke="#5A4636" stroke-width="2"/><path d="M-12,8 h24 l-2,6 h-20Z" fill="#5A4636"/><rect class="shade" x="-11" y="14" width="22" height="30" rx="4" fill="#F1E2C0"/><path d="M-11,14 v30 M11,14 v30" stroke="#5A4636" stroke-width="3"/><path d="M-12,44 h24 l-3,5 h-18Z" fill="#5A4636"/></g>`;
  }
  function ruWall(id) {
    if (id === 'ru_wall1') return `<path d="M-40,-60 l40,-12 l40,12" stroke="#8A6A4A" stroke-width="1.6" fill="none"/><path d="M-70,-60 h126 l14,26 l-14,26 h-126Z" fill="${RU.woodL}"/><path d="M-70,-60 h126 l14,26 l-14,26 h-126Z" fill="none" stroke="${RU.woodD}" stroke-width="3"/><text x="-4" y="-28" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="17" fill="#5A3E28">Vườn thỏ</text>`;
    if (id === 'ru_wall2') { let s = '<circle cx="0" cy="-30" r="40" fill="none" stroke="#6FAA55" stroke-width="9"/>'; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; s += flower(Math.cos(a) * 40, -30 + Math.sin(a) * 40, 7, i % 3 ? '#fff' : '#F6D36B'); } return s + '<path d="M-10,8 l10,10 l10,-10" stroke="#E46F6F" stroke-width="4" fill="none"/>'; }
    return null;
  }
  function ruToy(id) {
    if (id === 'toy_tunnel') return `${shadow(108, 10)}<path d="M-100,-74 H100 V0 H-100Z" fill="#9C6A42"/>${[-70, -30, 10, 50].map((x) => `<path d="M${x},-70 q10,34 0,66" stroke="#7E5232" stroke-width="3" fill="none"/>`).join('')}<path d="M-100,-74 H100" stroke="#B8875A" stroke-width="6"/>
      <ellipse cx="100" cy="-37" rx="24" ry="38" fill="#C9965E"/><ellipse cx="100" cy="-37" rx="16" ry="28" fill="#2E2016"/><ellipse cx="100" cy="-37" rx="20" ry="33" fill="none" stroke="#E0B47C" stroke-width="2"/><ellipse cx="-100" cy="-37" rx="22" ry="37" fill="#7E5232"/>${moss(-40, -74, 40, 7)}`;
    if (id === 'toy_grass') { const ball = (x, r) => `<circle cx="${x}" cy="${-r}" r="${r}" fill="#D9BF7A"/>${[0, 45, 90, 135].map((a) => `<ellipse cx="${x}" cy="${-r}" rx="${r}" ry="${f1(r * 0.35)}" fill="none" stroke="#B8954E" stroke-width="2" transform="rotate(${a} ${x} ${-r})"/>`).join('')}`; return `${shadow(40, 6)}${ball(-16, 20)}${ball(18, 15)}`; }
    return null;
  }
  // Thỏ: máng cỏ khô và rau; đĩa nước sứ
  function ruBowl(kind, level) {
    if (kind === 'water') return `${shadow(34, 5)}<path d="M-34,-16 L34,-16 L28,0 C18,4 -18,4 -28,0Z" fill="#E7E1D6"/><ellipse cx="0" cy="-16" rx="34" ry="8" fill="#F4F0E8"/>${level > 0 ? `<ellipse cx="0" cy="-16" rx="${level > 1 ? 28 : 20}" ry="${level > 1 ? 6 : 4}" fill="#A9D4E4"/>` : ''}`;
    let hay = '';
    const n = level > 1 ? 14 : level > 0 ? 7 : 0;
    for (let i = 0; i < n; i++) hay += `<path d="M${f1(-30 + rnd(i + 7100) * 60)},-30 l${f1((rnd(i + 7120) - 0.5) * 20)},-${f1(12 + rnd(i + 7140) * 14)}" stroke="${['#E2C27A', '#CFA95E', '#A8C870'][i % 3]}" stroke-width="3" stroke-linecap="round"/>`;
    const veg = level > 1 ? `<path d="M14,-34 l20,-6 l-4,8Z" fill="#F08A3E"/><path d="M34,-40 l6,-6 M34,-40 l8,-2" stroke="#5E9A44" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="-20" cy="-34" rx="10" ry="6" fill="#A8D46A"/>` : '';
    return `${shadow(40, 6)}${hay}${veg}<path d="M-40,-30 H40 L34,0 H-34Z" fill="${RU.wood}"/><path d="M-40,-30 H40" stroke="${RU.woodL}" stroke-width="4"/><path d="M-36,-15 H36" stroke="${RU.woodD}" stroke-width="2"/>`;
  }

  /* ======================= CHUỒNG GỖ CỦA NHÍM ======================= */
  const HG = { frame: '#CFA06A', frameD: '#A87A48', plank: '#7A5236', plankD: '#664430', plankL: '#8E6444', soil: '#5C3B26' };
  function hogLayout(L) {
    const W = L.W, ww = L.lvl >= 3 ? 280 : 210;
    L.win = { cx: Math.round(W * 0.44), w: ww, top: 186, bot: 380 };
    L.desk = { x: 24, w: 236, top: 478 };
    L.deskLamp = { x: 24 + 60, y: 478 - 30 };
    L.jar = { x: 24 + 236 - 42, y: 478 - 18 };
    L.shelf = { cx: Math.round(W * 0.72), w: 190, y: 330 };
    L.door = { x: W - 190, w: 140, top: 404 };
    L.toys.toy_wheel = { x: Math.round(W * 0.6), y: 704 };
    L.toys.toy_dig = { x: Math.round(W * 0.3), y: 770 };
    L.fire = { x: L.shelf.cx, y: 520 };
  }
  function hogBG(L) {
    const W = L.W, T = L.top, lvl = L.lvl, w = L.win, d = L.door, k = L.desk, sh = L.shelf, top = T + 34;
    let chips = '';
    for (let i = 0; i < 26; i++) { const cw = 8 + rnd(i * 7 + 7300) * 11, ch = 3 + rnd(i * 5 + 7310) * 4, x = (i % 6) * 20 + rnd(i * 11 + 7320) * 12, y = Math.floor(i / 6) * 18 + rnd(i * 13 + 7330) * 10; chips += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(cw)}" height="${f1(ch)}" rx="${f1(ch / 2)}" fill="${['#7A5034', '#4E3020', '#86593A', '#6A4430', '#93653F'][(i * 3) % 5]}" transform="rotate(${(rnd(i * 17 + 7340) * 180).toFixed(0)} ${f1(x + cw / 2)} ${f1(y + ch / 2)})"/>`; }
    let s = `<defs><pattern id="hgSoil" width="120" height="80" patternUnits="userSpaceOnUse"><rect width="120" height="80" fill="${HG.soil}"/>${chips}</pattern>
      <linearGradient id="hgShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E0F06" stop-opacity=".4"/><stop offset=".3" stop-color="#1E0F06" stop-opacity="0"/></linearGradient>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1"><stop id="skyTop" offset="0" stop-color="#8EC3EA"/><stop id="skyBot" offset="1" stop-color="#DDF0F7"/></linearGradient>
      <clipPath id="hgWin"><path d="M${w.x1},${w.bot} V${w.top + w.w / 2} A${w.w / 2},${w.w / 2} 0 0 1 ${w.x2},${w.top + w.w / 2} V${w.bot}Z"/></clipPath></defs>`;
    // Vách sau ghép ván gỗ nâu ấm
    s += `<rect x="0" y="${T - 40}" width="${W}" height="${600 - T}" fill="${HG.plank}"/>`;
    for (let x = 0, i = 0; x < W; x += 64, i++) s += `<rect x="${x}" y="${T - 40}" width="64" height="${600 - T}" fill="${[HG.plank, HG.plankD, HG.plankL][i % 3]}" opacity=".55"/><path d="M${x},${T - 40} V560" stroke="#4A2E1E" stroke-width="2" opacity=".5"/><path d="M${x + 20 + (i % 3) * 8},${T + 40 + (i % 4) * 60} q6,40 0,80" stroke="#5A3A26" stroke-width="1.6" fill="none" opacity=".5"/>`;
    // Ô cửa sổ vòm nhìn ra trời
    let stars = '';
    for (let i = 0; i < 12; i++) stars += `<circle class="star" cx="${f1(w.x1 + rnd(i + 7400) * w.w)}" cy="${f1(w.top + rnd(i + 7420) * (w.bot - w.top) * 0.6)}" r="${f1(0.8 + rnd(i + 7440) * 1.2)}" fill="#fff" style="animation-delay:${f1(rnd(i + 7460) * 4)}s"/>`;
    let rain = '';
    for (let i = 0; i < 18; i++) rain += `<path class="drop" d="M${f1(w.x1 + rnd(i + 7480) * w.w)},${w.top - 20} l-7,26" style="animation-delay:${(-rnd(i + 7500) * 1.2).toFixed(2)}s"/>`;
    s += `<path d="M${w.x1 - 16},${w.bot + 16} V${w.top + w.w / 2} A${w.w / 2 + 16},${w.w / 2 + 16} 0 0 1 ${w.x2 + 16},${w.top + w.w / 2} V${w.bot + 16}Z" fill="${HG.frame}"/>
      <g clip-path="url(#hgWin)"><rect x="${w.x1}" y="${w.top - 40}" width="${w.w}" height="${w.bot - w.top + 60}" fill="url(#skyGrad)"/><g id="stars">${stars}</g><circle id="sun" r="20" fill="#FFEFB0"/>
        <g id="moon"><circle r="13" fill="#F6F1DC"/><circle cx="-3" cy="-2" r="2.4" fill="#E4DEC4"/></g>
        <g id="clouds"><g class="cloud c1"><ellipse cx="${w.x1 + 50}" cy="${w.top + 70}" rx="30" ry="10" class="dim" data-c="#FFFFFF" fill="#fff"/><ellipse cx="${w.x1 + 70}" cy="${w.top + 62}" rx="20" ry="9" class="dim" data-c="#FFFFFF" fill="#fff"/></g></g>
        <path class="dim" data-c="#8FBF74" fill="#8FBF74" d="M${w.x1},${w.bot - 40} q${w.w * 0.3},-30 ${w.w * 0.55},-6 t${w.w * 0.45},-10 V${w.bot} H${w.x1}Z"/>
        <rect id="overcast" x="${w.x1}" y="${w.top - 40}" width="${w.w}" height="${w.bot - w.top + 60}" fill="#93A0AE" opacity="0"/><g id="rain" style="display:none">${rain}</g></g>
      <path d="M${w.cx},${w.top} V${w.bot} M${w.x1},${w.top + w.w / 2 + 20} H${w.x2}" stroke="${HG.frame}" stroke-width="10"/><rect x="${w.x1 - 24}" y="${w.bot + 10}" width="${w.w + 48}" height="14" rx="5" fill="${HG.frameD}"/>`;
    if (lvl >= 2) s += `<g transform="translate(${w.x1 - 6},${w.bot + 10})"><path d="M-12,0 L12,0 L9,-20 H-9Z" fill="#D27A52"/>${leaf(0, -20, -30, 0.8, '#6FAE52')}${leaf(0, -20, 20, 0.9, '#86C064')}${leaf(0, -20, 70, 0.7, '#5E9A44')}</g>`;
    // Kệ gỗ trên vách: cúp và đồ treo
    s += `<rect x="${sh.cx - sh.w / 2}" y="${sh.y}" width="${sh.w}" height="14" rx="4" fill="${HG.frame}"/><rect x="${sh.cx - sh.w / 2}" y="${sh.y}" width="${sh.w}" height="4" fill="#E4BC88"/><path d="M${sh.cx - sh.w / 2 + 22},${sh.y + 14} l14,24 M${sh.cx + sh.w / 2 - 22},${sh.y + 14} l-14,24" stroke="${HG.frameD}" stroke-width="7" stroke-linecap="round"/>`;
    // Lối ra: ống gỗ rỗng xuyên qua vách
    s += `<ellipse cx="${d.x + d.w / 2}" cy="${d.top + 76}" rx="${d.w / 2 + 14}" ry="86" fill="#9C6A42"/><ellipse cx="${d.x + d.w / 2}" cy="${d.top + 76}" rx="${d.w / 2 + 4}" ry="78" fill="none" stroke="#C9965E" stroke-width="6"/><ellipse cx="${d.x + d.w / 2}" cy="${d.top + 80}" rx="${d.w / 2 - 8}" ry="66" fill="#24140C"/>
      ${moss(d.x + d.w / 2 - 30, d.top - 4, 50, 31)}`;
    // Khúc gỗ nằm ngang bên trái: hũ sao và đèn nấm nhỏ trên lưng khúc gỗ
    s += `<g id="desk"><rect x="${k.x}" y="${k.top}" width="${k.w}" height="${556 - k.top}" rx="${(556 - k.top) / 2}" fill="#8E5A36"/>${[0.2, 0.4, 0.6, 0.8].map((f) => `<path d="M${k.x + k.w * f},${k.top + 8} q8,${(556 - k.top) / 2 - 8} 0,${556 - k.top - 16}" stroke="#6E4428" stroke-width="3" fill="none"/>`).join('')}
      <path d="M${k.x + 20},${k.top + 6} H${k.x + k.w - 30}" stroke="#A8724A" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="${k.x + k.w - 10}" cy="${(k.top + 556) / 2}" rx="24" ry="${(556 - k.top) / 2}" fill="#D9A877"/><ellipse cx="${k.x + k.w - 10}" cy="${(k.top + 556) / 2}" rx="15" ry="${(556 - k.top) / 2 - 10}" fill="none" stroke="#B88456" stroke-width="2"/><ellipse cx="${k.x + k.w - 10}" cy="${(k.top + 556) / 2}" rx="7" ry="${(556 - k.top) / 4}" fill="none" stroke="#B88456" stroke-width="2"/>
      ${moss(k.x + 70, k.top + 4, 50, 41)}
      <g transform="translate(${L.deskLamp.x},${k.top + 4})"><path d="M-4,0 C-5,-12 -3,-20 0,-26 C3,-20 5,-12 4,0Z" fill="#EFE6D8"/><path class="desk-bulb" d="M-17,-22 C-17,-42 17,-42 17,-22 C8,-18 -8,-18 -17,-22Z" fill="#D9CBB0"/><circle cx="-6" cy="-32" r="3" fill="#fff" opacity=".6"/><circle cx="7" cy="-28" r="2.4" fill="#fff" opacity=".6"/></g>
      ${jar(L.jar.x, k.top + 4)}</g>`;
    if (lvl >= 4) s += `<rect x="${L.fire.x - 80}" y="510" width="160" height="16" rx="6" fill="#7A5A48"/><g id="fire" transform="translate(${L.fire.x},512)"><ellipse class="flame f1" cx="0" cy="-6" rx="64" ry="12" fill="#E0703A" opacity=".7"/><ellipse class="flame f2" cx="0" cy="-8" rx="36" ry="6" fill="#FFB35A" opacity=".8"/></g>`;
    s += trophiesAndWall(L);
    // Túi bánh thưởng treo trên thanh đèn
    [Math.round(W * 0.16), Math.round(W * 0.6)].forEach((x, i) => (s += `<path d="M${x},${top + 30} v${44 + i * 16}" stroke="#8A6A4A" stroke-width="1.4"/><path d="M${x - 13},${top + 74 + i * 16} h26 l-3,36 h-20Z" fill="${i ? '#D9B98C' : '#C9A273'}"/><path d="M${x - 13},${top + 74 + i * 16} l4,-7 h18 l4,7" fill="#B48A5A"/><circle cx="${x}" cy="${top + 94 + i * 16}" r="5" fill="#F3E2C0"/>`));
    // Thanh đèn gỗ trên nóc chuồng
    s += `<rect x="0" y="${T - 40}" width="${W}" height="${top - T + 40}" fill="${HG.frameD}"/><rect x="0" y="${top}" width="${W}" height="26" fill="${HG.frame}"/><rect x="0" y="${top}" width="${W}" height="5" fill="#E4BC88"/>
      <rect class="led" x="${Math.round(W * 0.08)}" y="${top + 22}" width="${Math.round(W * 0.84)}" height="8" rx="4" fill="#FFF3D6"/>`;
    // Nền đất xốp, lá rụng, cành khô, cỏ và hoa nhỏ dọc vách sau
    s += `<rect x="0" y="540" width="${W}" height="${L.bottom - 536}" fill="url(#hgSoil)"/><rect x="0" y="540" width="${W}" height="260" fill="url(#hgShade)"/>`;
    for (let i = 0; i < 12; i++) { const x = rnd(i + 7600) * W; s += `<g transform="translate(${f1(x)},552)">${leaf(0, 0, -40, 1, '#6FAE52')}${leaf(0, 0, 0, 1.2, '#86C064')}${leaf(0, 0, 40, 1, '#5E9A44')}${i % 2 ? flower(0, -34, 5, '#fff') : flower(-6, -30, 5, '#F6D36B')}</g>`; }
    const fall = ['#D9A55A', '#C98E4A', '#E8B864', '#A8743E', '#8CC46E'];
    for (let i = 0; i < (lvl >= 2 ? 70 : 40); i++) s += leaf(f1(rnd(i + 7700) * W), f1(566 + rnd(i + 7780) * 230), (rnd(i + 7860) * 360).toFixed(0), 0.75, fall[i % 5]);
    s += `<path d="M${f1(W * 0.42)},600 l70,-14 M${f1(W * 0.42 + 40)},592 l14,-14 M${f1(W * 0.42 + 54)},589 l18,6" stroke="#7A5232" stroke-width="5" stroke-linecap="round"/>`;
    if (lvl >= 2) for (let i = 0; i < 6; i++) s += `<ellipse cx="${Math.round(d.x - 30 - i * 110)}" cy="${640 + Math.round(Math.sin(i) * 26)}" rx="30" ry="11" fill="#9C9286"/><ellipse cx="${Math.round(d.x - 34 - i * 110)}" cy="${636 + Math.round(Math.sin(i) * 26)}" rx="24" ry="7" fill="#B8AEA2"/>`;
    if (lvl >= 5) { const fx = Math.round(W * 0.28); s += `<path d="M${fx - 110},556 Q${fx},520 ${fx + 110},556Z" fill="#4A3020"/>`; for (let i = 0; i < 9; i++) { const x = fx - 90 + i * 22; s += `<path d="M${x},552 v-${18 + (i % 3) * 8}" stroke="#5E9A44" stroke-width="2.4"/>${flower(x, 548 - 18 - (i % 3) * 8, 6, ['#F3B6C2', '#fff', '#F6D36B', '#C9A6FF'][i % 4])}`; } }
    s += B.photos ? B.photos.svg(L) : '';
    s += portraitsAndRest(L, HG.frameD);
    // Cột khung hai bên
    s += `<rect x="0" y="${T - 40}" width="16" height="${L.bottom - T + 40}" fill="${HG.frame}"/><rect x="${W - 16}" y="${T - 40}" width="16" height="${L.bottom - T + 40}" fill="${HG.frame}"/>`;
    return s;
  }
  function hogFront(L) {
    const W = L.W, T = L.top;
    return `<g pointer-events="none"><path d="M${W * 0.07},${T + 60} L${W * 0.12},${T + 60} L${W * 0.05},${L.bottom} L${W * 0.0},${L.bottom}Z" fill="#fff" opacity=".05"/><rect x="${f1(W * 0.5)}" y="${T + 60}" width="2" height="${L.bottom - T}" fill="#fff" opacity=".05"/>
      <rect x="-4" y="${T}" width="20" height="${L.bottom - T}" fill="${HG.frame}"/><rect x="${W - 16}" y="${T}" width="20" height="${L.bottom - T}" fill="${HG.frame}"/></g>`;
  }
  // Trong chuồng: bật đèn nóc ban ngày khi đã xong buổi sáng (như đèn sưởi của trăn nhưng dịu hơn)
  function hogLight(L, st) {
    const scene = document.getElementById('scene');
    scene.classList.toggle('heat-on', !st.closed && st.h >= 7 && st.h < 20);
    return { extra: [], handledBeam: false };
  }
  const HG_BEDS = {
    // Khúc gỗ khoét cửa vòm
    hg_bed0: () => ({
      back: `<path d="M-126,8 C-126,-120 126,-120 126,8Z" fill="#4A2E1E"/>`,
      front: `<path fill-rule="evenodd" d="M-132,10 C-132,-128 132,-128 132,10Z M-60,8 C-60,-80 60,-80 60,8Z" fill="#8E5A36"/>
        ${[-104, -82, 82, 104].map((x) => `<path d="M${x},6 q${x > 0 ? -6 : 6},-50 ${x > 0 ? -22 : 22},-90" stroke="#6E4428" stroke-width="3" fill="none"/>`).join('')}
        <path d="M-60,8 C-60,-80 60,-80 60,8" stroke="#D9A877" stroke-width="7" fill="none"/><path d="M-132,10 C-132,-128 132,-128 132,10" stroke="#6E4428" stroke-width="4" fill="none"/>${moss(-50, -112, 50, 51)}${moss(40, -114, 40, 57)}`,
    }),
    // Túi ngủ vải nỉ dáng vòm
    hg_bed1: () => ({
      back: `<path d="M-120,8 C-124,-130 124,-130 120,8Z" fill="#7E9C86"/><path d="M-62,8 C-62,-76 62,-76 62,8Z" fill="#4E6656"/>`,
      front: `<path fill-rule="evenodd" d="M-126,10 C-130,-138 130,-138 126,10Z M-60,8 C-60,-74 60,-74 60,8Z" fill="#9DBFA6"/><path d="M-60,8 C-60,-74 60,-74 60,8" stroke="#F4ECE2" stroke-width="9" fill="none"/>
        <path d="M-100,-60 C-60,-90 60,-90 100,-60" stroke="#B7D3BE" stroke-width="4" fill="none" stroke-dasharray="2 9" stroke-linecap="round"/>${[-90, 92].map((x) => paw(x, -40, 0.7, '#F4ECE2')).join('')}`,
    }),
    // Nhà gỗ mái nhọn, cửa tròn
    hg_bed2: () => ({
      back: `<rect x="-110" y="-130" width="220" height="140" fill="#6E4428"/><circle cx="0" cy="-50" r="52" fill="#2A1A12"/>`,
      front: `<path fill-rule="evenodd" d="M-112,12 V-126 H112 V12Z M-50,-50 A50,50 0 1,0 50,-50 A50,50 0 1,0 -50,-50Z" fill="${HG.frame}"/>${[-80, -40, 40, 80].map((x) => `<path d="M${x},-126 V12" stroke="${HG.frameD}" stroke-width="2" opacity=".6"/>`).join('')}
        <circle cx="0" cy="-50" r="52" fill="none" stroke="${HG.frameD}" stroke-width="6"/><path d="M-136,-118 L0,-200 L136,-118 L120,-108 L0,-180 L-120,-108Z" fill="#A85F3A"/><path d="M-124,-114 L0,-190 L124,-114" stroke="#C97A4E" stroke-width="3" fill="none"/>`,
    }),
  };
  function hgRug(id, rx, ry) {
    if (id === 'hg_rug0') {
      let s = `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#A9C7AE"/><ellipse cx="0" cy="0" rx="${rx - 10}" ry="${ry - 8}" fill="none" stroke="#E9F1E6" stroke-width="2" stroke-dasharray="5 6"/>`;
      for (let i = 0; i < 22; i++) s += `<circle cx="${f1((rnd(i + 7900) - 0.5) * rx * 1.4)}" cy="${f1((rnd(i + 7920) - 0.5) * ry * 1.1)}" r="4" fill="${i % 2 ? '#F6EFE4' : '#F2C6B4'}"/>`;
      return s;
    }
    if (id === 'hg_rug1') {
      let s = `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#6E4428" opacity=".35"/>`;
      for (let i = 0; i < 46; i++) s += leaf(f1((rnd(i + 7950) - 0.5) * rx * 1.8), f1((rnd(i + 7990) - 0.5) * ry * 1.6 + 8), (rnd(i + 8030) * 360).toFixed(0), 0.9, ['#D9A55A', '#C98E4A', '#E8B864', '#A8743E', '#C0603A'][i % 5]);
      return s;
    }
    return null;
  }
  function hgPlant(id) {
    if (id === 'hg_plant1') return `${shadow(36, 6)}${[-50, -20, 10, 40].map((a, i) => leaf(0, -24, a, 1.3, ['#6FAE52', '#86C064', '#5E9A44', '#7DB862'][i])).join('')}${[-26, -8, 12, 28].map((x, i) => `<path d="M0,-24 Q${x / 2},-50 ${x},${-70 - (i % 2) * 12}" stroke="#5E9A44" stroke-width="2.4" fill="none"/>${flower(x, -70 - (i % 2) * 12, 7, i % 2 ? '#F6D36B' : '#fff')}`).join('')}<path d="M-22,-26 L22,-26 L18,0 C10,3 -10,3 -18,0Z" fill="#F1ECE3"/>`;
    if (id === 'hg_plant2') { let s = shadow(40, 6); for (let i = 0; i < 9; i++) { const a = -150 + i * 15; s += `<g transform="rotate(${a + 90})">${[1, 2, 3, 4, 5, 6].map((j) => `<ellipse cx="${-j * 9}" cy="0" rx="5" ry="2.6" fill="${j % 2 ? '#5E9A44' : '#7DB862'}" transform="translate(0,${j % 2 ? 3 : -3})"/>`).join('')}<path d="M0,0 H-58" stroke="#4E8A3E" stroke-width="1.6"/></g>`; } return s; }
    return null;
  }
  function hgLamp(id) {
    if (id !== 'hg_lamp1') return null;
    return `${shadow(26, 5)}<path d="M-6,0 C-7,-16 -5,-26 0,-34 C5,-26 7,-16 6,0Z" fill="#EFE6D8"/><path class="shade" d="M-26,-30 C-26,-62 26,-62 26,-30 C14,-24 -14,-24 -26,-30Z" fill="#E47A5A"/><circle cx="-10" cy="-46" r="5" fill="#fff" opacity=".8"/><circle cx="8" cy="-50" r="4" fill="#fff" opacity=".8"/><circle cx="14" cy="-38" r="3" fill="#fff" opacity=".8"/>`;
  }
  function hgWall(id) {
    if (id === 'hg_wall1') return [-24, 20].map((x, i) => `<path d="M${x},-70 v${24 + i * 10}" stroke="#8A6A4A" stroke-width="1.4"/><path d="M${x - 14},${-46 + i * 10} h28 l-3,40 h-22Z" fill="${i ? '#D9B98C' : '#C9A273'}"/><path d="M${x - 14},${-46 + i * 10} l4,-7 h20 l4,7" fill="#B48A5A"/><circle cx="${x}" cy="${-24 + i * 10}" r="6" fill="#F3E2C0"/>`).join('');
    if (id === 'hg_wall2') return `<rect x="-50" y="-70" width="100" height="80" rx="4" fill="${HG.frame}"/><rect x="-42" y="-62" width="84" height="64" fill="#F6E7CF"/><path d="M0,-12 L-4,-26 L-20,-30 L-10,-36 L-22,-48 L-8,-46 L0,-58 L8,-46 L22,-48 L10,-36 L20,-30 L4,-26Z" fill="#D9703A"/><path d="M0,-12 v10" stroke="#8A4A2A" stroke-width="2"/>`;
    return null;
  }
  function hgToy(id) {
    // Bánh xe chạy màu kem: phần quay nằm trong .wheel-spin để quay khi Bun chạy bên trong
    if (id === 'toy_wheel') return `${shadow(54, 8)}<path d="M-34,0 L0,-64 L34,0" stroke="#B89B76" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M-34,0 L0,-64 L34,0" stroke="#E8DAC4" stroke-width="8" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="0" rx="44" ry="8" fill="#D9C7AA" stroke="#B89B76" stroke-width="2"/>
      <g class="wheel-spin"><circle cx="0" cy="-64" r="60" fill="#F7EFE3" stroke="#B89B76" stroke-width="3"/><circle cx="0" cy="-64" r="50" fill="#EFE3D0"/>${[0, 30, 60, 90, 120, 150].map((a) => `<path d="M${f1(Math.cos((a * Math.PI) / 180) * 50)},${f1(-64 + Math.sin((a * Math.PI) / 180) * 50)} L${f1(-Math.cos((a * Math.PI) / 180) * 50)},${f1(-64 - Math.sin((a * Math.PI) / 180) * 50)}" stroke="#D2BF9F" stroke-width="2.4"/>`).join('')}
        <circle cx="0" cy="-64" r="55" fill="none" stroke="#E2D2B8" stroke-width="8" stroke-dasharray="3 7"/><circle cx="0" cy="-64" r="10" fill="#D9C7AA" stroke="#B89B76" stroke-width="2"/><path d="M-38,-108 A56,56 0 0 1 22,-116" stroke="#fff" stroke-width="4" fill="none" opacity=".6" stroke-linecap="round"/></g>`;
    if (id === 'toy_dig') return `${shadow(56, 8)}<rect x="-56" y="-40" width="112" height="40" rx="6" fill="${HG.frame}"/><rect x="-56" y="-40" width="112" height="6" rx="3" fill="#E4BC88"/><rect x="-48" y="-46" width="96" height="12" rx="5" fill="#6B4A2E"/>${[-34, -14, 6, 26, 40].map((x, i) => `<circle cx="${x}" cy="${-46 - (i % 2) * 4}" r="7" fill="${['#F2C6B4', '#C9DCC8', '#F6D36B', '#C9D6E6', '#F4ECE2'][i]}"/>`).join('')}`;
    return null;
  }
  // Nhím: bát sứ kem đựng hạt (như ảnh mẫu) và đĩa nước nhỏ
  function hgBowl(kind, level) {
    const bowl = `<path d="M-30,-20 L30,-20 L24,0 C14,4 -14,4 -24,0Z" fill="#F1E8DA"/><ellipse cx="0" cy="-20" rx="30" ry="7" fill="#F8F3EA"/><path d="M-26,-12 C-10,-8 10,-8 26,-12" stroke="#E2D6C4" stroke-width="2" fill="none"/>`;
    if (kind === 'water') return `${shadow(32, 5)}${bowl}${level > 0 ? `<ellipse cx="0" cy="-20" rx="${level > 1 ? 25 : 18}" ry="${level > 1 ? 5 : 3.5}" fill="#A9D4E4"/>` : ''}`;
    let kib = '';
    const n = level > 1 ? 14 : level > 0 ? 7 : 0;
    for (let i = 0; i < n; i++) kib += `<circle cx="${f1(-20 + rnd(i + 8100) * 40)}" cy="${f1(-22 - rnd(i + 8120) * (level > 1 ? 8 : 4))}" r="3.6" fill="${['#A8743E', '#8E5F38', '#C08A4E'][i % 3]}"/>`;
    return `${shadow(32, 5)}${bowl}${kib}`;
  }

  /* ---------- Ảnh thu nhỏ của từng chỗ ở (chọn cấp nhà) ---------- */
  const thumbs = {
    catio: (lv) => `<svg viewBox="0 0 120 84" aria-hidden="true"><rect width="120" height="84" rx="8" fill="#BFE0F2"/><rect y="46" width="120" height="16" fill="#6FAA55"/><rect y="60" width="120" height="24" fill="#86BC5C"/>
      <path d="M0,8 H120 M0,8 V62 M40,8 V62 M80,8 V62 M120,8 V62" stroke="${CA.wood}" stroke-width="5"/><rect x="14" y="30" width="5" height="30" fill="#DDC292"/><ellipse cx="24" cy="30" rx="14" ry="4" fill="${CA.fluff}"/><ellipse cx="30" cy="46" rx="12" ry="3.5" fill="${CA.grey}"/>
      ${lv >= 2 ? '<path d="M50,10 q4,14 0,24 M58,10 q-4,18 2,30" stroke="#6FAE52" stroke-width="3" fill="none"/>' : ''}${lv >= 3 ? '<path d="M6,10 L70,10 L36,24Z" fill="#F3E6CC"/>' : ''}
      ${lv >= 4 ? '<ellipse cx="64" cy="58" rx="7" ry="7" fill="#C4683E"/><path d="M62,52 v-8 h4 v8" fill="#B65C35"/>' : ''}${lv >= 5 ? '<ellipse cx="96" cy="56" rx="16" ry="4" fill="#6E9FB4"/>' : ''}
      <ellipse cx="84" cy="72" rx="18" ry="5" fill="#B9B1A8"/></svg>`,
    run: (lv) => `<svg viewBox="0 0 120 84" aria-hidden="true"><rect width="120" height="84" rx="8" fill="#BFE0F2"/><path d="M0,48 q30,-14 60,-4 t60,-6 V60 H0Z" fill="#B7D98E"/><rect y="56" width="120" height="28" fill="#86BC5C"/>
      <path d="M0,8 H120 M0,8 V60 M40,8 V60 M80,8 V60 M120,8 V60" stroke="${RU.wood}" stroke-width="5"/><path d="M60,60 C60,40 90,40 90,60Z" fill="#9C7650"/><path d="M68,60 C68,48 82,48 82,60Z" fill="#2E2016"/>
      ${lv >= 2 ? '<circle cx="20" cy="70" r="2.5" fill="#fff"/><circle cx="34" cy="76" r="2.5" fill="#fff"/><circle cx="48" cy="70" r="2.5" fill="#fff"/>' : ''}${lv >= 3 ? `<rect x="0" y="8" width="40" height="10" fill="${RU.woodD}"/>` : ''}
      ${lv >= 4 ? '<rect x="100" y="44" width="10" height="14" fill="#C4BCB2"/><path d="M98,44 l7,-6 l7,6Z" fill="#A39B93"/>' : ''}${lv >= 5 ? '<rect x="10" y="54" width="26" height="6" fill="#6B4A2E"/><path d="M14,54 v-5 M22,54 v-6 M30,54 v-5" stroke="#5E9A44" stroke-width="2"/>' : ''}</svg>`,
    hogpen: (lv) => `<svg viewBox="0 0 120 84" aria-hidden="true"><rect width="120" height="84" rx="8" fill="${HG.plank}"/><rect y="0" width="120" height="10" fill="${HG.frame}"/><rect x="10" y="10" width="100" height="3" fill="#FFF3D6"/>
      <path d="M${lv >= 3 ? 38 : 44},44 V30 A${lv >= 3 ? 16 : 10},${lv >= 3 ? 16 : 10} 0 0 1 ${lv >= 3 ? 70 : 64},30 V44Z" fill="#BFE0F2" stroke="${HG.frame}" stroke-width="3"/>
      <rect y="56" width="120" height="28" fill="${HG.soil}"/><path d="M14,64 C14,48 40,48 40,64Z" fill="#8E5A36"/><path d="M22,64 C22,56 32,56 32,64Z" fill="#2A1A12"/><circle cx="90" cy="54" r="12" fill="#F4EDE2" stroke="#D8CAB4" stroke-width="2"/>
      ${lv >= 2 ? '<circle cx="56" cy="70" r="2" fill="#D9A55A"/><circle cx="64" cy="76" r="2" fill="#C98E4A"/><circle cx="72" cy="68" r="2" fill="#E8B864"/>' : ''}${lv >= 4 ? '<ellipse cx="90" cy="70" rx="14" ry="3" fill="#E0703A" opacity=".7"/>' : ''}${lv >= 5 ? '<circle cx="50" cy="56" r="3" fill="#F3B6C2"/><circle cx="58" cy="55" r="3" fill="#fff"/>' : ''}</svg>`,
  };

  /* ---------- Đăng ký ---------- */
  const art = (beds, rug, plant, lamp, wall, toy, bowl) => ({ bed: (id) => (beds[id] ? beds[id]() : null), rug, plant, lamp, wall, toy, bowl });
  H.register('catio', {
    name: 'nhà lưới', open: true, labels: ['Khoảng trời', 'Cửa vườn', 'Kệ gỗ', 'Tủ gỗ'],
    pick: 'Sống trong nhà lưới có tháp leo',
    first: 'bước vào nhà lưới, leo thử tháp lông xù rồi chọn chiếc ổ tròn in chân mèo làm giường.',
    born: 'Một nhà lưới nhỏ đã sẵn sàng, có tháp leo lông xù và bậc treo tường. Một hành trình mới bắt đầu.',
    starter: { bed: 'ca_bed0', rug: 'ca_rug0', plant: null, lamp: null, wall: null, curtain: null, lights: null },
    house: [
      ['Nhà lưới nhỏ', 'Khung gỗ, vách lưới và một tháp leo lông xù, nơi mọi thứ bắt đầu.'],
      ['Dây leo xanh', 'Trầu bà rủ khắp khung gỗ, thêm chuông nhỏ và đồ chơi treo.'],
      ['Mái che vải', 'Tấm mái vải che nắng, ngồi ngắm trời cả ngày mà không chói.'],
      ['Lò sưởi đất nung', 'Một lò sưởi nhỏ bằng đất nung, tối nào cũng ấm.'],
      ['Ao cá ngoài vườn', 'Một ao cá nhỏ ngay sau vách lưới, ngắm mãi không chán.'],
    ],
    items: [
      { id: 'ca_bed0', slot: 'bed', name: 'Ổ tròn in chân mèo', price: 0, vb: '-150 -80 300 120', desc: 'Ổ tròn êm in hình bàn chân, chỗ ngủ đầu tiên trong nhà lưới.' },
      { id: 'ca_bed1', slot: 'bed', name: 'Ổ bánh vòng lông xù', price: 140, vb: '-150 -80 300 120', desc: 'Vành ổ lông xù ôm trọn người, ngủ cuộn tròn rất ấm.' },
      { id: 'ca_bed2', slot: 'bed', name: 'Hộp trốn lông xù', price: 220, vb: '-150 -180 300 220', desc: 'Hộp vuông lông mềm có cửa tròn, mèo thích chui vào ngủ.' },
      { id: 'ca_bed3', slot: 'bed', name: 'Võng treo khung gỗ', price: 300, level: 3, lift: 48, vb: '-150 -190 300 230', desc: 'Võng vải treo trên khung gỗ, đung đưa ngủ trưa.' },
      { id: 'ca_rug0', slot: 'rug', name: 'Thảm cói tròn', price: 0, desc: 'Thảm cói đan tròn, mát và êm chân.' },
      { id: 'ca_rug1', slot: 'rug', name: 'Thảm vải vụn nhiều màu', price: 110, desc: 'Thảm tết từ vải vụn, nhiều màu như cầu vồng.' },
      { id: 'ca_plant1', slot: 'plant', name: 'Chậu cỏ mèo', price: 60, vb: '-70 -150 140 162', desc: 'Cỏ lúa mạch non, mèo gặm cho dễ tiêu.' },
      { id: 'ca_plant2', slot: 'plant', name: 'Trầu bà trên kệ', price: 120, level: 2, vb: '-90 -230 180 242', desc: 'Chậu trầu bà rủ dài trên kệ ba chân.' },
      { id: 'ca_lamp1', slot: 'lamp', name: 'Đèn lồng tre', price: 130, glow: 110, vb: '-50 -150 120 162', desc: 'Đèn lồng tre treo trên cột gỗ, ánh vàng dịu.' },
      { id: 'ca_wall1', slot: 'wall', name: 'Chuông gió', price: 70, desc: 'Gió thổi qua lưới là leng keng.' },
      { id: 'ca_wall2', slot: 'wall', name: 'Bảng gỗ chân mèo', price: 90, desc: 'Tấm bảng gỗ nhỏ in dấu chân.' },
      { id: 'toy_yarn', slot: 'toy', name: 'Bóng len sọc', price: 60, vb: '-50 -54 100 62', desc: 'Quả bóng len sọc đỏ, đập một cái là lăn xa.' },
      { id: 'toy_post', slot: 'toy', name: 'Trụ cào móng', price: 120, vb: '-60 -170 120 182', desc: 'Trụ quấn thừng có quả bông lủng lẳng.' },
    ],
    layout: catioLayout, bg: catioBG, front: catioFront, light: openLight, houseThumb: thumbs.catio,
    art: art(CA_BEDS, caRug, caPlant, caLamp, caWall, caToy, null),
    perches(L, out) {
      const t = L.tree, cat = ['cat'], low = { x: t.x + 70, lift: 600 - 474 }, mid = { x: t.x - 96, lift: 600 - 382 };
      out.push({ id: 'tree1', ...low, y: 600, pose: 'sit', kind: 'jump', who: cat, say: 'Meo! Lên đệm thấp rồi nè.' });
      out.push({ id: 'tree2', ...mid, y: 600, pose: 'sit', kind: 'jump', via: [low], who: cat });
      out.push({ id: 'tree3', x: t.x - 24, lift: 600 - 294, y: 600, pose: 'lie', kind: 'jump', via: [low, mid], who: cat, say: 'Trên này cao nhất nhà, ngắm được cả khu vườn.', min: 16000, max: 30000 });
      out.push({ id: 'cubby', x: t.x - 50, y: 600, lift: 0, kind: 'hide', who: cat });
      const st = L.steps.map((p) => ({ x: p.x, lift: 600 - p.y + 4 }));
      out.push({ id: 'steps', ...st[2], y: 600, pose: 'sit', kind: 'jump', via: st.slice(0, 2), who: cat, say: 'Bậc trên cùng nắng ấm ghê.' });
    },
  });
  H.register('run', {
    name: 'vườn thỏ', open: true, labels: ['Khoảng trời', 'Cổng gỗ', 'Kệ ván', 'Ghế gỗ'],
    pick: 'Sống trong vườn cỏ có lưới rào',
    first: 'nhảy vào vườn cỏ, ngửi khắp bãi cỏ ba lá rồi chui vào hang đất cửa vòm làm giường.',
    born: 'Một khu vườn cỏ có rào lưới đã sẵn sàng, có hang đất và bục gỗ để nhảy. Một hành trình mới bắt đầu.',
    starter: { bed: 'ru_bed0', rug: 'ru_rug0', plant: null, lamp: null, wall: null, curtain: null, lights: null },
    house: [
      ['Vườn thỏ nhỏ', 'Khung gỗ, lưới mắt cáo và bãi cỏ xanh, nơi mọi thứ bắt đầu.'],
      ['Lối đá và hoa', 'Lối đi lát đá và những khóm hoa trắng quanh vườn.'],
      ['Mái che gỗ', 'Mái gỗ nhỏ che mưa nắng ở góc vườn.'],
      ['Đèn đá ấm', 'Ngọn đèn đá thắp lửa mỗi tối, ấm cả góc vườn.'],
      ['Luống rau nhỏ', 'Luống cà rốt và xà lách ngay trong vườn, tha hồ gặm.'],
    ],
    items: [
      { id: 'ru_bed0', slot: 'bed', name: 'Hang đất cửa vòm', price: 0, vb: '-150 -170 300 200', desc: 'Gò đất phủ cỏ có cửa vòm bằng gỗ, mát về trưa, ấm về đêm.' },
      { id: 'ru_bed1', slot: 'bed', name: 'Ổ cỏ khô', price: 110, vb: '-150 -90 300 130', desc: 'Ổ cỏ khô thơm, vừa nằm vừa gặm được.' },
      { id: 'ru_bed2', slot: 'bed', name: 'Nhà gỗ mái cỏ', price: 240, level: 2, vb: '-160 -230 320 260', desc: 'Nhà gỗ nhỏ lợp cỏ khô, có tấm biển trái tim.' },
      { id: 'ru_rug0', slot: 'rug', name: 'Bãi cỏ ba lá', price: 0, desc: 'Một mảng cỏ ba lá non, có vài bông hoa trắng.' },
      { id: 'ru_rug1', slot: 'rug', name: 'Thảm rơm đan', price: 100, desc: 'Thảm rơm đan tay, gặm được luôn.' },
      { id: 'ru_plant1', slot: 'plant', name: 'Khóm hoa trắng', price: 70, vb: '-90 -130 180 142', desc: 'Bụi cây nở đầy hoa trắng nhỏ.' },
      { id: 'ru_plant2', slot: 'plant', name: 'Thùng cà rốt', price: 110, vb: '-70 -90 140 102', desc: 'Thùng gỗ trồng cà rốt, lá xanh mướt.' },
      { id: 'ru_lamp1', slot: 'lamp', name: 'Đèn lồng cột gỗ', price: 130, glow: 120, vb: '-50 -170 120 182', desc: 'Đèn lồng nhỏ treo trên cột gỗ.' },
      { id: 'ru_wall1', slot: 'wall', name: 'Biển gỗ Vườn thỏ', price: 60, desc: 'Tấm biển gỗ tự tay viết tên vườn.' },
      { id: 'ru_wall2', slot: 'wall', name: 'Vòng hoa cúc', price: 90, desc: 'Vòng hoa cúc trắng treo trên kệ.' },
      { id: 'toy_tunnel', slot: 'toy', name: 'Ống gỗ rỗng', price: 120, vb: '-130 -90 260 100', desc: 'Khúc gỗ rỗng để chui qua chui lại.' },
      { id: 'toy_grass', slot: 'toy', name: 'Bóng cỏ đan', price: 50, vb: '-50 -50 100 58', desc: 'Hai quả bóng đan bằng cỏ, vừa chơi vừa gặm.' },
    ],
    layout: runLayout, bg: runBG, front: runFront, light: openLight, houseThumb: thumbs.run,
    art: art(RU_BEDS, ruRug, ruPlant, ruLamp, ruWall, ruToy, ruBowl),
    perches(L, out, toy) {
      const r = ['rabbit'], k = L.desk, dk = L.deck;
      out.push({ id: 'bench', x: k.x + k.w / 2 + 4, y: 600, lift: 600 - k.top + 2, pose: 'sit', kind: 'jump', who: ['rabbit', 'dog', 'minpin', 'cat'], say: 'Ngồi ghế ngắm vườn thích ghê.' });
      out.push({ id: 'deck', x: dk.x + 10, y: 600, lift: 600 - dk.top + 2, pose: 'lie', kind: 'jump', via: [{ x: dk.x - dk.w / 2 - 62, lift: Math.round(600 - (dk.top + 552) / 2) }], who: r, say: 'Khịt khịt! Từ trên này thấy cả đồng cỏ.' });
      const tn = toy('toy_tunnel');
      if (tn) out.push({ id: 'tunnel', x: tn.x, y: tn.y + 4, lift: 0, kind: 'hide', who: r });
    },
  });
  H.register('hogpen', {
    name: 'chuồng gỗ', labels: ['Cửa sổ', 'Ống gỗ', 'Kệ gỗ', 'Khúc gỗ'],
    pick: 'Sống trong chuồng gỗ ấm',
    first: 'lon ton vào chuồng gỗ, khụt khịt khắp đống lá rồi chui vào nhà khúc gỗ làm giường.',
    born: 'Một chuồng khung gỗ ấm áp đã sẵn sàng, có nhà khúc gỗ và nền lá khô. Một hành trình mới bắt đầu.',
    starter: { bed: 'hg_bed0', rug: 'hg_rug0', plant: null, lamp: null, wall: null, curtain: null, lights: null },
    house: [
      ['Chuồng gỗ nhỏ', 'Khung gỗ, nền đất mềm và một nhà khúc gỗ, nơi mọi thứ bắt đầu.'],
      ['Lá khô và lối đá', 'Thêm lá khô, lối đá và chậu cây nhỏ bên cửa sổ.'],
      ['Cửa sổ rộng', 'Ô cửa sổ vòm to hơn, nắng vào nhiều hơn.'],
      ['Tấm sưởi ấm', 'Tấm sưởi dưới kệ, đêm lạnh vẫn ấm bụng.'],
      ['Vườn hoa nhỏ', 'Một luống hoa nhỏ ngay trong chuồng.'],
    ],
    items: [
      { id: 'hg_bed0', slot: 'bed', name: 'Nhà khúc gỗ', price: 0, vb: '-150 -140 300 170', desc: 'Khúc gỗ rỗng khoét cửa vòm, chỗ trốn quen thuộc của nhím.' },
      { id: 'hg_bed1', slot: 'bed', name: 'Túi ngủ vải nỉ', price: 120, vb: '-150 -150 300 180', desc: 'Túi nỉ dáng vòm, chui vào là ngủ ngay.' },
      { id: 'hg_bed2', slot: 'bed', name: 'Nhà gỗ mái nhọn', price: 220, level: 2, vb: '-150 -210 300 240', desc: 'Nhà gỗ nhỏ có cửa tròn và mái ngói đỏ.' },
      { id: 'hg_rug0', slot: 'rug', name: 'Lót vải nỉ chấm bi', price: 0, desc: 'Tấm lót nỉ mềm, giặt được.' },
      { id: 'hg_rug1', slot: 'rug', name: 'Thảm lá thu', price: 90, desc: 'Một đống lá khô vàng cam để chui rúc.' },
      { id: 'hg_plant1', slot: 'plant', name: 'Khóm hoa vàng', price: 70, vb: '-60 -100 120 112', desc: 'Chậu nhỏ nở hoa vàng và trắng.' },
      { id: 'hg_plant2', slot: 'plant', name: 'Dương xỉ nhỏ', price: 90, vb: '-80 -80 160 92', desc: 'Bụi dương xỉ xanh mát ở góc chuồng.' },
      { id: 'hg_lamp1', slot: 'lamp', name: 'Đèn nấm nhỏ', price: 110, glow: 44, vb: '-40 -70 80 82', desc: 'Đèn nấm đỏ chấm trắng, sáng dịu ban đêm.' },
      { id: 'hg_wall1', slot: 'wall', name: 'Túi bánh treo', price: 60, desc: 'Hai túi bánh thưởng treo trên kệ.' },
      { id: 'hg_wall2', slot: 'wall', name: 'Tranh lá phong', price: 80, desc: 'Khung tranh ép một chiếc lá phong đỏ.' },
      { id: 'toy_wheel', slot: 'toy', name: 'Bánh xe chạy', price: 150, vb: '-70 -130 140 142', desc: 'Bánh xe kem mặt kín, nhím chạy cả đêm không biết mệt.' },
      { id: 'toy_dig', slot: 'toy', name: 'Hộp đào bới', price: 90, vb: '-70 -60 140 70', desc: 'Hộp gỗ đầy bóng vải để đào bới tìm bánh.' },
    ],
    layout: hogLayout, bg: hogBG, front: hogFront, light: hogLight, houseThumb: thumbs.hogpen,
    art: art(HG_BEDS, hgRug, hgPlant, hgLamp, hgWall, hgToy, hgBowl),
    perches(L, out, toy) {
      const hh = ['hedgehog'], wh = toy('toy_wheel');
      if (wh) out.push({ id: 'wheel', x: wh.x, y: wh.y + 2, lift: 8, kind: 'wheel', toy: 'toy_wheel', who: hh, say: 'Phì phì! Chạy mãi chạy mãi!' });
      if (B.scene.placed().bed) out.push({ id: 'den', x: L.bed.cx, y: L.bed.cy, lift: 0, pose: 'lie', kind: 'den', who: hh, min: 14000, max: 26000 });
    },
  });
})();
