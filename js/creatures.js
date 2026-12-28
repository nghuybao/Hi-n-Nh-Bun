/* Hiên Nhà Bun — hình vẽ riêng cho từng loài Bun có thể chọn: mèo, thỏ, nhím, phốc hươu, trăn hoàng gia, koala.
   Cún là hình gốc trong art.js. Mỗi loài có đủ 4 dáng người (đứng, ngồi, nằm, quay lưng), cùng tên lớp
   với cún (ear, tail, leg-*, breath, eyes-*, mouth-*...) để mọi hoạt ảnh, áo, mũ, kính và khăn vẫn dùng chung.
   Toạ độ: gốc ở chân, mặt quay sang phải; đầu vẽ nhìn thẳng và được đặt vào chỗ qua .head-anchor trong CSS. */
(function () {
  'use strict';
  const B = window.B;
  const TONGUE = '#F090A0', MOUTH = '#5A2A2A';

  // Viền gai: răng cưa dọc một cung elip (góc tính theo độ, 0 là bên phải, 90 là phía trên)
  function spikes(cx, cy, rx, ry, a0, a1, n, h) {
    const pts = [];
    for (let i = 0; i <= n * 2; i++) {
      const a = (a0 + ((a1 - a0) * i) / (n * 2)) * Math.PI / 180, k = i % 2 ? 1 + h : 1;
      pts.push(`${(cx + rx * k * Math.cos(a)).toFixed(1)},${(cy - ry * k * Math.sin(a)).toFixed(1)}`);
    }
    return `M${pts.join(' L')}Z`;
  }
  // Những nét gai sáng màu nằm trong lớp gai
  function quills(cx, cy, rx, ry, a0, a1, n, color) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = (a0 + ((a1 - a0) * (i + 0.5)) / n) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      d += `M${(cx + rx * 0.62 * c).toFixed(1)},${(cy - ry * 0.62 * s).toFixed(1)} L${(cx + rx * 0.98 * c).toFixed(1)},${(cy - ry * 0.98 * s).toFixed(1)} `;
    }
    return `<path d="${d}" stroke="${color}" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>`;
  }

  // Phần mặt dùng chung: lông mày, mắt nhắm, mắt cười, má hồng
  const brows = (c) => `<g class="brows"><path d="M-30,-17 Q-22,-19 -12,-25" stroke="${c}" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M12,-25 Q22,-19 30,-17" stroke="${c}" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>`;
  const closedEyes = (c, x) => `<g class="eyes eyes-closed"><path d="M${-x - 6},-8 Q${-x},-3 ${-x + 6},-8 M${x - 6},-8 Q${x},-3 ${x + 6},-8" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>
        <g class="eyes eyes-happy"><path d="M${-x - 6},-6 Q${-x},-13 ${-x + 6},-6 M${x - 6},-6 Q${x},-13 ${x + 6},-6" stroke="${c}" stroke-width="2.8" fill="none" stroke-linecap="round"/></g>`;
  const blush = (x, y) => `<ellipse cx="${-x}" cy="${y}" rx="6" ry="3.6" fill="#F3A089" opacity=".35"/><ellipse cx="${x}" cy="${y}" rx="6" ry="3.6" fill="#F3A089" opacity=".35"/>`;
  const wrapHead = (o, back, ears, base, face) => `<g class="bun-head">
      <g class="neckwear">${o.neck}</g>${back}${ears}${base}
      <g class="face">${face}</g>
      <g class="headwear">${o.hat}</g>
      <g class="facewear">${o.face}</g>
      <g class="carry"></g>
    </g>`;
  // Áo cắt theo thân: hộp áo giao với dáng người
  const torso = (d, box, ends, wing, along) => ({
    d, box, wing, along, outline: false,
    trim: along === 'x' ? [[box[0], box[1], ends, box[3]], [box[0] + box[2] - ends, box[1], ends, box[3]]] : [[box[0], box[1] + box[3] - 11, box[2], 11]],
  });

  /* ================= Mèo mướp ================= */
  const C = { fur: '#A9A39C', furD: '#8A837B', stripe: '#77706A', cream: '#F6F1E9', creamD: '#E3DBCF', ear: '#EDB3AA', nose: '#E48A86', iris: '#86AD5E', pupil: '#2A2420' };
  const CAT_BODY = {
    stand: 'M-88,-70 C-90,-96 -62,-104 -30,-102 C0,-100 30,-102 50,-96 C66,-90 70,-70 64,-54 C58,-40 38,-36 8,-36 C-30,-36 -60,-36 -74,-44 C-84,-50 -88,-60 -88,-70Z',
    sit: 'M-46,-8 C-58,-44 -36,-98 2,-104 C32,-108 48,-88 46,-58 C44,-30 40,-10 32,0 L-36,0 C-42,0 -45,-3 -46,-8Z',
    lie: 'M-90,-28 C-94,-58 -60,-68 -20,-66 C20,-64 54,-64 68,-48 C78,-34 74,-10 60,-2 L-70,-2 C-86,-4 -90,-16 -90,-28Z',
    back: 'M-42,0 C-56,-32 -42,-92 0,-98 C42,-92 56,-32 42,0Z',
  };
  const stripes = (d) => `<path d="${d}" stroke="${C.stripe}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const cat = {
    scale: 0.96,
    boxes: { avatar: '-60 -92 120 140', portrait: '-110 -235 220 250', head: '-66 -96 132 170' },
    torso: {
      stand: torso(CAT_BODY.stand, [-70, -108, 116, 74], 11, [-12, -100], 'x'),
      sit: torso(CAT_BODY.sit, [-50, -110, 100, 64], 11, [-10, -98], 'y'),
      lie: torso(CAT_BODY.lie, [-66, -70, 110, 70], 11, [-8, -64], 'x'),
      back: torso(CAT_BODY.back, [-52, -100, 104, 76], 11, [0, -84], 'y'),
    },
    head(o) {
      const ear = (s) => `<g class="ear ear-${s < 0 ? 'l' : 'r'}"><path d="M${44 * s},-14 L${42 * s},-78 L${8 * s},-40Z" fill="${C.fur}" stroke="${C.fur}" stroke-width="6" stroke-linejoin="round"/><path class="ear-in" d="M${38 * s},-24 L${37 * s},-64 L${16 * s},-40Z" fill="${C.ear}"/></g>`;
      const back = `<g class="head-back-under"></g>`;
      const base = `<path class="head-base" d="M-50,0 C-50,-30 -28,-44 0,-44 C28,-44 50,-30 50,0 C50,22 30,34 0,34 C-30,34 -50,22 -50,0Z" fill="${C.fur}"/>
        <g class="head-back"><path d="M-12,-42 l2,14 M0,-44 v16 M12,-42 l-2,14 M-48,-6 l12,2 M48,-6 l-12,2" stroke="${C.stripe}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
      const face = `<path d="M-10,-42 l2,12 M0,-44 v14 M10,-42 l-2,12" stroke="${C.stripe}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M-49,-4 l10,2 M-48,6 l9,0 M49,-4 l-10,2 M48,6 l-9,0" stroke="${C.stripe}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <ellipse cx="-10" cy="13" rx="13" ry="10" fill="${C.cream}"/><ellipse cx="10" cy="13" rx="13" ry="10" fill="${C.cream}"/><ellipse cx="0" cy="23" rx="12" ry="9" fill="${C.cream}"/>
        ${brows(C.furD)}
        <g class="eyes eyes-open"><ellipse cx="-19" cy="-8" rx="7" ry="7.6" fill="${C.iris}"/><ellipse cx="-19" cy="-8" rx="2.6" ry="6.2" fill="${C.pupil}"/><circle cx="-16.6" cy="-11" r="2" fill="#fff"/>
          <ellipse cx="19" cy="-8" rx="7" ry="7.6" fill="${C.iris}"/><ellipse cx="19" cy="-8" rx="2.6" ry="6.2" fill="${C.pupil}"/><circle cx="21.4" cy="-11" r="2" fill="#fff"/></g>
        ${closedEyes(C.pupil, 19)}${blush(29, 6)}
        <g class="mouth mouth-open"><path d="M0,11 v3" stroke="#5A4A44" stroke-width="2" stroke-linecap="round"/><path d="M-8,15 Q0,31 8,15 Q0,19 -8,15Z" fill="${MOUTH}"/><path class="tongue" d="M-4,21 Q0,19 4,21 L3,25 Q0,28 -3,25Z" fill="${TONGUE}"/></g>
        <g class="mouth mouth-calm"><path d="M0,11 v3 M0,14 q-4,5 -9,2 M0,14 q4,5 9,2" stroke="#5A4A44" stroke-width="2" fill="none" stroke-linecap="round"/></g>
        <g class="mouth mouth-sad"><path d="M0,11 v3 M-7,21 Q0,15 7,21" stroke="#5A4A44" stroke-width="2" fill="none" stroke-linecap="round"/></g>
        <path class="nose" d="M-6,5 L6,5 L0,11Z" fill="${C.nose}" stroke="${C.nose}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M-22,11 l-28,-5 M-22,16 l-28,3 M22,11 l28,-5 M22,16 l28,3" stroke="#FFFFFF" stroke-width="1.6" opacity=".9" stroke-linecap="round"/>`;
      return wrapHead(o, back, ear(-1) + ear(1), base, face);
    },
    poses: (G) => `
  <g class="pose pose-stand"><g class="bobber">
    <g class="leg leg-fb"><rect x="-70" y="-48" width="15" height="48" rx="7" fill="${C.furD}"/><rect x="-71" y="-12" width="17" height="12" rx="6" fill="${C.creamD}"/></g>
    <g class="leg leg-ff"><rect x="38" y="-48" width="14" height="48" rx="7" fill="${C.creamD}"/></g>
    <g class="tail"><path d="M-82,-78 C-108,-84 -118,-116 -104,-140" stroke="${C.fur}" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M-106,-130 C-105,-136 -104,-140 -100,-146" stroke="${C.stripe}" stroke-width="13" fill="none" stroke-linecap="round"/></g>
    <g class="breath">
      <path d="${CAT_BODY.stand}" fill="${C.fur}"/>
      ${stripes('M-62,-101 q4,12 0,22 M-42,-102 q5,13 0,24 M-22,-101 q5,13 0,24 M-2,-100 q4,12 0,22')}
      <path d="M-60,-40 C-30,-33 20,-33 48,-39 C28,-46 -30,-48 -60,-40Z" fill="${C.cream}"/>${G('stand')}
      <path d="M38,-98 C60,-100 74,-86 70,-64 C68,-48 56,-38 40,-37 C50,-54 50,-80 38,-98Z" fill="${C.cream}"/>
    </g>
    <g class="leg leg-nb"><rect x="-82" y="-50" width="17" height="50" rx="8" fill="${C.fur}"/><rect x="-83" y="-12" width="19" height="12" rx="6" fill="${C.cream}"/></g>
    <g class="leg leg-nf"><rect x="48" y="-50" width="16" height="50" rx="8" fill="${C.cream}"/></g>
  </g></g>
  <g class="pose pose-sit">
    <rect x="28" y="-56" width="13" height="56" rx="6.5" fill="${C.creamD}"/>
    <g class="breath">
      <path d="${CAT_BODY.sit}" fill="${C.fur}"/>
      ${stripes('M-36,-80 q12,2 20,10 M-44,-60 q14,2 22,10')}
      <path d="M8,-102 C36,-104 50,-86 48,-58 C46,-30 42,-12 34,0 L8,0 C14,-30 14,-70 8,-102Z" fill="${C.cream}"/>${G('sit')}
    </g>
    <ellipse cx="-20" cy="-24" rx="28" ry="25" fill="${C.fur}"/>
    ${stripes('M-40,-32 q10,-10 24,-8')}
    <ellipse cx="-4" cy="-5" rx="17" ry="7" fill="${C.cream}"/>
    <rect x="14" y="-56" width="14" height="56" rx="7" fill="${C.cream}"/>
    <g class="tail"><path d="M-44,-6 C-40,6 0,8 34,4" stroke="${C.fur}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M24,5.5 L34,4" stroke="${C.stripe}" stroke-width="11" stroke-linecap="round"/></g>
  </g>
  <g class="pose pose-lie">
    <g class="tail"><path d="M-86,-16 C-112,-14 -116,4 -84,2" stroke="${C.fur}" stroke-width="11" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="66" cy="-10" rx="18" ry="7" fill="${C.creamD}"/>
    <g class="breath">
      <path d="${CAT_BODY.lie}" fill="${C.fur}"/>
      ${stripes('M-66,-66 q4,12 0,22 M-44,-66 q5,13 0,24 M-22,-65 q5,13 0,24 M0,-64 q4,12 0,22')}${G('lie')}
      <path d="M42,-62 C64,-62 78,-46 76,-28 C74,-12 66,-4 56,-2 L36,-2 C48,-20 50,-44 42,-62Z" fill="${C.cream}"/>
    </g>
    <ellipse cx="80" cy="-6" rx="20" ry="7" fill="${C.cream}"/>
  </g>
  <g class="pose pose-back">
    <ellipse cx="-26" cy="-4" rx="13" ry="6" fill="${C.cream}"/><ellipse cx="26" cy="-4" rx="13" ry="6" fill="${C.cream}"/>
    <g class="breath">
      <path d="${CAT_BODY.back}" fill="${C.fur}"/>
      ${stripes('M-30,-72 q30,8 60,0 M-38,-50 q38,8 76,0 M-40,-28 q40,8 80,0')}${G('back')}
    </g>
    <g class="tail"><path d="M0,-14 C4,-40 -4,-70 10,-96" stroke="${C.fur}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M7,-86 C8,-90 9,-93 10,-96" stroke="${C.stripe}" stroke-width="12" fill="none" stroke-linecap="round"/></g>
  </g>`,
  };

  /* ================= Thỏ trắng đốm nâu ================= */
  const R = { fur: '#F6F0E6', furD: '#DCCDB9', patch: '#CDA27A', cream: '#FFFFFF', creamD: '#EDE5D8', ear: '#F2B6BD', nose: '#E8939D', eye: '#3B2A22' };
  const RAB_BODY = {
    stand: 'M-86,-56 C-92,-94 -56,-108 -14,-104 C22,-100 48,-90 56,-70 C62,-54 56,-40 40,-36 C10,-32 -40,-30 -68,-36 C-82,-40 -86,-48 -86,-56Z',
    sit: 'M-50,-6 C-62,-46 -40,-98 0,-102 C30,-104 46,-82 44,-54 C42,-28 36,-8 26,0 L-40,0 C-46,0 -49,-2 -50,-6Z',
    lie: 'M-88,-26 C-92,-56 -58,-64 -18,-62 C20,-60 52,-60 64,-44 C72,-30 68,-8 54,-2 L-68,-2 C-84,-4 -88,-14 -88,-26Z',
    back: 'M-48,0 C-62,-34 -46,-94 0,-98 C46,-94 62,-34 48,0Z',
  };
  const rabbit = {
    scale: 0.92,
    boxes: { avatar: '-72 -138 144 192', portrait: '-122 -262 244 278', head: '-72 -138 144 212' },
    torso: {
      stand: torso(RAB_BODY.stand, [-66, -108, 112, 74], 11, [-14, -100], 'x'),
      sit: torso(RAB_BODY.sit, [-52, -106, 98, 60], 11, [-10, -96], 'y'),
      lie: torso(RAB_BODY.lie, [-66, -64, 108, 64], 11, [-10, -58], 'x'),
      back: torso(RAB_BODY.back, [-54, -98, 108, 74], 11, [0, -82], 'y'),
    },
    head(o) {
      const ear = (s, fill) => `<g class="ear ear-${s < 0 ? 'l' : 'r'}"><path d="M${30 * s},-30 C${42 * s},-62 ${42 * s},-114 ${26 * s},-128 C${12 * s},-118 ${10 * s},-70 ${12 * s},-38Z" fill="${fill}"/><path class="ear-in" d="M${27 * s},-42 C${35 * s},-68 ${35 * s},-106 ${25 * s},-116 C${17 * s},-106 ${16 * s},-72 ${17 * s},-46Z" fill="${R.ear}"/></g>`;
      const base = `<path class="head-base" d="M-46,0 C-46,-30 -26,-44 0,-44 C26,-44 46,-30 46,0 C46,22 28,34 0,34 C-28,34 -46,22 -46,0Z" fill="${R.fur}"/>
        <g class="head-back"><path d="M10,-40 C26,-44 42,-30 42,-12 C34,-4 20,-6 12,-14 C8,-20 6,-32 10,-40Z" fill="${R.patch}" opacity=".7"/></g>`;
      const face = `<path d="M8,-30 C24,-36 40,-26 40,-8 C34,0 18,0 10,-10 C6,-16 4,-24 8,-30Z" fill="${R.patch}" opacity=".7"/>
        <ellipse cx="-12" cy="14" rx="14" ry="11" fill="${R.cream}"/><ellipse cx="12" cy="14" rx="14" ry="11" fill="${R.cream}"/>
        ${brows(R.furD)}
        <g class="eyes eyes-open"><circle cx="-19" cy="-8" r="6.6" fill="${R.eye}"/><circle cx="-16.8" cy="-10.6" r="2.3" fill="#fff"/><circle cx="19" cy="-8" r="6.6" fill="${R.eye}"/><circle cx="21.2" cy="-10.6" r="2.3" fill="#fff"/></g>
        ${closedEyes(R.eye, 19)}${blush(28, 6)}
        <g class="mouth mouth-open"><path d="M0,10 v4" stroke="#7A5E57" stroke-width="1.8" stroke-linecap="round"/><path d="M-8,14 Q0,29 8,14Z" fill="${MOUTH}"/><path class="tongue" d="M-3,22 Q0,20 3,22 L2,25 Q0,27 -2,25Z" fill="${TONGUE}"/><rect x="-4" y="14" width="8" height="6" rx="1.5" fill="#fff"/><path d="M0,14 v6" stroke="#E6DCCF" stroke-width="1"/></g>
        <g class="mouth mouth-calm"><path d="M0,10 v4 M0,14 q-5,4 -9,1 M0,14 q5,4 9,1" stroke="#7A5E57" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>
        <g class="mouth mouth-sad"><path d="M0,10 v4 M-7,21 Q0,16 7,21" stroke="#7A5E57" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>
        <path class="nose" d="M-5,5 C-5,2 5,2 5,5 C5,8 2,10 0,10 C-2,10 -5,8 -5,5Z" fill="${R.nose}"/>
        <path d="M-24,12 l-22,-4 M-24,17 l-22,2 M24,12 l22,-4 M24,17 l22,2" stroke="#BFAF9C" stroke-width="1.4" opacity=".9" stroke-linecap="round"/>`;
      return wrapHead(o, '', ear(-1, R.fur) + ear(1, R.patch), base, face);
    },
    poses: (G) => `
  <g class="pose pose-stand"><g class="bobber">
    <g class="leg leg-fb"><rect x="-58" y="-40" width="18" height="40" rx="9" fill="${R.furD}"/><ellipse cx="-50" cy="-5" rx="20" ry="6" fill="${R.creamD}"/></g>
    <g class="leg leg-ff"><rect x="34" y="-38" width="12" height="38" rx="6" fill="${R.creamD}"/></g>
    <g class="tail"><circle cx="-86" cy="-70" r="14" fill="${R.cream}"/><circle cx="-90" cy="-74" r="6" fill="#FFFFFF"/></g>
    <g class="breath">
      <path d="${RAB_BODY.stand}" fill="${R.fur}"/>
      <path d="M-66,-94 C-52,-104 -28,-106 -16,-98 C-24,-84 -48,-80 -66,-94Z" fill="${R.patch}" opacity=".8"/>
      <ellipse cx="-58" cy="-52" rx="26" ry="22" fill="${R.fur}"/><path d="M-80,-50 q10,-16 30,-14" stroke="${R.furD}" stroke-width="2" fill="none" opacity=".6" stroke-linecap="round"/>
      ${G('stand')}
      <path d="M34,-96 C56,-96 66,-80 62,-62 C60,-48 50,-40 36,-38 C46,-56 46,-80 34,-96Z" fill="${R.cream}"/>
    </g>
    <g class="leg leg-nb"><rect x="-74" y="-36" width="20" height="36" rx="10" fill="${R.fur}"/><ellipse cx="-62" cy="-5" rx="22" ry="7" fill="${R.cream}"/></g>
    <g class="leg leg-nf"><rect x="44" y="-38" width="13" height="38" rx="6.5" fill="${R.cream}"/></g>
  </g></g>
  <g class="pose pose-sit">
    <g class="tail"><circle cx="-48" cy="-18" r="12" fill="${R.cream}"/></g>
    <g class="breath">
      <path d="${RAB_BODY.sit}" fill="${R.fur}"/>
      <path d="M-40,-80 C-28,-96 -6,-100 6,-94 C-2,-80 -24,-72 -40,-80Z" fill="${R.patch}" opacity=".8"/>
      <path d="M8,-100 C34,-100 46,-80 44,-54 C42,-30 36,-12 28,0 L6,0 C12,-30 12,-70 8,-100Z" fill="${R.cream}"/>${G('sit')}
    </g>
    <ellipse cx="-18" cy="-26" rx="30" ry="26" fill="${R.fur}"/>
    <ellipse cx="-6" cy="-6" rx="30" ry="8" fill="${R.cream}"/>
    <rect x="10" y="-36" width="12" height="36" rx="6" fill="${R.creamD}"/><rect x="24" y="-36" width="12" height="36" rx="6" fill="${R.cream}"/>
  </g>
  <g class="pose pose-lie">
    <ellipse cx="-104" cy="-6" rx="28" ry="7" fill="${R.creamD}"/>
    <g class="tail"><circle cx="-88" cy="-42" r="11" fill="${R.cream}"/></g>
    <g class="breath">
      <path d="${RAB_BODY.lie}" fill="${R.fur}"/>
      <path d="M-72,-56 C-58,-66 -34,-66 -22,-58 C-30,-46 -54,-44 -72,-56Z" fill="${R.patch}" opacity=".8"/>${G('lie')}
      <path d="M40,-58 C60,-58 72,-42 70,-26 C68,-12 62,-4 52,-2 L34,-2 C44,-20 46,-42 40,-58Z" fill="${R.cream}"/>
    </g>
    <ellipse cx="-110" cy="-4" rx="26" ry="7" fill="${R.cream}"/>
    <ellipse cx="78" cy="-5" rx="18" ry="6" fill="${R.cream}"/>
  </g>
  <g class="pose pose-back">
    <ellipse cx="-30" cy="-4" rx="22" ry="7" fill="${R.cream}"/><ellipse cx="30" cy="-4" rx="22" ry="7" fill="${R.cream}"/>
    <g class="breath"><path d="${RAB_BODY.back}" fill="${R.fur}"/>${G('back')}</g>
    <g class="tail"><circle cx="0" cy="-26" r="14" fill="${R.cream}"/></g>
  </g>`,
  };

  /* ================= Nhím ================= */
  const H = { spine: '#7A5535', spineL: '#B08A58', fur: '#EED9B8', furD: '#C9A67A', cream: '#FBF0DE', ear: '#E3A994', nose: '#2C2422', eye: '#2A201C' };
  const HOG_BODY = {
    stand: 'M-84,-40 C-84,-70 -50,-86 -10,-86 C30,-86 62,-74 66,-50 C68,-34 54,-22 30,-20 L-60,-20 C-76,-22 -84,-30 -84,-40Z',
    sit: 'M-48,-6 C-58,-40 -36,-84 0,-86 C34,-86 50,-60 46,-30 C44,-12 36,-2 26,0 L-38,0 C-44,0 -47,-2 -48,-6Z',
    lie: 'M-84,-22 C-86,-48 -52,-60 -10,-60 C30,-60 60,-50 64,-30 C66,-14 56,-2 36,-2 L-66,-2 C-80,-4 -84,-12 -84,-22Z',
    back: 'M-46,0 C-56,-30 -40,-80 0,-82 C40,-80 56,-30 46,0Z',
  };
  const coat = (cx, cy, rx, ry, a0, a1, n) => `<path d="${spikes(cx, cy, rx, ry, a0, a1, n, 0.2)}" fill="${H.spine}" stroke="${H.spine}" stroke-width="2" stroke-linejoin="round"/>${quills(cx, cy, rx, ry, a0, a1, Math.round(n * 0.8), H.spineL)}`;
  const hedgehog = {
    scale: 0.88,
    boxes: { avatar: '-62 -84 124 132', portrait: '-104 -196 208 212', head: '-66 -84 132 158' },
    torso: {
      stand: torso(HOG_BODY.stand, [-72, -90, 120, 70], 11, [-14, -88], 'x'),
      sit: torso(HOG_BODY.sit, [-50, -90, 98, 70], 11, [-8, -84], 'y'),
      lie: torso(HOG_BODY.lie, [-70, -62, 116, 60], 11, [-10, -58], 'x'),
      back: torso(HOG_BODY.back, [-52, -84, 104, 70], 11, [0, -76], 'y'),
    },
    head(o) {
      const crown = `<path d="${spikes(0, -4, 50, 44, 172, 8, 13, 0.32)}" fill="${H.spine}" stroke="${H.spine}" stroke-width="2" stroke-linejoin="round"/>`;
      const ear = (s) => `<g class="ear ear-${s < 0 ? 'l' : 'r'}"><circle cx="${34 * s}" cy="-28" r="10" fill="${H.furD}"/><circle class="ear-in" cx="${34 * s}" cy="-28" r="5.5" fill="${H.ear}"/></g>`;
      const base = `<path class="head-base" d="M-44,2 C-44,-26 -24,-38 0,-38 C24,-38 44,-26 44,2 C44,22 26,34 0,34 C-26,34 -44,22 -44,2Z" fill="${H.fur}"/>
        <g class="head-back"><path d="${spikes(0, 0, 46, 36, 200, -20, 12, 0.18)}" fill="${H.spine}"/>${quills(0, 0, 46, 36, 200, -20, 10, H.spineL)}</g>`;
      const face = `<path d="${spikes(0, -2, 44, 30, 150, 30, 7, 0.3)}" fill="${H.spine}" stroke="${H.spine}" stroke-width="2" stroke-linejoin="round"/>
        ${brows(H.furD)}
        <ellipse cx="0" cy="13" rx="14" ry="11" fill="${H.cream}"/>
        <g class="eyes eyes-open"><circle cx="-17" cy="-6" r="5.4" fill="${H.eye}"/><circle cx="-15.3" cy="-8" r="1.8" fill="#fff"/><circle cx="17" cy="-6" r="5.4" fill="${H.eye}"/><circle cx="18.7" cy="-8" r="1.8" fill="#fff"/></g>
        ${closedEyes(H.eye, 17)}${blush(27, 8)}
        <g class="mouth mouth-open"><path d="M-6,17 Q0,27 6,17Z" fill="${MOUTH}"/><path class="tongue" d="M-3,21 Q0,19 3,21 L2,24 Q0,26 -2,24Z" fill="${TONGUE}"/></g>
        <g class="mouth mouth-calm"><path d="M-6,17 Q0,21 6,17" stroke="${H.nose}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>
        <g class="mouth mouth-sad"><path d="M-6,20 Q0,15 6,20" stroke="${H.nose}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>
        <ellipse class="nose" cx="0" cy="8" rx="5.6" ry="4.6" fill="${H.nose}"/><ellipse cx="-1.6" cy="6.8" rx="1.8" ry="1" fill="#fff" opacity=".35"/>`;
      return wrapHead(o, crown, ear(-1) + ear(1), base, face);
    },
    poses: (G) => `
  <g class="pose pose-stand"><g class="bobber">
    <g class="leg leg-fb"><rect x="-58" y="-26" width="14" height="26" rx="7" fill="${H.furD}"/></g>
    <g class="leg leg-ff"><rect x="30" y="-26" width="13" height="26" rx="6.5" fill="${H.furD}"/></g>
    <g class="tail"><ellipse cx="-84" cy="-34" rx="7" ry="5" fill="${H.furD}"/></g>
    <g class="breath">
      <path d="${HOG_BODY.stand}" fill="${H.fur}"/>${G('stand')}
      ${coat(-12, -36, 72, 56, 200, 24, 15)}
    </g>
    <g class="leg leg-nb"><rect x="-70" y="-26" width="15" height="26" rx="7.5" fill="${H.fur}"/></g>
    <g class="leg leg-nf"><rect x="40" y="-26" width="14" height="26" rx="7" fill="${H.fur}"/></g>
  </g></g>
  <g class="pose pose-sit">
    <g class="tail"><ellipse cx="-50" cy="-8" rx="6" ry="4" fill="${H.furD}"/></g>
    <g class="breath">
      <path d="${HOG_BODY.sit}" fill="${H.fur}"/>${G('sit')}
      ${coat(-4, -40, 52, 50, 232, 70, 12)}
    </g>
    <ellipse cx="-6" cy="-5" rx="22" ry="7" fill="${H.furD}"/>
    <ellipse cx="22" cy="-4" rx="12" ry="6" fill="${H.furD}"/>
  </g>
  <g class="pose pose-lie">
    <g class="tail"><ellipse cx="-86" cy="-12" rx="6" ry="4" fill="${H.furD}"/></g>
    <g class="breath">
      <path d="${HOG_BODY.lie}" fill="${H.fur}"/>${G('lie')}
      ${coat(-12, -10, 74, 52, 192, 22, 15)}
    </g>
    <ellipse cx="62" cy="-4" rx="14" ry="5" fill="${H.furD}"/>
  </g>
  <g class="pose pose-back">
    <ellipse cx="-24" cy="-3" rx="12" ry="5" fill="${H.furD}"/><ellipse cx="24" cy="-3" rx="12" ry="5" fill="${H.furD}"/>
    <g class="breath">
      <path d="${HOG_BODY.back}" fill="${H.fur}"/>${G('back')}
      ${coat(0, -26, 50, 52, 202, -22, 14)}
    </g>
    <g class="tail"><ellipse cx="0" cy="-8" rx="6" ry="4" fill="${H.furD}"/></g>
  </g>`,
  };

  /* ================= Phốc hươu (Min Pin) vàng cam ================= */
  // Theo hình mẫu: lông cam vàng ấm, yếm cổ và mõm màu kem, tai to hồng bên trong, thân thon ngực sâu, eo thắt, chân mảnh
  const K = { fur: '#D9884A', furD: '#BF6F35', cream: '#F6CB9C', ear: '#F4AFA2', toe: '#9A5A2E', nose: '#2A1A14', iris: '#3A2216', eye: '#1E120C' };
  const MIN_BODY = {
    stand: 'M-70,-112 C-56,-122 -20,-122 10,-120 C34,-119 50,-122 60,-112 C70,-102 68,-76 58,-62 C50,-54 30,-54 14,-60 C-6,-68 -26,-82 -44,-86 C-58,-88 -74,-86 -80,-98 C-82,-106 -78,-110 -70,-112Z',
    sit: 'M-44,-10 C-56,-46 -36,-112 2,-118 C30,-122 46,-102 44,-70 C42,-40 38,-14 30,0 L-34,0 C-40,0 -43,-4 -44,-10Z',
    lie: 'M-90,-28 C-94,-58 -60,-66 -20,-64 C20,-62 54,-62 66,-46 C76,-32 72,-10 58,-2 L-70,-2 C-86,-4 -90,-16 -90,-28Z',
    back: 'M-40,0 C-54,-34 -40,-104 0,-110 C40,-104 54,-34 40,0Z',
  };
  const toes = (cx) => `<path d="M${cx - 2},-6 v4 M${cx + 3},-6 v4" stroke="${K.toe}" stroke-width="1.5" stroke-linecap="round"/>`;
  // Chân trước thẳng và mảnh, bàn chân tròn có vạch ngón
  const frontLeg = (cls, x, top, fill) => `<g class="leg ${cls}"><rect x="${x}" y="${top}" width="11" height="${-top - 4}" rx="5.5" fill="${fill}"/><ellipse cx="${x + 7}" cy="-5" rx="9" ry="5.5" fill="${fill}"/>${toes(x + 8)}</g>`;
  // Chân sau có bắp đùi, cẳng chân gập về sau rồi xuống bàn chân
  const hindLeg = (cls, x, fill, contour) => `<g class="leg ${cls}"><path d="M${x - 16},-106 C${x + 4},-112 ${x + 16},-96 ${x + 12},-78 C${x + 8},-62 ${x - 2},-50 ${x - 6},-42 L${x - 2},-8 L${x - 12},-8 L${x - 23},-36 C${x - 27},-58 ${x - 29},-80 ${x - 24},-96 C${x - 22},-102 ${x - 20},-105 ${x - 16},-106Z" fill="${fill}"/>
    ${contour ? `<path d="M${x + 12},-80 C${x + 8},-62 ${x - 2},-50 ${x - 6},-40" stroke="${K.furD}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>` : ''}<ellipse cx="${x - 4}" cy="-5" rx="9" ry="5.5" fill="${fill}"/>${toes(x - 3)}</g>`;
  const minpin = {
    scale: 0.9,
    boxes: { avatar: '-64 -118 128 166', portrait: '-112 -268 224 284', head: '-64 -118 128 196' },
    torso: {
      stand: torso(MIN_BODY.stand, [-76, -124, 134, 68], 11, [-12, -118], 'x'),
      sit: torso(MIN_BODY.sit, [-48, -124, 96, 66], 11, [-10, -112], 'y'),
      lie: torso(MIN_BODY.lie, [-66, -68, 110, 66], 11, [-8, -62], 'x'),
      back: torso(MIN_BODY.back, [-50, -110, 100, 80], 11, [0, -92], 'y'),
    },
    head(o) {
      // Tai hình lá, dựng cao, lòng tai hồng (nhỏ hơn bản trước khoảng 20% cho cân với đầu)
      const ear = (s) => `<g class="ear ear-${s < 0 ? 'l' : 'r'}"><path d="M${14.4 * s},-31.6 C${9.6 * s},-63.6 ${25.6 * s},-92.4 ${40 * s},-97.2 C${52.8 * s},-76.4 ${49.6 * s},-44.4 ${36.8 * s},-22Z" fill="${K.fur}" stroke="${K.furD}" stroke-width="2" stroke-linejoin="round"/><path class="ear-in" d="M${20 * s},-36.4 C${17.6 * s},-62 ${28.8 * s},-82.8 ${38.4 * s},-87.6 C${46.4 * s},-70 ${44 * s},-47.6 ${35.2 * s},-30Z" fill="${K.ear}"/></g>`;
      const base = `<path class="head-base" d="M-42,-6 C-42,-32 -24,-42 0,-42 C24,-42 42,-32 42,-6 C42,14 30,30 0,32 C-30,30 -42,14 -42,-6Z" fill="${K.fur}"/>
        <g class="head-back"><path d="M-20,-38 C-8,-44 8,-44 20,-38" stroke="${K.furD}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
      const face = `<path d="M-12,-37 q4,-3 8,0 M4,-37 q4,-3 8,0" stroke="${K.furD}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>
        <path d="M-24,4 C-32,14 -24,31 0,32 C24,31 32,14 24,4 C15,-3 -15,-3 -24,4Z" fill="${K.cream}"/>
        ${brows(K.furD)}
        <g class="eyes eyes-open"><circle cx="-19" cy="-9" r="6" fill="${K.iris}"/><circle cx="-19" cy="-9" r="4.2" fill="${K.eye}"/><circle cx="-17" cy="-11.4" r="2" fill="#fff"/>
          <circle cx="19" cy="-9" r="6" fill="${K.iris}"/><circle cx="19" cy="-9" r="4.2" fill="${K.eye}"/><circle cx="21" cy="-11.4" r="2" fill="#fff"/></g>
        ${closedEyes(K.eye, 19)}${blush(30, 11)}
        <g class="mouth mouth-open"><path d="M-13,15 Q-6,21 0,15 Q6,21 13,15 Q11,30 0,31 Q-11,30 -13,15Z" fill="${MOUTH}"/><path class="tongue" d="M-5,21 Q0,18 5,21 L5,28 Q0,35 -5,28Z" fill="${TONGUE}"/></g>
        <g class="mouth mouth-calm"><path d="M-10,16 Q-5,21 0,16 Q5,21 10,16" stroke="${K.nose}" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>
        <g class="mouth mouth-sad"><path d="M-7,22 Q0,16 7,22" stroke="${K.nose}" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>
        <path class="nose" d="M-8,4 C-8,-1 8,-1 8,4 C8,9 3,12 0,12 C-3,12 -8,9 -8,4Z" fill="${K.nose}"/><ellipse cx="-2.4" cy="2.6" rx="2.4" ry="1.2" fill="#fff" opacity=".3"/>`;
      return wrapHead(o, '', ear(-1) + ear(1), base, face);
    },
    poses: (G) => `
  <g class="pose pose-stand"><g class="bobber">
    ${hindLeg('leg-fb', -44, K.furD)}
    ${frontLeg('leg-ff', 30, -74, K.furD)}
    <g class="tail"><path d="M-72,-104 C-84,-112 -90,-132 -84,-146 C-81,-152 -74,-151 -74,-145 C-76,-132 -70,-118 -62,-110Z" fill="${K.furD}"/></g>
    <g class="breath">
      <path class="mp-neck-up" d="M36,-112 C40,-134 54,-152 72,-152 C88,-148 90,-128 82,-108 C76,-92 68,-78 60,-64 L40,-80Z" fill="${K.fur}"/>
      <path class="mp-neck-down" d="M36,-114 C54,-116 74,-104 86,-84 L74,-60 C64,-72 50,-84 38,-88Z" fill="${K.fur}"/>
      <path d="${MIN_BODY.stand}" fill="${K.fur}"/>
      <path class="mp-neck-up" d="M62,-136 C76,-134 82,-118 76,-100 C70,-84 62,-72 52,-62 C46,-80 48,-108 62,-136Z" fill="${K.cream}"/>
      <path class="mp-neck-down" d="M66,-98 C76,-92 80,-82 76,-70 C70,-64 62,-60 54,-60 C56,-72 60,-86 66,-98Z" fill="${K.cream}"/>${G('stand')}
    </g>
    ${hindLeg('leg-nb', -58, K.fur, true)}
    ${frontLeg('leg-nf', 44, -66, K.fur)}
  </g></g>
  <g class="pose pose-sit">
    <g class="tail"><path d="M-40,-8 C-58,-6 -66,-18 -64,-30" stroke="${K.furD}" stroke-width="8" fill="none" stroke-linecap="round"/></g>
    ${frontLeg('', 30, -70, K.furD)}
    <g class="breath">
      <path d="${MIN_BODY.sit}" fill="${K.fur}"/>
      <path d="M12,-116 C30,-116 42,-100 40,-80 C38,-66 30,-56 20,-52 C22,-74 20,-98 12,-116Z" fill="${K.cream}"/>${G('sit')}
    </g>
    <path d="M-46,-4 C-52,-30 -38,-54 -16,-54 C4,-54 12,-32 6,-4Z" fill="${K.fur}"/>
    <path d="M-36,-40 C-28,-50 -12,-52 -2,-44" stroke="${K.furD}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>
    <ellipse cx="-8" cy="-5" rx="17" ry="5.5" fill="${K.fur}"/>${toes(4)}
    ${frontLeg('', 14, -66, K.fur)}
  </g>
  <g class="pose pose-lie">
    <g class="tail"><path d="M-86,-30 C-104,-36 -112,-50 -108,-62" stroke="${K.furD}" stroke-width="8" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="66" cy="-9" rx="18" ry="6" fill="${K.furD}"/>
    <g class="breath">
      <path d="${MIN_BODY.lie}" fill="${K.fur}"/>${G('lie')}
      <path d="M42,-60 C62,-60 74,-44 72,-28 C70,-14 62,-4 54,-2 L38,-2 C48,-20 50,-42 42,-60Z" fill="${K.cream}"/>
    </g>
    <path d="M-86,-16 C-88,-40 -66,-48 -48,-42 C-34,-36 -32,-16 -40,-4 L-80,-4 C-84,-6 -86,-10 -86,-16Z" fill="${K.fur}"/>
    <path d="M-74,-38 C-62,-44 -46,-40 -40,-28" stroke="${K.furD}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>
    <ellipse cx="-102" cy="-6" rx="20" ry="6" fill="${K.fur}"/>${toes(-114)}
    <ellipse cx="84" cy="-6" rx="20" ry="6" fill="${K.fur}"/>${toes(96)}
  </g>
  <g class="pose pose-back">
    <rect x="-34" y="-30" width="12" height="30" rx="6" fill="${K.furD}"/><rect x="22" y="-30" width="12" height="30" rx="6" fill="${K.furD}"/>
    <g class="breath"><path d="${MIN_BODY.back}" fill="${K.fur}"/>${G('back')}</g>
    <g class="tail"><path d="M0,-30 C2,-50 -2,-66 6,-82" stroke="${K.furD}" stroke-width="9" fill="none" stroke-linecap="round"/></g>
  </g>`,
  };

  /* ================= Trăn hoàng gia (ball python) trắng kem: không có chân, thân là ống tròn mập ================= */
  // Theo hình mẫu: thân trơn màu kem sữa, viền nâu nhạt, sống lưng sáng, bụng ấm hơn, mắt đen to tròn, mũi hồng, miệng cười, lưỡi chẻ hồng
  const P = { body: '#FBF4E6', shade: '#EFE1C9', line: '#D6BA95', hi: '#FFFDF8', hole: '#E3CBA6', eye: '#1F1714', nose: '#EFA39C', tongue: '#EC8A8A', smile: '#B8946E' };
  // Vẽ một nhóm khúc thân theo từng lớp (viền, thân, bóng bụng, sống lưng) để chỗ nối các khúc liền mạch.
  // seg: mỗi khúc nằm trong .seg để uốn lượn khi bò (cùng thứ tự ở mọi lớp nên độ trễ khớp nhau)
  const tubes = (list, seg) => {
    const wrap = (s) => (seg ? `<g class="seg">${s}</g>` : s);
    const layer = (fn) => list.map((t) => wrap(fn(t))).join('');
    const line = (t, c, w, dy) => `<path d="${t.d}" stroke="${c}" stroke-width="${w.toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round"${dy ? ` transform="translate(0,${dy.toFixed(1)})"` : ''}/>`;
    return `<g>${layer((t) => line(t, P.line, t.w + 4.4, 0))}</g><g>${layer((t) => line(t, P.body, t.w, 0))}</g>`
      + `<g>${layer((t) => line(t, P.shade, t.w * 0.42, t.w * 0.24))}</g><g>${layer((t) => line(t, P.hi, t.w * 0.2, -t.w * 0.2))}</g>`;
  };
  // Thân thon dần liền một khối: lấy điểm dọc các đường cong, nới ra hai bên theo độ dày ở từng điểm.
  // Chia thành vài đoạn (pieces); wave đoạn đầu nằm trong .seg để uốn lượn khi bò, các đoạn còn lại đứng yên
  const bez = (c, t) => { const u = 1 - t; return [u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6], u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7]]; };
  const bodyPts = (curves, wf) => {
    const pts = [];
    curves.forEach((c, ci) => { for (let i = ci ? 1 : 0; i <= 12; i++) pts.push(bez(c, i / 12)); });
    const n = pts.length;
    return pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return { x: p[0], y: p[1], nx: -dy / l, ny: dx / l, w: wf(i / (n - 1)) };
    });
  };
  const band = (pts, a, b) => {
    const side = (f) => pts.map((p) => `${(p.x + (p.nx * f * p.w) / 2).toFixed(1)},${(p.y + (p.ny * f * p.w) / 2).toFixed(1)}`);
    return `M${side(a).concat(side(b).reverse()).join(' L')}Z`;
  };
  const body = (curves, wf, pieces, wave) => {
    const pts = bodyPts(curves, wf), n = pts.length, step = Math.ceil((n - 1) / (pieces || 1)), parts = [];
    for (let i = 0; i < n - 1; i += step) parts.push(pts.slice(Math.max(0, i - 1), Math.min(n, i + step + 1)));
    const tip = pts[0], cap = (fill, extra) => `<circle cx="${tip.x.toFixed(1)}" cy="${tip.y.toFixed(1)}" r="${(tip.w / 2 + extra).toFixed(1)}" fill="${fill}"/>`;
    const layer = (fn) => parts.map((q, i) => (i < (wave || 0) ? `<g class="seg">${fn(q, i)}</g>` : fn(q, i))).join('');
    return `<g>${layer((q, i) => (i ? '' : cap(P.line, 2.2)) + `<path d="${band(q, -1, 1)}" fill="${P.line}" stroke="${P.line}" stroke-width="4.4" stroke-linejoin="round"/>`)}</g>`
      + `<g>${layer((q, i) => (i ? '' : cap(P.body, 0)) + `<path d="${band(q, -1, 1)}" fill="${P.body}"/>`)}</g>`
      + `<g>${layer((q) => `<path d="${band(q, 0.12, 0.8)}" fill="${P.shade}"/>`)}</g><g>${layer((q) => `<path d="${band(q, -0.64, -0.24)}" fill="${P.hi}"/>`)}</g>`;
  };
  // Độ dày từ chóp đuôi tới thân: to nhanh rồi giữ đều
  const taper = (tip, max, at) => (s) => tip + (max - tip) * Math.min(1, Math.pow(s / at, 0.8));
  // Vòng cuộn hình elip: lỗ giữa tối hơn để thấy độ sâu
  const loop = (cx, cy, rx, ry) => `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${rx * 2},0 a${rx},${ry} 0 1,0 ${-rx * 2},0`;
  const hole = (cx, cy, rx, ry, w) => (ry * 2 > w ? `<ellipse cx="${cx}" cy="${cy}" rx="${Math.max(4, rx - w / 2)}" ry="${(ry - w / 2 + 1).toFixed(1)}" fill="${P.hole}"/>` : '');
  // Cuộn tròn: vòng dưới to, vòng trên nhỏ hơn, đuôi thò ra phía trước. Cổ vươn lên từ vòng trên (nx: cổ lệch sang bên);
  // khi ngủ thì cổ ngả xuống để đầu gối lên vòng cuộn (sn-rest), như trong hình mẫu
  const coil = (nx) => {
    const r2 = { d: loop(2, -58, 42, 14), w: 29 };
    return `${body([[90, -8, 76, -9, 62, -12, 46, -18]], taper(7, 16, 1))}
    ${hole(0, -32, 58, 16, 32)}${tubes([{ d: loop(0, -32, 58, 16), w: 32 }])}${hole(2, -58, 42, 14, 29)}
    <g class="sn-up">${tubes([r2, { d: `M36,-50 C${36 + nx * 0.2},-64 ${nx + 10},-74 ${nx},-86`, w: 28 }])}</g>
    <g class="sn-rest">${tubes([r2, { d: 'M30,-48 C14,-44 -6,-46 -22,-50', w: 28 }])}</g>`;
  };
  const snake = {
    scale: 1,
    noBody: true,
    boxes: { avatar: '-60 -96 120 146', portrait: '-110 -206 220 222', head: '-60 -96 120 172' },
    torso: {},
    head(o) {
      const base = `<path class="head-base" d="M-44,4 C-46,-22 -26,-36 0,-36 C26,-36 46,-22 44,4 C42,22 24,30 0,30 C-24,30 -42,22 -44,4Z" fill="${P.body}" stroke="${P.line}" stroke-width="2.4"/>
        <g class="head-back"><ellipse cx="0" cy="-20" rx="17" ry="6" fill="${P.hi}"/><path d="M-40,10 C-30,24 30,24 40,10" stroke="${P.shade}" stroke-width="8" fill="none" stroke-linecap="round"/></g>`;
      const face = `<path d="M-42,9 C-36,24 -18,29 0,29 C18,29 36,24 42,9 C28,18 -28,18 -42,9Z" fill="${P.shade}"/>
        <ellipse cx="0" cy="-24" rx="18" ry="6" fill="${P.hi}"/>
        ${brows('#C9AC86')}
        <g class="eyes eyes-open"><circle cx="-22" cy="-5" r="8.6" fill="${P.eye}"/><circle cx="-19" cy="-8.4" r="3" fill="#fff"/><circle cx="-24.6" cy="-1.6" r="1.4" fill="#fff" opacity=".8"/>
          <circle cx="22" cy="-5" r="8.6" fill="${P.eye}"/><circle cx="25" cy="-8.4" r="3" fill="#fff"/><circle cx="19.4" cy="-1.6" r="1.4" fill="#fff" opacity=".8"/></g>
        ${closedEyes(P.eye, 22)}${blush(32, 9)}
        <ellipse cx="-6" cy="7" rx="2.6" ry="1.8" fill="${P.nose}"/><ellipse cx="6" cy="7" rx="2.6" ry="1.8" fill="${P.nose}"/>
        <g class="mouth mouth-open"><path d="M-14,15 Q0,28 14,15 Q0,22 -14,15Z" fill="${MOUTH}"/><path class="tongue-flick" d="M0,19 L0,33 L-5,40 M0,33 L5,40" stroke="${P.tongue}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
        <g class="mouth mouth-calm"><path d="M-15,14 Q-7,21 0,16 Q7,21 15,14" stroke="${P.smile}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path class="tongue-flick" d="M0,18 L0,32 L-5,39 M0,32 L5,39" stroke="${P.tongue}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
        <g class="mouth mouth-sad"><path d="M-9,20 Q0,14 9,20" stroke="${P.smile}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`;
      return wrapHead(o, '', '', base, face);
    },
    poses: () => `
  <g class="pose pose-stand"><g class="bobber">
    <g class="sn-head-up">    ${body([[-122, -6, -104, -9, -86, -11, -66, -13], [-66, -13, -44, -15, -22, -18, 6, -19], [6, -19, 30, -19, 44, -28, 50, -46], [50, -46, 54, -58, 56, -68, 58, -80]], taper(8, 34, 0.55), 6, 4)}</g>
    <g class="sn-head-down">${body([[-122, -6, -104, -9, -86, -11, -66, -13], [-66, -13, -44, -15, -22, -18, 6, -19], [6, -19, 30, -19, 52, -21, 74, -24]], taper(8, 34, 0.55), 6, 4)}</g>
  </g></g>
  <g class="pose pose-sit">
    <g class="breath">${coil(22)}</g>
  </g>
  <g class="pose pose-lie">
    <g class="breath">${body([[-128, -6, -110, -8, -90, -10, -66, -12], [-66, -12, -40, -14, -14, -17, 14, -18], [14, -18, 40, -18, 62, -18, 84, -18]], taper(8, 32, 0.6))}</g>
  </g>
  <g class="pose pose-back">
    <g class="breath">${coil(0)}</g>
  </g>`,
  };

  /* ================= Koala xám ================= */
  const Q = { fur: '#8F949B', furD: '#737880', furL: '#C3C7CC', cream: '#F4F2EE', creamD: '#DEDAD3', nose: '#262224', eye: '#1E1A1A' };
  const KO_BODY = {
    stand: 'M-76,-58 C-80,-92 -48,-104 -12,-102 C24,-100 50,-90 58,-68 C62,-52 54,-36 36,-32 C6,-28 -40,-28 -62,-34 C-74,-40 -76,-48 -76,-58Z',
    sit: 'M-56,-4 C-70,-48 -46,-104 0,-106 C40,-106 60,-80 58,-50 C56,-24 48,-6 36,0 L-46,0 C-52,0 -55,-1 -56,-4Z',
    lie: 'M-86,-26 C-90,-56 -56,-64 -16,-62 C22,-60 54,-60 64,-44 C72,-30 68,-8 54,-2 L-66,-2 C-82,-4 -86,-14 -86,-26Z',
    back: 'M-46,0 C-60,-34 -46,-96 0,-100 C46,-96 60,-34 46,0Z',
  };
  // Lông tai xù: vòng răng cưa mềm quanh tai
  const fluff = (cx, cy, r, fill) => `<path d="${spikes(cx, cy, r, r, 0, 360, 9, 0.16)}" fill="${fill}" stroke="${fill}" stroke-width="3" stroke-linejoin="round"/>`;
  const koLeg = (cls, x, w, fur) => `<g class="leg ${cls}"><rect x="${x}" y="-40" width="${w}" height="40" rx="${w / 2}" fill="${fur}"/><ellipse cx="${x + w / 2 + 2}" cy="-4" rx="${w / 2 + 3}" ry="5" fill="${Q.furD}"/><path d="M${x + w - 2},-6 l4,2 M${x + w - 4},-2 l4,2" stroke="${Q.nose}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></g>`;
  const koala = {
    scale: 0.95,
    boxes: { avatar: '-72 -96 144 150', portrait: '-120 -232 240 248', head: '-72 -96 144 176' },
    torso: {
      stand: torso(KO_BODY.stand, [-66, -106, 112, 74], 11, [-14, -98], 'x'),
      sit: torso(KO_BODY.sit, [-60, -110, 116, 66], 11, [-10, -100], 'y'),
      lie: torso(KO_BODY.lie, [-66, -64, 108, 64], 11, [-10, -58], 'x'),
      back: torso(KO_BODY.back, [-54, -100, 108, 76], 11, [0, -84], 'y'),
    },
    head(o) {
      // Tai tròn to màu xám, túm lông trắng xù ở giữa như koala thật
      const ear = (s) => `<g class="ear ear-${s < 0 ? 'l' : 'r'}"><circle cx="${47 * s}" cy="-27" r="25" fill="${Q.fur}"/>${fluff(50 * s, -26, 15, Q.cream)}<circle class="ear-in" cx="${49 * s}" cy="-26" r="7" fill="${Q.creamD}"/></g>`;
      const base = `<path class="head-base" d="M-48,0 C-48,-30 -28,-42 0,-42 C28,-42 48,-30 48,0 C48,22 30,34 0,34 C-30,34 -48,22 -48,0Z" fill="${Q.fur}"/>
        <g class="head-back"><path d="M-30,-30 C-14,-40 14,-40 30,-30" stroke="${Q.furL}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
      const face = `<ellipse cx="0" cy="18" rx="24" ry="15" fill="${Q.furL}"/><ellipse cx="0" cy="27" rx="13" ry="7" fill="${Q.cream}"/>
        ${brows(Q.furD)}
        <g class="eyes eyes-open"><circle cx="-23" cy="-8" r="4.8" fill="${Q.eye}"/><circle cx="-21.6" cy="-9.8" r="1.6" fill="#fff"/><circle cx="23" cy="-8" r="4.8" fill="${Q.eye}"/><circle cx="24.4" cy="-9.8" r="1.6" fill="#fff"/></g>
        ${closedEyes(Q.eye, 23)}${blush(32, 6)}
        <g class="mouth mouth-open"><path d="M-7,22 Q0,32 7,22Z" fill="${MOUTH}"/><path class="tongue" d="M-3,26 Q0,24 3,26 L2,29 Q0,31 -2,29Z" fill="${TONGUE}"/></g>
        <g class="mouth mouth-calm"><path d="M-6,22 Q0,27 6,22" stroke="${Q.nose}" stroke-width="2" fill="none" stroke-linecap="round"/></g>
        <g class="mouth mouth-sad"><path d="M-6,26 Q0,21 6,26" stroke="${Q.nose}" stroke-width="2" fill="none" stroke-linecap="round"/></g>
        <path class="nose" d="M-11,-6 C-11,-16 11,-16 11,-6 L10,10 C10,18 -10,18 -10,10Z" fill="${Q.nose}"/><ellipse cx="-4" cy="-8" rx="3" ry="4.5" fill="#fff" opacity=".22"/>`;
      return wrapHead(o, '', ear(-1) + ear(1), base, face);
    },
    poses: (G) => `
  <g class="pose pose-stand"><g class="bobber">
    ${koLeg('leg-fb', -60, 18, Q.furD)}
    ${koLeg('leg-ff', 28, 18, Q.furD)}
    <g class="tail"><ellipse cx="-76" cy="-62" rx="8" ry="7" fill="${Q.furL}"/></g>
    <g class="breath">
      <path d="${KO_BODY.stand}" fill="${Q.fur}"/>
      <ellipse cx="-64" cy="-58" rx="12" ry="20" fill="${Q.furL}"/><circle cx="-66" cy="-66" r="2" fill="#fff" opacity=".7"/><circle cx="-60" cy="-52" r="2" fill="#fff" opacity=".7"/>${G('stand')}
      <path d="M30,-96 C52,-96 62,-80 58,-62 C56,-48 46,-38 34,-36 C42,-54 42,-78 30,-96Z" fill="${Q.cream}"/>
    </g>
    ${koLeg('leg-nb', -74, 21, Q.fur)}
    ${koLeg('leg-nf', 38, 20, Q.fur)}
  </g></g>
  <g class="pose pose-sit">
    <g class="tail"><ellipse cx="-46" cy="-10" rx="8" ry="6" fill="${Q.furL}"/></g>
    <g class="breath">
      <path d="${KO_BODY.sit}" fill="${Q.fur}"/>
      <ellipse cx="18" cy="-50" rx="28" ry="44" fill="${Q.cream}"/>${G('sit')}
    </g>
    <ellipse cx="-18" cy="-24" rx="30" ry="26" fill="${Q.fur}"/>
    <ellipse cx="0" cy="-6" rx="24" ry="8" fill="${Q.furD}"/>
    <rect x="10" y="-62" width="18" height="50" rx="9" fill="${Q.fur}"/><ellipse cx="20" cy="-14" rx="11" ry="7" fill="${Q.furD}"/>
  </g>
  <g class="pose pose-lie">
    <g class="tail"><ellipse cx="-86" cy="-30" rx="8" ry="6" fill="${Q.furL}"/></g>
    <ellipse cx="64" cy="-9" rx="18" ry="7" fill="${Q.furD}"/>
    <g class="breath">
      <path d="${KO_BODY.lie}" fill="${Q.fur}"/>${G('lie')}
      <path d="M40,-58 C60,-58 72,-42 70,-26 C68,-12 62,-4 52,-2 L34,-2 C44,-20 46,-42 40,-58Z" fill="${Q.cream}"/>
    </g>
    <ellipse cx="-100" cy="-7" rx="22" ry="8" fill="${Q.furD}"/>
    <ellipse cx="80" cy="-7" rx="20" ry="7" fill="${Q.furD}"/>
  </g>
  <g class="pose pose-back">
    <ellipse cx="-28" cy="-5" rx="18" ry="7" fill="${Q.furD}"/><ellipse cx="28" cy="-5" rx="18" ry="7" fill="${Q.furD}"/>
    <g class="breath"><path d="${KO_BODY.back}" fill="${Q.fur}"/><ellipse cx="0" cy="-26" rx="26" ry="18" fill="${Q.furL}"/>${G('back')}</g>
    <g class="tail"><ellipse cx="0" cy="-22" rx="8" ry="7" fill="${Q.furL}"/></g>
  </g>`,
  };

  B.CREATURES = { cat, rabbit, hedgehog, minpin, snake, koala };
})();
