/* Hiên Nhà Bun — hình vẽ riêng cho từng loài Bun có thể chọn: mèo, thỏ, nhím.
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

  B.CREATURES = { cat, rabbit, hedgehog };
})();
