/* Hiên Nhà Bun — chỗ ở theo loài: bể kính cho trăn hoàng gia, khu rừng nhỏ cho koala.
   Cún và phốc hươu ở căn phòng (scene.js); nhà lưới, vườn thỏ, chuồng nhím ở homes.js. Mỗi chỗ ở giữ riêng đồ đang bày (house.placed)
   và vị trí kéo thả (house.pos); đồ đã mua, cấp nhà, cúp và ảnh dùng chung. Khi Bun đời mới là loài khác,
   chỗ ở cũ được cất nguyên vẹn trong house.stash để quay lại sau. */
(function () {
  'use strict';
  const B = window.B, A = B.art;
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const current = () => (B.habitat ? B.habitat() : 'room');
  const habOf = (it) => (it && it.hab) || 'room';
  // Món này có thuộc chỗ ở hiện tại không (trang phục thì đi theo Bun ở mọi nơi)
  B.inHab = (it) => !it || B.WEAR_SLOTS.includes(it.slot) || habOf(it) === current();
  const NAMES = { room: 'căn phòng', terrarium: 'bể kính', forest: 'khu rừng' };
  // Chỗ ở đăng ký thêm từ homes.js (nhà lưới cho mèo, sân cỏ cho thỏ, chuồng gỗ cho nhím)
  const HABS = {};
  // Chỗ ở ngoài trời hoặc không có rèm: ánh sáng không đổi theo rèm kéo
  const OPEN = new Set(['forest']);

  /* ---------- Đồ riêng của từng chỗ ở ---------- */
  const ITEMS = [
    { id: 'tr_hide0', hab: 'terrarium', slot: 'bed', name: 'Hang khúc gỗ', price: 0, vb: '-150 -130 300 170', desc: 'Nửa khúc gỗ rỗng, chỗ trốn quen thuộc đầu tiên của trăn.' },
    { id: 'tr_hide1', hab: 'terrarium', slot: 'bed', name: 'Hang đá', price: 160, vb: '-160 -140 320 180', desc: 'Hang đá tối và kín, trăn thấy an toàn nhất.' },
    { id: 'tr_hide2', hab: 'terrarium', slot: 'bed', name: 'Hang gáo dừa', price: 110, vb: '-150 -130 300 170', desc: 'Gáo dừa khoét cửa tròn, giữ ẩm rất tốt.' },
    { id: 'tr_hide3', hab: 'terrarium', slot: 'bed', name: 'Hang rêu ẩm', price: 320, level: 3, vb: '-160 -150 320 190', desc: 'Hang đá phủ rêu, giữ ẩm cho những ngày lột da.' },
    { id: 'tr_sub0', hab: 'terrarium', slot: 'rug', name: 'Thảm rêu xanh', price: 0, desc: 'Một mảng rêu mềm và ẩm.' },
    { id: 'tr_sub1', hab: 'terrarium', slot: 'rug', name: 'Lớp lá khô', price: 90, desc: 'Lá khô xào xạc, trăn thích chui rúc bên dưới.' },
    { id: 'tr_sub2', hab: 'terrarium', slot: 'rug', name: 'Bãi sỏi suối', price: 140, desc: 'Sỏi tròn nhẵn, mát và dễ lau dọn.' },
    { id: 'tr_plant1', hab: 'terrarium', slot: 'plant', name: 'Dương xỉ tổ chim', price: 70, vb: '-100 -170 200 182', desc: 'Ưa ẩm, lá xanh mướt quanh năm.' },
    { id: 'tr_plant2', hab: 'terrarium', slot: 'plant', name: 'Lũa và trầu bà', price: 150, level: 2, vb: '-120 -220 240 232', desc: 'Khúc lũa có trầu bà leo quanh, chỗ trăn thích quấn.' },
    { id: 'tr_lamp1', hab: 'terrarium', slot: 'lamp', name: 'Đèn nấm phát sáng', price: 120, glow: 50, vb: '-70 -110 140 122', desc: 'Ánh sáng dịu để ngắm trăn ban đêm mà không làm phiền.' },
    { id: 'tr_wall1', hab: 'terrarium', slot: 'wall', name: 'Nhiệt ẩm kế', price: 60, desc: 'Xem nhiệt độ và độ ẩm trong bể mỗi ngày.' },
    { id: 'tr_wall2', hab: 'terrarium', slot: 'wall', name: 'Dây leo rủ', price: 90, desc: 'Dây leo rủ xuống từ vách đá.' },
    { id: 'toy_branch', hab: 'terrarium', slot: 'toy', name: 'Cành leo', price: 90, vb: '-110 -110 220 120', desc: 'Trăn hoàng gia thích trườn qua những cành thấp.' },
    { id: 'toy_tub', hab: 'terrarium', slot: 'toy', name: 'Bồn ngâm đá', price: 120, vb: '-90 -40 180 52', desc: 'Bồn nông để ngâm mình trước khi lột da.' },
    { id: 'fo_bed0', hab: 'forest', slot: 'bed', name: 'Chạc cây bạch đàn', price: 0, lift: 92, vb: '-150 -290 300 330', desc: 'Chạc ba vững chãi, chỗ ngủ yêu thích của koala.' },
    { id: 'fo_bed1', hab: 'forest', slot: 'bed', name: 'Võng lá', price: 180, lift: 44, vb: '-150 -150 300 190', desc: 'Võng đan bằng dây leo và lá to, đung đưa ru ngủ.' },
    { id: 'fo_bed2', hab: 'forest', slot: 'bed', name: 'Ổ cỏ dưới gốc cây', price: 120, lift: 0, vb: '-150 -90 300 130', desc: 'Ổ cỏ khô êm, cho những ngày lười trèo cây.' },
    { id: 'fo_bed3', hab: 'forest', slot: 'bed', name: 'Nhà gỗ trên cây', price: 420, level: 3, lift: 112, vb: '-160 -330 320 370', desc: 'Sàn gỗ nhỏ có mái lá trên chạc cây, ngủ ngon cả khi mưa.' },
    { id: 'fo_rug0', hab: 'forest', slot: 'rug', name: 'Bãi cỏ mềm', price: 0, desc: 'Cỏ non mềm như tấm thảm.' },
    { id: 'fo_rug1', hab: 'forest', slot: 'rug', name: 'Thảm cỏ ba lá', price: 100, desc: 'Biết đâu lại tìm được một chiếc cỏ bốn lá.' },
    { id: 'fo_rug2', hab: 'forest', slot: 'rug', name: 'Thảm hoa dại', price: 160, desc: 'Hoa dại đủ màu, ong bướm hay ghé qua.' },
    { id: 'fo_plant1', hab: 'forest', slot: 'plant', name: 'Bụi dương xỉ', price: 70, vb: '-120 -160 240 172', desc: 'Bụi dương xỉ rậm, mát rượi dưới tán cây.' },
    { id: 'fo_plant2', hab: 'forest', slot: 'plant', name: 'Cụm nấm rừng', price: 90, vb: '-80 -90 160 102', desc: 'Nấm mọc sau mưa, chỉ để ngắm thôi nha.' },
    { id: 'fo_lamp1', hab: 'forest', slot: 'lamp', name: 'Đèn lồng đom đóm', price: 150, glow: 150, vb: '-60 -200 120 212', desc: 'Lồng đèn có đom đóm bay lập lòe mỗi tối.' },
    { id: 'fo_wall1', hab: 'forest', slot: 'wall', name: 'Chuông gió tre', price: 80, desc: 'Gió thổi qua là leng keng.' },
    { id: 'fo_wall2', hab: 'forest', slot: 'wall', name: 'Tổ chim sẻ', price: 110, desc: 'Một gia đình chim sẻ nhỏ làm tổ trên cành.' },
    { id: 'fo_lights', hab: 'forest', slot: 'lights', name: 'Dây đèn đom đóm', price: 130, desc: 'Dây đèn nhỏ vắt qua tán cây, sáng lên khi trời tối.' },
    { id: 'toy_swing', hab: 'forest', slot: 'toy', name: 'Xích đu dây leo', price: 140, vb: '-70 -210 140 222', desc: 'Đu đưa chầm chậm, đúng nhịp của koala.' },
    { id: 'toy_leaves', hab: 'forest', slot: 'toy', name: 'Đống lá khô', price: 60, vb: '-80 -50 160 60', desc: 'Nhảy vào nghe lạo xạo vui tai.' },
  ];
  ITEMS.forEach((it) => { if (!B.ITEMS.some((x) => x.id === it.id)) B.ITEMS.push(it); });
  const STARTER = {
    room: { bed: 'bed0', rug: 'rug0', plant: null, lamp: null, wall: null, curtain: 'cur0', lights: null },
    terrarium: { bed: 'tr_hide0', rug: 'tr_sub0', plant: null, lamp: null, wall: null, curtain: null, lights: null },
    forest: { bed: 'fo_bed0', rug: 'fo_rug0', plant: null, lamp: null, wall: null, curtain: null, lights: null },
  };

  /* ---------- Chuyển chỗ ở khi Bun đổi loài ---------- */
  function ensure() {
    const S = B.S, h = S?.house;
    if (!h) return false;
    const want = current(), cur = h.hab || 'room';
    if (cur === want) return false;
    h.stash = h.stash || {};
    h.stash[cur] = { placed: { ...h.placed }, pos: { ...(h.pos || {}) } };
    const saved = h.stash[want], starter = STARTER[want];
    Object.values(starter).forEach((id) => { if (id && !h.owned.includes(id)) h.owned.push(id); });
    h.placed = saved ? { ...starter, ...saved.placed } : { ...starter };
    h.pos = saved ? { ...saved.pos } : {};
    delete h.stash[want];
    h.hab = want;
    if (B.store?.save) B.store.save();
    return true;
  }

  /* ---------- Cấp nhà: cùng giá, khác tên theo chỗ ở ---------- */
  const ROOM_HOUSE = B.HOUSE;
  const HOUSE_TEXT = {
    terrarium: [
      ['Bể kính nhỏ', 'Một bể kính ấm có hang trốn và đèn sưởi, nơi mọi thứ bắt đầu.'],
      ['Rêu và sỏi', 'Phủ rêu xanh lên vách đá, rải sỏi cuội dưới nền.'],
      ['Đèn sưởi lớn', 'Đèn sưởi rộng hơn, chỗ nằm sưởi ấm và sáng hơn.'],
      ['Đá sưởi ấm', 'Một phiến đá sưởi tỏa hơi ấm mỗi tối, Bun thích cuộn tròn bên cạnh.'],
      ['Thác nước nhỏ', 'Dòng thác nhỏ chảy xuống hồ, giữ cho bể luôn đủ ẩm.'],
    ],
    forest: [
      ['Khoảnh rừng nhỏ', 'Một khoảng rừng bạch đàn nhỏ, nơi mọi thứ bắt đầu.'],
      ['Rêu và đá cuội', 'Lối đi lát đá cuội, rêu phủ xanh những gốc cây.'],
      ['Khoảng trời rộng', 'Tỉa bớt tán lá để nắng rọi xuống nhiều hơn.'],
      ['Lửa trại nhỏ', 'Một đống lửa trại ấm áp mỗi tối, Bun thích nằm gần đó.'],
      ['Suối nhỏ', 'Một con suối nhỏ róc rách chảy ngang khu rừng.'],
    ],
  };
  Object.defineProperty(B, 'HOUSE', {
    configurable: true, enumerable: true,
    get() {
      const t = HOUSE_TEXT[current()];
      return t ? ROOM_HOUSE.map((h, i) => ({ ...h, name: t[i][0], desc: t[i][1] })) : ROOM_HOUSE;
    },
  });

  /* ---------- Vẽ đồ của bể kính ---------- */
  const shadow = (rx, ry, y) => `<ellipse cx="0" cy="${y || 0}" rx="${rx}" ry="${ry}" fill="#000" opacity=".13"/>`;
  const leaf = (x, y, rot, s, fill) => `<path d="M0,0 C-6,-8 -6,-20 0,-28 C6,-20 6,-8 0,0Z" fill="${fill}" transform="translate(${x},${y}) rotate(${rot}) scale(${s})"/>`;
  const rockShape = (x, y, rx, ry, c, rot) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" transform="rotate(${rot || 0} ${x} ${y})"/><ellipse cx="${x - rx * 0.2}" cy="${y - ry * 0.35}" rx="${rx * 0.5}" ry="${ry * 0.25}" fill="#fff" opacity=".12" transform="rotate(${rot || 0} ${x} ${y})"/>`;
  const moss = (x, y, w, seed) => { let s = ''; for (let i = 0; i < 6; i++) s += `<ellipse cx="${(x + (rnd(seed + i) - 0.5) * w).toFixed(1)}" cy="${(y + (rnd(seed + i + 9) - 0.5) * 8).toFixed(1)}" rx="${(8 + rnd(seed + i + 3) * 10).toFixed(1)}" ry="${(5 + rnd(seed + i + 5) * 4).toFixed(1)}" fill="${['#6F8F4C', '#7FA05A', '#5E7E42'][i % 3]}"/>`; return s; };
  // Cành cây: vỏ nâu đỏ (rừng koala) hoặc lũa gỗ nhạt (bể kính), có viền tối và vệt sáng
  const WOOD = { bark: ['#6A3423', '#8B4A2F', '#A8624A'], drift: ['#A48C70', '#CDB89E', '#E6D9C6'] };
  const wood = (d, w, kind) => {
    const c = WOOD[kind || 'bark'];
    return `<path d="${d}" stroke="${c[0]}" stroke-width="${w + 5}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${c[1]}" stroke-width="${w}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${c[2]}" stroke-width="${Math.max(2, w * 0.24).toFixed(1)}" fill="none" stroke-linecap="round" opacity=".75" transform="translate(-1,${(-w * 0.22).toFixed(1)})"/>`;
  };
  // Chùm lá bạch đàn: lá thuôn xanh tươi, thỉnh thoảng một lá vàng hoặc cam
  const GUM = ['#5E9A4A', '#7DB862', '#8CC46E', '#4E8A3E', '#6FAE56'];
  const gumLeaf = (x, y, rot, s, c) => `<path d="M0,0 C-7,-6 -8,-20 0,-30 C8,-20 7,-6 0,0Z" fill="${c}" transform="translate(${(+x).toFixed(1)},${(+y).toFixed(1)}) rotate(${(+rot).toFixed(0)}) scale(${(+s).toFixed(2)})"/>`;
  function gumLeaves(x, y, n, seed) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = rnd(seed + i) * 360, r = 6 + rnd(seed + i + 50) * 26, lx = x + Math.cos((a * Math.PI) / 180) * r, ly = y + Math.sin((a * Math.PI) / 180) * r * 0.8, t = rnd(seed + i + 90);
      const c = t < 0.06 ? '#E0A040' : t < 0.15 ? '#C9D66A' : GUM[i % GUM.length];
      s += gumLeaf(lx, ly, a + 90, 0.9 + rnd(seed + i + 130) * 0.5, c);
    }
    return s;
  }
  const BEDS = {
    tr_hide0: () => ({
      back: `<path d="M-128,6 C-128,-118 128,-118 128,6Z" fill="#6E4628"/><path d="M-104,8 C-104,-92 104,-92 104,8Z" fill="#2A1C14"/><path d="M-90,8 C-90,-60 90,-60 90,8Z" fill="#3A281C" opacity=".7"/>`,
      front: `<path d="M-122,10 C-122,-114 122,-114 122,10 L100,10 C100,-88 -100,-88 -100,10Z" fill="#C49058"/>
        <path d="M-114,8 C-114,-104 114,-104 114,8 M-107,8 C-107,-96 107,-96 107,8" stroke="#A87545" stroke-width="2.2" fill="none"/>
        <path d="M-122,10 C-122,-114 122,-114 122,10" stroke="#8A5E3A" stroke-width="4" fill="none"/>${moss(-60, -96, 50, 3)}${moss(40, -100, 40, 11)}`,
    }),
    // Hộp đá có cửa tròn, giống hang gắn vách trong bể thật
    tr_hide1: () => ({
      back: `<rect x="-118" y="-128" width="236" height="138" rx="22" fill="#2A1A12"/>`,
      front: `<path fill-rule="evenodd" d="M-122,10 L-122,-110 Q-122,-132 -100,-132 L100,-132 Q122,-132 122,-110 L122,10Z M-60,10 C-60,-72 60,-72 60,10Z" fill="#B39478"/>
        <rect x="-122" y="-132" width="244" height="20" rx="10" fill="#C7A98C"/>
        <path d="M-108,-96 q18,-6 34,2 M70,-100 q16,4 32,-2 M-110,-40 q12,6 24,0 M84,-30 q12,-6 24,2 M-20,-116 q16,-4 34,0" stroke="#8E6E52" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M-60,10 C-60,-72 60,-72 60,10" stroke="#8E6E52" stroke-width="5" fill="none"/>`,
    }),
    tr_hide2: () => {
      let fibre = '';
      for (let i = 0; i < 16; i++) { const a = Math.PI * (0.08 + 0.84 * (i / 15)), r = 104; fibre += `M${(-Math.cos(a) * r).toFixed(1)},${(-Math.sin(a) * r * 0.92 + 6).toFixed(1)} l${(rnd(i) * 10 - 5).toFixed(1)},${(8 + rnd(i + 3) * 8).toFixed(1)} `; }
      return {
        back: `<path d="M-100,8 C-100,-96 100,-96 100,8Z" fill="#2A1A10"/>`,
        front: `<path fill-rule="evenodd" d="M-112,10 C-112,-114 112,-114 112,10Z M-58,10 C-58,-66 58,-66 58,10Z" fill="#6B4A2E"/>
          <path d="${fibre}" stroke="#8A6440" stroke-width="2.4" stroke-linecap="round" fill="none"/>
          <path d="M-58,10 C-58,-66 58,-66 58,10" stroke="#E9D9BC" stroke-width="6" fill="none"/>`,
      };
    },
    tr_hide3: () => ({
      back: `<path d="M-96,10 C-100,-74 -40,-110 6,-106 C62,-102 100,-66 94,10Z" fill="#1C140F"/>`,
      front: `${rockShape(-112, -24, 46, 42, '#7C8A72', -8)}${rockShape(112, -20, 46, 38, '#71806A', 10)}${rockShape(-56, -92, 66, 30, '#86947A', -12)}${rockShape(50, -100, 72, 30, '#7A8870', 8)}
        ${moss(-80, -112, 70, 21)}${moss(40, -122, 80, 31)}${moss(-120, -50, 30, 41)}${moss(120, -46, 30, 51)}
        <path d="M-70,-110 q-4,30 2,52 M-40,-116 q4,24 -2,40 M70,-120 q-4,26 2,46" stroke="#5E7E42" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    }),
    // Chạc cây vỏ nâu đỏ, lá bạch đàn xanh tươi như ảnh rừng koala
    fo_bed0: () => ({
      back: `<path d="M-38,34 C-34,-20 -30,-62 -44,-96 L44,-96 C30,-62 34,-20 38,34Z" fill="#8B4A2F"/>
        <path d="M-24,24 C-20,-20 -28,-50 -22,-84 M2,30 C0,-10 6,-50 2,-90 M20,26 C16,-10 24,-40 18,-86" stroke="#6A3423" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M-30,20 C-28,-20 -30,-60 -36,-90" stroke="#A8624A" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
        ${wood('M-40,-92 C-70,-130 -96,-170 -108,-232', 30)}${wood('M40,-92 C70,-140 80,-190 104,-246', 28)}
        <path d="M-48,34 C-70,40 -88,36 -96,30 M48,34 C70,40 88,36 96,30" stroke="#7A3F28" stroke-width="10" fill="none" stroke-linecap="round"/>
        ${gumLeaves(-110, -240, 14, 50)}${gumLeaves(106, -256, 14, 70)}${gumLeaves(-84, -196, 6, 90)}${gumLeaves(84, -208, 6, 110)}
        <path d="M-40,-96 C-20,-104 20,-104 40,-96 C20,-86 -20,-86 -40,-96Z" fill="#7A3F28"/>`,
      front: `${wood('M-78,-84 C-46,-70 -8,-70 24,-80', 12)}${gumLeaves(-62, -86, 5, 130)}${gumLeaves(12, -86, 4, 150)}`,
    }),
    fo_bed1: () => ({
      back: `<path d="M-128,34 L-122,-120 M128,34 L122,-120" stroke="#8A6440" stroke-width="10" stroke-linecap="round"/>
        <path d="M-122,-96 C-70,-40 70,-40 122,-96" stroke="#6E8F4C" stroke-width="3" fill="none"/>
        ${leaf(-122, -124, -30, 1.4, '#7FA05A')}${leaf(-122, -124, 30, 1.2, '#6E8F4C')}${leaf(122, -124, 30, 1.4, '#7FA05A')}${leaf(122, -124, -30, 1.2, '#6E8F4C')}`,
      front: `<path d="M-122,-96 C-80,-30 80,-30 122,-96 C80,-50 -80,-50 -122,-96Z" fill="#8DAE66"/>
        <path d="M-100,-74 C-60,-40 60,-40 100,-74 M-80,-62 l0,14 M-40,-50 l0,16 M0,-46 l0,16 M40,-50 l0,16 M80,-62 l0,14" stroke="#6E8F4C" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
    }),
    fo_bed2: () => ({
      back: `<ellipse cx="0" cy="-6" rx="120" ry="34" fill="#B89A5E"/><ellipse cx="0" cy="-8" rx="96" ry="20" fill="#8A6E40"/>`,
      front: (() => { let s = `<path d="M-124,-6 C-124,22 124,22 124,-6 C100,10 -100,10 -124,-6Z" fill="#C9AD6E"/>`; for (let i = 0; i < 18; i++) { const x = -112 + i * 13; s += `<path d="M${x},${4 + (i % 3) * 3} q${6 - rnd(i) * 12},-14 ${rnd(i + 2) * 10 - 2},-24" stroke="#A88B52" stroke-width="2.2" fill="none" stroke-linecap="round"/>`; } return s; })(),
    }),
    fo_bed3: () => {
      const tree = BEDS.fo_bed0();
      return {
        back: tree.back.replace(/-96/g, '-116') + `<rect x="-96" y="-118" width="192" height="12" rx="4" fill="#A8774A"/><path d="M-90,-118 l0,-62 M90,-118 l0,-62" stroke="#8A6240" stroke-width="8" stroke-linecap="round"/>
          <path d="M-118,-176 L0,-236 L118,-176 C60,-186 -60,-186 -118,-176Z" fill="#7FA05A"/><path d="M-90,-186 l20,10 M-50,-200 l20,12 M0,-216 l0,14 M50,-200 l-20,12 M90,-186 l-20,10" stroke="#5E7E42" stroke-width="3" stroke-linecap="round"/>`,
        front: `<rect x="-100" y="-112" width="200" height="10" rx="4" fill="#8A6240"/><path d="M-80,-102 l-6,22 M80,-102 l6,22" stroke="#7A5535" stroke-width="6" stroke-linecap="round"/>`,
      };
    },
  };
  function rugArt(id, rx, ry) {
    let s = '';
    if (id === 'tr_sub0') {
      // Mảng rêu mép không đều, xanh rêu dịu để hợp với nền vỏ thông
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; s += `<ellipse cx="${(Math.cos(a) * rx * 0.72).toFixed(1)}" cy="${(Math.sin(a) * ry * 0.6).toFixed(1)}" rx="${(rx * (0.22 + rnd(i + 3200) * 0.12)).toFixed(1)}" ry="${(ry * (0.4 + rnd(i + 3230) * 0.2)).toFixed(1)}" fill="#4F6B38"/>`; }
      s += `<ellipse cx="0" cy="0" rx="${rx * 0.8}" ry="${ry * 0.75}" fill="#4F6B38"/>`;
      for (let i = 0; i < 30; i++) s += `<ellipse cx="${((rnd(i) - 0.5) * rx * 1.6).toFixed(1)}" cy="${((rnd(i + 30) - 0.5) * ry * 1.3).toFixed(1)}" rx="${(8 + rnd(i + 60) * 12).toFixed(1)}" ry="${(5 + rnd(i + 90) * 5).toFixed(1)}" fill="${['#5E7E42', '#6B8A4A', '#587A3E'][i % 3]}"/>`;
      return s;
    }
    if (id === 'tr_sub1') {
      s = `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#6E4A30" opacity=".85"/>`;
      for (let i = 0; i < 34; i++) s += leaf(((rnd(i) - 0.5) * rx * 1.7).toFixed(1), ((rnd(i + 40) - 0.2) * ry * 1.2 - ry * 0.3).toFixed(1), (rnd(i + 80) * 360).toFixed(0), (0.7 + rnd(i + 5) * 0.5).toFixed(2), ['#A8743E', '#C98E4A', '#8A5A32', '#D9A55A'][i % 4]);
      return s;
    }
    if (id === 'tr_sub2') {
      s = `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#A89C8C"/>`;
      for (let i = 0; i < 40; i++) s += `<ellipse cx="${((rnd(i) - 0.5) * rx * 1.75).toFixed(1)}" cy="${((rnd(i + 50) - 0.5) * ry * 1.5).toFixed(1)}" rx="${(6 + rnd(i + 7) * 9).toFixed(1)}" ry="${(4 + rnd(i + 9) * 5).toFixed(1)}" fill="${['#C9C0B4', '#B5ABA0', '#DCD5CB', '#9E958A'][i % 4]}"/>`;
      return s;
    }
    if (id === 'fo_rug0' || id === 'fo_rug1' || id === 'fo_rug2') {
      s = `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="${id === 'fo_rug1' ? '#6F9A52' : '#7FA65C'}"/>`;
      for (let i = 0; i < 40; i++) { const x = (rnd(i) - 0.5) * rx * 1.8, y = (rnd(i + 44) - 0.5) * ry * 1.6; if ((x * x) / (rx * rx) + (y * y) / (ry * ry) > 0.85) continue; s += `<path d="M${x.toFixed(1)},${y.toFixed(1)} l-3,-10 M${x.toFixed(1)},${y.toFixed(1)} l2,-12 M${x.toFixed(1)},${y.toFixed(1)} l6,-8" stroke="#5E8A44" stroke-width="2" stroke-linecap="round"/>`; }
      if (id === 'fo_rug1') for (let i = 0; i < 16; i++) { const x = ((rnd(i + 100) - 0.5) * rx * 1.5).toFixed(1), y = ((rnd(i + 130) - 0.5) * ry * 1.2).toFixed(1); s += `<g transform="translate(${x},${y})"><circle cx="-4" cy="-2" r="4.4" fill="#4E8A3E"/><circle cx="4" cy="-2" r="4.4" fill="#4E8A3E"/><circle cx="0" cy="-8" r="4.4" fill="#5A9A48"/></g>`; }
      if (id === 'fo_rug2') for (let i = 0; i < 20; i++) { const x = ((rnd(i + 200) - 0.5) * rx * 1.5).toFixed(1), y = ((rnd(i + 230) - 0.5) * ry * 1.2).toFixed(1), c = ['#F3B6C2', '#F6D36B', '#FFFFFF', '#B8A6E0', '#E58E84'][i % 5]; s += `<circle cx="${x}" cy="${y}" r="5" fill="${c}"/><circle cx="${x}" cy="${y}" r="2" fill="#F2C14E"/>`; }
      return s;
    }
    return null;
  }
  function plantArt(id) {
    if (id === 'tr_plant1') {
      let s = `${shadow(52, 8)}<ellipse cx="0" cy="-4" rx="34" ry="10" fill="#4A3424"/>`;
      [-62, -40, -18, 0, 18, 40, 62].forEach((r, i) => (s += `<path d="M0,-6 C-16,-50 -22,-110 -8,-150 C2,-110 10,-60 0,-6Z" fill="${i % 2 ? '#6FA052' : '#5E8E44'}" transform="rotate(${r})"/><path d="M0,-8 C-4,-60 -6,-110 -6,-140" stroke="#4E7A38" stroke-width="2" fill="none" transform="rotate(${r})"/>`));
      return s;
    }
    if (id === 'tr_plant2') {
      let s = `${shadow(80, 10)}${wood('M-60,-50 C-80,-80 -96,-100 -100,-130', 12, 'drift')}${wood('M-90,-2 C-60,-30 -50,-90 -10,-140 C20,-176 60,-190 92,-200', 18, 'drift')}${wood('M-20,-110 C10,-120 40,-112 60,-96', 10, 'drift')}`;
      const heart = (x, y, r, s2) => `<path d="M0,0 C-10,-6 -12,-18 -4,-22 C0,-24 2,-20 0,-17 C-2,-20 0,-24 4,-22 C12,-18 10,-6 0,0Z" fill="${['#6FAE52', '#86C064', '#5E9A44'][Math.abs(Math.round(x)) % 3]}" transform="translate(${x},${y}) rotate(${r}) scale(${s2})"/>`;
      [[-70, -40, -30], [-56, -78, 20], [-30, -112, -40], [-4, -142, 30], [28, -166, -20], [60, -186, 40], [-90, -112, -60], [20, -118, 60], [48, -100, -10]].forEach(([x, y, r], i) => (s += heart(x, y, r, 1.4 + (i % 3) * 0.2)));
      return s;
    }
    if (id === 'fo_plant1') {
      let s = `${shadow(70, 9)}`;
      [-70, -46, -22, 0, 22, 46, 70].forEach((r, i) => {
        let pinn = '';
        for (let k = 1; k < 9; k++) pinn += `<path d="M0,${-k * 15} l${-14 + k},-6 M0,${-k * 15} l${14 - k},-6" stroke="${i % 2 ? '#6FA052' : '#5E8E44'}" stroke-width="7" stroke-linecap="round"/>`;
        s += `<g transform="rotate(${r})"><path d="M0,0 C-2,-50 0,-100 2,-140" stroke="#4E7A38" stroke-width="3" fill="none"/>${pinn}</g>`;
      });
      return s;
    }
    if (id === 'fo_plant2') {
      const shroom = (x, s, cap) => `<g transform="translate(${x},0) scale(${s})"><rect x="-6" y="-34" width="12" height="34" rx="5" fill="#F4ECDD"/><path d="M-26,-30 C-26,-58 26,-58 26,-30Z" fill="${cap}"/><circle cx="-10" cy="-42" r="3.4" fill="#FFF6E6"/><circle cx="6" cy="-48" r="2.8" fill="#FFF6E6"/><circle cx="14" cy="-36" r="2.4" fill="#FFF6E6"/></g>`;
      return `${shadow(56, 8)}${shroom(-30, 1.2, '#D5503F')}${shroom(18, 0.9, '#C98E4A')}${shroom(44, 0.7, '#D5503F')}${shroom(-2, 0.6, '#B07A48')}`;
    }
    return null;
  }
  function lampArt(id) {
    if (id === 'tr_lamp1') {
      const m = (x, s) => `<g transform="translate(${x},0) scale(${s})"><path d="M-5,0 C-6,-20 -3,-36 0,-44 C3,-36 6,-20 5,0Z" fill="#E9E2D4"/><path class="bulb" d="M-24,-40 C-24,-66 24,-66 24,-40 C12,-34 -12,-34 -24,-40Z" fill="#9CF0D6"/></g>`;
      return `${shadow(46, 7)}${m(-22, 1.1)}${m(18, 0.85)}${m(-2, 0.65)}`;
    }
    if (id === 'fo_lamp1') {
      let flies = '';
      for (let i = 0; i < 6; i++) flies += `<circle class="bulb firefly-dot" cx="${(-12 + rnd(i) * 24).toFixed(1)}" cy="${(-118 - rnd(i + 5) * 34).toFixed(1)}" r="2.6" fill="#E9FF9A" style="animation-delay:${(-rnd(i + 9) * 2).toFixed(2)}s"/>`;
      return `${shadow(30, 6)}<path d="M0,0 L0,-170 Q0,-184 14,-184" stroke="#7A5535" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M14,-184 v8" stroke="#5A4232" stroke-width="2"/>
        <g transform="translate(14,0)"><rect x="-22" y="-176" width="44" height="64" rx="8" fill="#FFF8DE" opacity=".35" stroke="#7A5535" stroke-width="3"/><rect x="-24" y="-180" width="48" height="8" rx="3" fill="#7A5535"/><rect x="-24" y="-116" width="48" height="7" rx="3" fill="#7A5535"/>${flies}</g>`;
    }
    return null;
  }
  function wallArt(id) {
    if (id === 'tr_wall1')
      return `<circle cx="0" cy="0" r="40" fill="#5A5654"/><circle cx="0" cy="0" r="34" fill="#F6F1E6"/>
        <path d="M-24,10 A26,26 0 1 1 24,10" stroke="#E58E84" stroke-width="5" fill="none"/><path d="M-24,10 A26,26 0 0 1 -10,-22" stroke="#7FB2D8" stroke-width="5" fill="none"/>
        <path d="M0,0 L14,-18" stroke="#3A3A3A" stroke-width="3" stroke-linecap="round"/><circle r="4" fill="#3A3A3A"/>
        <text x="0" y="24" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="11" fill="#5A4A44">32°C · 60%</text>`;
    if (id === 'tr_wall2') {
      let s = '';
      [-50, -24, 4, 30, 54].forEach((x, i) => {
        const len = 70 + rnd(i) * 70;
        s += `<path d="M${x},-60 q${i % 2 ? 8 : -8},${len / 2} 0,${len}" stroke="#5E7E42" stroke-width="3" fill="none"/>`;
        for (let k = 1; k < len / 18; k++) s += leaf(x + (k % 2 ? 4 : -4), -60 + k * 18, k % 2 ? 50 : -50, 0.8, k % 2 ? '#6F9A52' : '#86B064');
      });
      return `<path d="M-70,-62 C-30,-70 30,-70 70,-62" stroke="#6E5240" stroke-width="10" stroke-linecap="round"/>${s}`;
    }
    if (id === 'fo_wall1') {
      let s = '<path d="M-44,-60 h88" stroke="#8A6240" stroke-width="6" stroke-linecap="round"/>';
      [-32, -16, 0, 16, 32].forEach((x, i) => { const len = 40 + (i % 3) * 18 + (i === 2 ? 14 : 0); s += `<path d="M${x},-58 v18" stroke="#6B4A32" stroke-width="1.5"/><rect x="${x - 5}" y="-40" width="10" height="${len}" rx="4" fill="${i % 2 ? '#C9B56A' : '#B8A458'}"/><path d="M${x - 5},${-40 + len * 0.4} h10" stroke="#8E7C3E" stroke-width="1.5"/>`; });
      return s + '<path d="M0,-58 v84" stroke="#6B4A32" stroke-width="1" opacity=".5"/><circle cx="0" cy="34" r="6" fill="#E58E84"/>';
    }
    if (id === 'fo_wall2')
      return `<path d="M-70,-30 C-30,-40 30,-40 70,-30" stroke="#C9C2B3" stroke-width="12" stroke-linecap="round"/>
        <path d="M-40,-30 C-40,4 40,4 40,-30Z" fill="#A8874E"/><path d="M-38,-26 C-20,-18 20,-18 38,-26 M-34,-16 C-14,-8 14,-8 34,-16" stroke="#8A6A38" stroke-width="2.5" fill="none"/>
        <ellipse cx="-8" cy="-32" rx="7" ry="5" fill="#E7F0F6"/><ellipse cx="6" cy="-33" rx="7" ry="5" fill="#DCE8F0"/>
        <g transform="translate(26,-46)"><ellipse cx="0" cy="0" rx="14" ry="11" fill="#9A7652"/><circle cx="10" cy="-8" r="8" fill="#9A7652"/><path d="M17,-9 l7,2 l-7,2Z" fill="#E8A13A"/><circle cx="12" cy="-10" r="1.6" fill="#2A201C"/><path d="M-12,2 l-10,4 l10,2Z" fill="#7A5A3C"/><ellipse cx="2" cy="4" rx="7" ry="5" fill="#E9DCC3"/></g>`;
    return null;
  }
  function toyArt(id) {
    if (id === 'toy_branch')
      return `${shadow(84, 8)}${wood('M-60,2 L-70,-14 M-20,2 L-16,-14', 8, 'drift')}${wood('M-96,0 C-60,-10 -20,-40 20,-70 C40,-84 60,-92 84,-98', 14, 'drift')}${wood('M-10,-46 C10,-40 30,-30 52,-34', 9, 'drift')}${wood('M40,-80 C46,-96 50,-104 62,-108', 7, 'drift')}
        <path d="M-6,-54 l8,-10 M-2,-50 l8,-10 M2,-46 l8,-10" stroke="#7A5A3C" stroke-width="2.6" stroke-linecap="round"/>`;
    if (id === 'toy_tub')
      return `${shadow(76, 9, 2)}<path d="M-74,-14 C-74,6 74,6 74,-14 L70,-2 C60,10 -60,10 -70,-2Z" fill="#7E766F"/><ellipse cx="0" cy="-14" rx="74" ry="16" fill="#9A928A"/><ellipse cx="0" cy="-14" rx="60" ry="11" fill="#9CCBDD"/><path d="M-30,-16 q10,-4 20,0 M10,-12 q10,-4 20,0" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`;
    if (id === 'toy_swing')
      return `${shadow(46, 6)}<path d="M-34,-200 L-30,-46 M34,-200 L30,-46" stroke="#6E8F4C" stroke-width="4"/>${leaf(-34, -150, -40, 1, '#7FA05A')}${leaf(34, -120, 40, 1, '#7FA05A')}${leaf(-32, -90, 30, 0.9, '#6E8F4C')}
        <rect x="-44" y="-48" width="88" height="12" rx="5" fill="#A8774A"/><path d="M-40,-42 h80" stroke="#8A6240" stroke-width="2"/>`;
    if (id === 'toy_leaves') {
      let s = `${shadow(70, 8)}<path d="M-70,0 C-60,-40 60,-40 70,0Z" fill="#B07A3E"/>`;
      for (let i = 0; i < 26; i++) s += leaf((-60 + rnd(i) * 120).toFixed(1), (-4 - rnd(i + 30) * 30).toFixed(1), (rnd(i + 60) * 360).toFixed(0), 0.8, ['#C98E4A', '#D9A55A', '#A8743E', '#E2B04A', '#C96F2E'][i % 5]);
      return s;
    }
    return null;
  }
  function firefliesString(W, y0) {
    let d = `M-10,${y0}`, dots = '';
    for (let x = -10, n = 0; x < W + 10; x += 170) {
      d += ` q85,40 170,0`;
      [0.25, 0.5, 0.75].forEach((f) => { dots += `<circle class="bulb" cx="${(x + 170 * f).toFixed(1)}" cy="${(y0 + 80 * f * (1 - f) + 6).toFixed(1)}" r="4" fill="#E9FF9A"/>`; n++; });
    }
    return `<path d="${d}" stroke="#5E7E42" stroke-width="2" fill="none"/>${dots}`;
  }
  // Bát ăn, bát nước theo loài: trăn có đĩa đá và khay mồi, koala có bó lá bạch đàn
  function bowlArt(kind, level) {
    const sp = B.species ? B.species().id : 'dog';
    if (sp === 'snake' || (sp === 'koala' && kind === 'water')) {
      if (kind === 'water') {
        // Đĩa nước bằng đá màu be, bo tròn, đủ nặng để không bị lật
        const w = level > 1 ? 32 : level > 0 ? 24 : 0;
        return `${shadow(44, 6)}<path d="M-44,-14 C-44,8 44,8 44,-14 L40,-2 C30,8 -30,8 -40,-2Z" fill="#B8AA8E"/><path d="M-44,-14 Q-44,-26 -30,-26 L30,-26 Q44,-26 44,-14 Q44,-2 30,-2 L-30,-2 Q-44,-2 -44,-14Z" fill="#D6CAB0"/>
          <path d="M-34,-14 Q-34,-21 -24,-21 L24,-21 Q34,-21 34,-14 Q34,-7 24,-7 L-24,-7 Q-34,-7 -34,-14Z" fill="#BFB094"/>${w ? `<ellipse cx="0" cy="-14" rx="${w}" ry="${(w * 0.2).toFixed(1)}" fill="#B5D7DF"/><path d="M-12,-15 q6,-3 12,0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".8"/>` : ''}`;
      }
      const prey = level > 0 ? `<ellipse cx="-2" cy="-14" rx="${level > 1 ? 16 : 11}" ry="${level > 1 ? 7 : 5}" fill="#B9B2AC"/><circle cx="${level > 1 ? 12 : 8}" cy="-16" r="${level > 1 ? 5 : 4}" fill="#C9C2BC"/><path d="M${level > 1 ? -18 : -13},-13 q-10,2 -14,-4" stroke="#C7A9A2" stroke-width="2" fill="none" stroke-linecap="round"/>` : '';
      return `${shadow(36, 5)}<ellipse cx="0" cy="-6" rx="36" ry="9" fill="#5E5A58"/><ellipse cx="0" cy="-8" rx="32" ry="7" fill="#77726E"/>${prey}`;
    }
    if (sp === 'koala' && kind === 'food') {
      const n = level > 1 ? 9 : level > 0 ? 5 : 0;
      let leaves = '';
      for (let i = 0; i < n; i++) leaves += leaf((-14 + rnd(i) * 28).toFixed(1), (-30 - rnd(i + 4) * 26).toFixed(1), (-60 + rnd(i + 8) * 120).toFixed(0), 1.2, ['#7FA08A', '#93B29A', '#6C8E78'][i % 3]);
      return `${shadow(30, 5)}<path d="M-6,-24 L-10,-58 M4,-24 L8,-62 M0,-24 L-2,-66" stroke="#8A6A4A" stroke-width="2.4" stroke-linecap="round"/>${leaves}<path d="M-22,-24 L22,-24 L18,0 C10,3 -10,3 -18,0Z" fill="#8E877F"/><ellipse cx="0" cy="-24" rx="22" ry="5" fill="#A39C94"/>`;
    }
    return null;
  }

  /* ---------- Gắn vào bộ vẽ chung ---------- */
  const base = { bed: A.bed, rug: A.rug, plant: A.plant, lamp: A.lamp, wall: A.wall, toy: A.toy, lights: A.lights, thumb: A.thumb, houseThumb: A.houseThumb, bowl: A.bowl };
  const habArt = (slot, id, ...args) => { const d = HABS[habOf(B.item(id))]; return d && d.art[slot] ? d.art[slot](id, ...args) : null; };
  A.bed = (id) => (BEDS[id] ? BEDS[id]() : habArt('bed', id) ?? base.bed(id));
  A.rug = (id, rx, ry) => rugArt(id, rx, ry) ?? habArt('rug', id, rx, ry) ?? base.rug(id, rx, ry);
  A.plant = (id) => plantArt(id) ?? habArt('plant', id) ?? base.plant(id);
  A.lamp = (id) => lampArt(id) ?? habArt('lamp', id) ?? base.lamp(id);
  A.wall = (id, outfit) => wallArt(id) ?? habArt('wall', id) ?? base.wall(id, outfit);
  A.toy = (id) => toyArt(id) ?? habArt('toy', id) ?? base.toy(id);
  A.lights = (W, y0) => (B.S?.house?.placed?.lights === 'fo_lights' ? firefliesString(W, y0) : base.lights(W, y0));
  A.bowl = (kind, level) => { const d = HABS[current()]; return bowlArt(kind, level) ?? (d && d.art.bowl ? d.art.bowl(kind, level) : null) ?? base.bowl(kind, level); };
  A.thumb = (item, outfit) => {
    if (!item || habOf(item) === 'room') return base.thumb(item, outfit);
    const hd = HABS[habOf(item)];
    if (hd) {
      const vbx = item.vb || { rug: '-130 -62 260 124', wall: '-76 -76 152 152' }[item.slot] || '-120 -150 240 170';
      if (item.slot === 'bed') { const b = hd.art.bed(item.id); return `<svg viewBox="${vbx}" aria-hidden="true">${b.back + b.front}</svg>`; }
      const inner = item.slot === 'rug' ? hd.art.rug(item.id, 112, 44) : hd.art[item.slot] ? hd.art[item.slot](item.id) : '';
      return `<svg viewBox="${vbx}" aria-hidden="true">${inner || ''}</svg>`;
    }
    const wrap = (vb, inner) => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
    if (item.slot === 'bed') { const b = BEDS[item.id](); return wrap(item.vb, b.back + b.front); }
    if (item.slot === 'rug') return wrap('-130 -62 260 124', rugArt(item.id, 112, 44));
    if (item.slot === 'plant') return wrap(item.vb, plantArt(item.id));
    if (item.slot === 'lamp') return wrap(item.vb, lampArt(item.id));
    if (item.slot === 'wall') return wrap('-76 -76 152 152', wallArt(item.id));
    if (item.slot === 'toy') return wrap(item.vb, toyArt(item.id));
    if (item.slot === 'lights') return wrap('0 50 340 70', firefliesString(340, 66));
    return '';
  };
  A.houseThumb = (lv, hab) => {
    const hb = hab || current();
    if (HABS[hb]) return HABS[hb].houseThumb(lv);
    if (hb === 'terrarium') {
      return `<svg viewBox="0 0 120 84" aria-hidden="true"><rect width="120" height="84" rx="8" fill="#8A5A40"/><rect y="0" width="120" height="10" fill="#1E1C1B"/>
        <rect x="10" y="22" width="30" height="22" rx="5" fill="#B08D6E"/><circle cx="25" cy="35" r="6" fill="#2A1A12"/><path d="M34,58 L44,30 M44,30 L36,16 M44,30 L54,18 M14,60 C40,48 70,44 104,30" stroke="#CDB89E" stroke-width="4" stroke-linecap="round" fill="none"/><rect y="58" width="120" height="26" fill="#7A4430"/>
        <path d="M50,10 Q60,2 70,10Z" fill="#1E1B1A"/><ellipse cx="60" cy="12" rx="${lv >= 3 ? 14 : 9}" ry="3" fill="#FFC46B"/><path d="M${lv >= 3 ? 46 : 51},12 L${lv >= 3 ? 74 : 69},12 L80,62 L40,62Z" fill="#FFD9A0" opacity=".25"/>
        ${lv >= 2 ? '<ellipse cx="20" cy="22" rx="10" ry="4" fill="#6F8F4C"/><ellipse cx="94" cy="16" rx="12" ry="4" fill="#7FA05A"/><circle cx="20" cy="70" r="3" fill="#B5ABA0"/><circle cx="96" cy="74" r="3" fill="#C9C0B4"/>' : ''}
        ${lv >= 4 ? '<ellipse cx="88" cy="62" rx="12" ry="5" fill="#C9543A"/><ellipse cx="88" cy="60" rx="7" ry="2.5" fill="#F2A03E"/>' : ''}
        ${lv >= 5 ? '<rect x="12" y="18" width="7" height="42" fill="#A9D4E4" opacity=".8"/><ellipse cx="16" cy="62" rx="12" ry="4" fill="#A9D4E4"/>' : ''}
        <path d="M60,64 c-10,-2 -14,-10 -6,-12 c10,-2 16,6 10,10" stroke="#6B4A2E" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
    }
    if (hb === 'forest') {
      return `<svg viewBox="0 0 120 84" aria-hidden="true"><rect width="120" height="84" rx="8" fill="#2F5532"/>
        <ellipse cx="60" cy="24" rx="${lv >= 3 ? 34 : 24}" ry="18" fill="#BFE0F2"/><rect y="56" width="120" height="28" fill="#6E9A52"/>
        <rect x="16" y="0" width="10" height="58" fill="#8B4A2F"/><rect x="92" y="0" width="12" height="58" fill="#7A3F28"/>
        <circle cx="10" cy="6" r="16" fill="#4E8A3E"/><circle cx="110" cy="8" r="18" fill="#3F7A3A"/>
        ${lv >= 2 ? '<ellipse cx="40" cy="70" rx="6" ry="3" fill="#C9C2B4"/><ellipse cx="56" cy="74" rx="6" ry="3" fill="#C9C2B4"/><ellipse cx="72" cy="70" rx="6" ry="3" fill="#C9C2B4"/>' : ''}
        ${lv >= 4 ? '<path d="M80,64 l8,-10 l8,10Z" fill="#F2A03E"/><path d="M76,66 h24" stroke="#7A5535" stroke-width="3"/>' : ''}
        ${lv >= 5 ? '<path d="M0,60 q30,-4 60,0 t60,0" stroke="#A9D4E4" stroke-width="5" fill="none"/>' : ''}</svg>`;
    }
    return base.houseThumb(lv);
  };

  /* ---------- Bố cục theo chỗ ở ---------- */
  function layout(L, hab) {
    const hb = hab || current(), W = L.W;
    L.hab = hb;
    if (HABS[hb]) HABS[hb].layout(L);
    else if (hb === 'terrarium') {
      const ww = L.lvl >= 3 ? 210 : 160;
      L.win = { cx: Math.round(W * 0.43), w: ww, top: L.top + 40, bot: L.top + 118 };
      L.desk = { x: 26, w: 226, top: 430 };
      L.deskLamp = { x: 26 + 56, y: 430 - 22 };
      L.jar = { x: 26 + 226 - 16, y: 430 - 18 };
      L.shelf = { cx: Math.round(W * 0.705), w: 190, y: 330 };
      L.door = { x: W - 196, w: 144, top: 372 };
      L.toys.toy_branch = { x: Math.round(W * 0.6), y: 706 };
      L.toys.toy_tub = { x: Math.round(W * 0.27), y: 762 };
      L.rug.rx = Math.min(190, L.rug.rx); L.rug.ry = 46; // mảng nền nhỏ hơn thảm trong phòng
      L.fire = { x: L.shelf.cx, y: 512 }; // đá sưởi dưới kệ vỏ bần
    } else if (hb === 'forest') {
      const ww = L.lvl >= 3 ? 440 : 330;
      L.win = { cx: Math.round(W * 0.45), w: ww, top: Math.min(150, L.top + 40), bot: 372 };
      L.desk = { x: 30, w: 214, top: 468 };
      L.deskLamp = { x: 30 + 46, y: 468 - 36 };
      L.jar = { x: 30 + 214 - 30, y: 468 - 18 };
      L.shelf = { cx: Math.round(W * 0.69), w: 220, y: 312 };
      L.door = { x: W - 186, w: 144, top: 388 };
      L.toys.toy_swing = { x: Math.round(W * 0.6), y: 690 };
      L.toys.toy_leaves = { x: Math.round(W * 0.29), y: 770 };
      L.fire = { x: Math.round(W * 0.37), y: 574 };
    }
    L.win.x1 = L.win.cx - L.win.w / 2; L.win.x2 = L.win.cx + L.win.w / 2;
  }

  /* ---------- Bể kính ---------- */
  function trophiesAndWall(L) {
    const S = B.S, cx = L.shelf.cx, w = L.shelf.w, y = L.shelf.y;
    let s = '';
    S.house.trophies.forEach((id, i) => (s += `<g transform="translate(${cx - w / 2 + 22 + i * 30},${y})">${A.trophy(id)}</g>`));
    const wid = (B.scene.placed ? B.scene.placed() : S.house.placed).wall;
    if (wid) s += `<g transform="translate(${cx},${y - 128})"><g id="wallArt">${A.wall(wid, S.bun.outfit)}</g></g>`;
    return s;
  }
  function portraitsAndRest(L, tint) {
    const d = L.door;
    let s = '';
    if (B.rest?.activeAt(B.now()))
      s += `<g transform="translate(${d.x + d.w / 2 + 6},${d.top - 40}) rotate(-4)" font-family="Quicksand, sans-serif" font-weight="700" font-size="11" fill="#6B4A32" text-anchor="middle"><rect x="-38" y="-24" width="76" height="48" rx="3" fill="#FFF8E6"/><circle cx="0" cy="-18" r="3" fill="#D5503F"/><text x="0" y="0">Bà đang</text><text x="0" y="14">trông Bun</text></g>`;
    B.S.generations.slice(-3).forEach((g, i) => {
      s += `<g transform="translate(${d.x - 44},${d.top - 150 + i * 62})"><circle r="25" fill="${tint}"/><circle r="20" fill="#F3E6CC"/><g transform="translate(0,5) scale(.3)" class="bun static" data-species="${g.species || 'dog'}" data-eyes="open" data-mouth="calm">${A.head(g.outfit, g.species || 'dog')}</g></g>`;
    });
    return s;
  }
  // Vách đá 3D màu đất nung: từng lớp phiến đá có gờ sáng ở mép trên (vẽ từ trên xuống để lớp dưới đè lên lớp trên)
  function slabs(T, W, yEnd, seed) {
    const cols = ['#9C6C50', '#8E5F45', '#A67658', '#87583F', '#946449'];
    let s = '', n = seed;
    for (let y = T - 60; y < yEnd; y += 62) {
      for (let x = -50 + (n % 3) * 34; x < W + 60; n++) {
        const w = 110 + rnd(n) * 130, h = 70 + rnd(n + 3) * 16, j = (rnd(n + 5) - 0.5) * 10, c = cols[n % cols.length];
        s += `<path d="M${x.toFixed(1)},${(y + h).toFixed(1)} L${(x + 3).toFixed(1)},${(y + 14 + j).toFixed(1)} Q${(x + w * 0.2).toFixed(1)},${(y + j - 4).toFixed(1)} ${(x + w * 0.45).toFixed(1)},${(y + 6).toFixed(1)} T${(x + w - 5).toFixed(1)},${(y + 4 - j).toFixed(1)} L${(x + w).toFixed(1)},${(y + h).toFixed(1)}Z" fill="${c}"/>`;
        s += `<path d="M${(x + 8).toFixed(1)},${(y + 13 + j).toFixed(1)} Q${(x + w * 0.3).toFixed(1)},${(y + j + 1).toFixed(1)} ${(x + w * 0.55).toFixed(1)},${(y + 9).toFixed(1)} T${(x + w - 10).toFixed(1)},${(y + 8 - j).toFixed(1)}" stroke="#C49473" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>`;
        if (rnd(n + 9) < 0.45) s += `<path d="M${(x + w * 0.35).toFixed(1)},${(y + 22).toFixed(1)} l8,14 l-6,12" stroke="#6A4230" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/>`;
        x += w - 6;
      }
    }
    return s;
  }
  // Hộp đá có cửa tròn gắn trên vách (như hang trong ảnh bể kính)
  const caveBox = (cx, y, w, h) => `<rect x="${cx - w / 2}" y="${y + 6}" width="${w}" height="${h}" rx="18" fill="#000" opacity=".18"/><rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="18" fill="#B08D6E"/>
    <rect x="${cx - w / 2}" y="${y}" width="${w}" height="18" rx="9" fill="#C4A384"/><circle cx="${cx}" cy="${y + h * 0.58}" r="${(h * 0.3).toFixed(1)}" fill="#2A1A12"/><circle cx="${cx}" cy="${y + h * 0.58}" r="${(h * 0.3).toFixed(1)}" fill="none" stroke="#8E6E52" stroke-width="4"/>
    <path d="M${cx - w / 2 + 12},${y + h - 12} q20,-6 40,0 M${cx + w / 2 - 50},${y + 30} q16,4 30,-2" stroke="#8E6E52" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  // Trầu bà rủ từ góc trên
  function pothos(x0, y0, lens, seed) {
    let s = '';
    lens.forEach((len, i) => {
      const x = x0 + i * 26, sway = i % 2 ? 14 : -10;
      s += `<path d="M${x},${y0} q${sway},${len / 2} ${sway / 2},${len}" stroke="#4E7A38" stroke-width="2.4" fill="none"/>`;
      for (let k = 0; k * 22 < len; k++) {
        const t = (k * 22) / len, px = x + sway * 2 * t * (1 - t) + (sway / 2) * t * t, py = y0 + k * 22;
        s += `<path d="M0,0 C-10,-6 -12,-18 -4,-22 C0,-24 2,-20 0,-17 C-2,-20 0,-24 4,-22 C12,-18 10,-6 0,0Z" fill="${['#6FAE52', '#86C064', '#5E9A44', '#9CCB70'][(k + i + seed) % 4]}" transform="translate(${px.toFixed(1)},${(py + 22).toFixed(1)}) rotate(${k % 2 ? 150 : 210}) scale(1.25)"/>`;
      }
    });
    return s;
  }
  function terrariumBG(L) {
    const W = L.W, T = L.top, lvl = L.lvl, w = L.win, cx = w.cx, d = L.door, k = L.desk, sh = L.shelf;
    const rock = ['#9C6C50', '#8E5F45', '#A67658', '#87583F'];
    // Vỏ thông: mảnh to nhỏ, xoay lệch, màu gần nhau để nhìn như một lớp nền chứ không thành chấm bi
    let chips = '';
    for (let i = 0; i < 24; i++) {
      // Lưới 6×4 có xê dịch ngẫu nhiên để các mảnh trải đều, không dồn thành sọc
      const cw = 9 + rnd(i * 7 + 11) * 12, ch = 4 + rnd(i * 5 + 3) * 4, x = (i % 6) * 20 + rnd(i * 11 + 17) * 12, y = Math.floor(i / 6) * 20 + rnd(i * 13 + 29) * 12;
      chips += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" rx="${(ch / 2).toFixed(1)}" fill="${['#8A4C31', '#6E3A24', '#94563A', '#7E4429', '#9C6042'][(i * 3) % 5]}" transform="rotate(${(rnd(i * 17 + 41) * 180).toFixed(0)} ${(x + cw / 2).toFixed(1)} ${(y + ch / 2).toFixed(1)})"/>`;
    }
    let s = `<defs><pattern id="tkSub" width="120" height="80" patternUnits="userSpaceOnUse"><rect width="120" height="80" fill="#7A4430"/>${chips}</pattern>
      <pattern id="tkCage" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0,4.5 h9 M4.5,0 v9" stroke="#7A7672" stroke-width="1.2"/></pattern>
      <linearGradient id="tkShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A140A" stop-opacity=".42"/><stop offset=".28" stop-color="#2A140A" stop-opacity="0"/></linearGradient>
      <linearGradient id="tkTopShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A140A" stop-opacity=".45"/><stop offset="1" stop-color="#2A140A" stop-opacity="0"/></linearGradient></defs>
      <rect x="0" y="${T - 40}" width="${W}" height="${600 - T}" fill="#8A5A40"/>${slabs(T, W, 540, 10)}`;
    if (lvl >= 2) for (let i = 0; i < 14; i++) s += moss(rnd(i + 300) * W, T + 90 + rnd(i + 330) * (470 - T), 44, 400 + i * 10);
    if (lvl >= 5) {
      const fx = Math.round(W * 0.57);
      s += `<rect x="${fx - 26}" y="${T + 60}" width="52" height="${540 - T - 60}" fill="#8EC3D8" opacity=".85"/><g class="fall-water">${[0, 1, 2, 3].map((i) => `<path d="M${fx - 18 + i * 12},${T + 60} V540" stroke="#E6F4FA" stroke-width="3" stroke-dasharray="14 18" opacity=".8"/>`).join('')}</g>
        ${rockShape(fx, T + 64, 60, 22, '#87583F', 0)}`;
    }
    s += `<rect x="0" y="${T + 40}" width="${W}" height="120" fill="url(#tkTopShade)"/>`;
    // Hang tròn gắn vách bên trái và hộp đá làm kệ cúp bên phải
    s += caveBox(Math.round(W * 0.19), 262, 150, 112) + caveBox(sh.cx, sh.y, sh.w, 122);
    // Lũa gỗ nhạt bắc chéo và cành chạc chữ Y ở giữa
    s += wood(`M${W * 0.31},548 C${W * 0.32},470 ${W * 0.33},420 ${W * 0.35},362`, 24, 'drift') + wood(`M${W * 0.35},368 C${W * 0.33},320 ${W * 0.3},282 ${W * 0.27},238`, 17, 'drift') + wood(`M${W * 0.35},368 C${W * 0.38},326 ${W * 0.41},304 ${W * 0.45},268`, 14, 'drift');
    s += wood(`M${W * 0.1},556 C${W * 0.24},506 ${W * 0.5},476 ${W * 0.76},396`, 26, 'drift') + wood(`M${W * 0.58},452 C${W * 0.62},420 ${W * 0.64},392 ${W * 0.62},362`, 12, 'drift');
    s += `<path d="M${W * 0.31 - 12},${490} l24,-6 M${W * 0.31 - 12},${497} l24,-6" stroke="#7A5A3C" stroke-width="3" stroke-linecap="round"/>`;
    // Hang (cửa ra vào của bể) ở bên phải
    s += `${rockShape(d.x + d.w / 2, d.top + 12, d.w * 0.8, 72, '#87583F', 0)}<path d="M${d.x},545 L${d.x},${d.top + 60} C${d.x},${d.top - 8} ${d.x + d.w},${d.top - 8} ${d.x + d.w},${d.top + 60} L${d.x + d.w},545Z" fill="#24140C"/>
      <path d="M${d.x + 20},545 L${d.x + 20},${d.top + 70} C${d.x + 20},${d.top + 20} ${d.x + d.w - 20},${d.top + 20} ${d.x + d.w - 20},${d.top + 70} L${d.x + d.w - 20},545Z" fill="#140A06"/>
      ${rockShape(d.x - 6, 520, 30, 26, rock[0], -10)}${rockShape(d.x + d.w + 6, 516, 32, 28, rock[3], 10)}`;
    s += B.photos ? B.photos.svg(L) : '';
    // Gờ đá bên trái: hũ sao của ngày và đèn ngủ nhỏ
    s += `<g id="desk"><path d="M${k.x + 18},545 L${k.x + 30},${k.top + 10} L${k.x + k.w - 30},${k.top + 10} L${k.x + k.w - 12},545Z" fill="#87583F"/>
      ${rockShape(k.x + 50, 500, 40, 34, rock[1], 0)}${rockShape(k.x + k.w - 50, 492, 44, 38, rock[3], 0)}
      <rect x="${k.x}" y="${k.top}" width="${k.w}" height="18" rx="9" fill="#B08D6E"/><rect x="${k.x + 8}" y="${k.top + 2}" width="${k.w - 16}" height="4" rx="2" fill="#fff" opacity=".18"/>
      <g transform="translate(${L.deskLamp.x},${k.top})"><rect x="-10" y="-8" width="20" height="8" rx="3" fill="#4A4542"/><ellipse class="desk-bulb" cx="0" cy="-14" rx="10" ry="8" fill="#D9CBB0"/></g>
      <g transform="translate(${L.jar.x},${k.top})"><rect x="-13" y="-38" width="26" height="38" rx="8" fill="#EAF2EE" opacity=".75" stroke="#B8C7BF" stroke-width="1.5"/><rect x="-10" y="-43" width="20" height="7" rx="3" fill="#C89B66"/><g id="jarStars"></g></g></g>`;
    if (lvl >= 4) s += `${rockShape(sh.cx, 522, 72, 24, '#7A5A48', 0)}<g id="fire" transform="translate(${sh.cx},514)"><ellipse class="flame f1" cx="0" cy="-6" rx="54" ry="12" fill="#E0703A" opacity=".75"/><ellipse class="flame f2" cx="0" cy="-8" rx="30" ry="6" fill="#FFC46B" opacity=".9"/></g>`;
    s += trophiesAndWall(L);
    s += pothos(24, T + 42, [170, 250, 140, 200], 0);
    // Khung đen phía trên với dải đèn LED, đèn sưởi trong lồng lưới
    let leds = '';
    for (let x = Math.round(W * 0.05), i = 0; x < W * 0.95; x += 13, i++) leds += `<circle class="led" cx="${x}" cy="${T + 40}" r="2.4" fill="${['#FFFFFF', '#F7B6E8', '#C9A6FF', '#FFE9F6'][i % 4]}"/>`;
    s += `<rect x="0" y="${T - 40}" width="${W}" height="80" fill="#1E1C1B"/><rect x="0" y="${T + 30}" width="${W}" height="16" fill="#2B2826"/>${leds}
      <rect class="uvb" x="${cx + w.w / 2 + 40}" y="${T + 48}" width="${Math.max(80, Math.min(300, W - cx - w.w / 2 - 260))}" height="10" rx="5" fill="#C7CCD2"/>
      <path d="M${cx - w.w / 2 + 14},${T + 104} C${cx - w.w / 2 + 14},${T + 40} ${cx + w.w / 2 - 14},${T + 40} ${cx + w.w / 2 - 14},${T + 104}Z" fill="#3A3634"/>
      <path d="M${cx - w.w / 2 + 14},${T + 104} C${cx - w.w / 2 + 14},${T + 40} ${cx + w.w / 2 - 14},${T + 40} ${cx + w.w / 2 - 14},${T + 104}Z" fill="url(#tkCage)"/>
      <ellipse cx="${cx}" cy="${T + 104}" rx="${w.w / 2 - 14}" ry="10" fill="#55504C"/><ellipse class="heat-bulb" cx="${cx}" cy="${T + 104}" rx="${w.w / 4}" ry="7" fill="#8A7A6A"/>
      ${rockShape(cx, 604, w.w * 0.62, 20, '#A89A88', 0)}<ellipse cx="${cx}" cy="598" rx="${w.w * 0.5}" ry="10" fill="#BCAE9C"/>`;
    // Nền vỏ thông nâu đỏ
    s += `<rect x="0" y="540" width="${W}" height="${L.bottom - 536}" fill="url(#tkSub)"/><rect x="0" y="540" width="${W}" height="260" fill="url(#tkShade)"/>`;
    for (let i = 0; i < 26; i++) s += rockShape((rnd(i + 500) * W).toFixed(1), (540 + rnd(i + 540) * 10).toFixed(1), (10 + rnd(i + 580) * 22).toFixed(1), (6 + rnd(i + 620) * 6).toFixed(1), rock[i % rock.length], 0);
    if (lvl >= 2) for (let i = 0; i < 18; i++) s += `<ellipse cx="${(rnd(i + 700) * W).toFixed(1)}" cy="${(600 + rnd(i + 740) * 190).toFixed(1)}" rx="${(4 + rnd(i + 760) * 6).toFixed(1)}" ry="${(3 + rnd(i + 780) * 3).toFixed(1)}" fill="${['#C9B9A0', '#B5A68E', '#DCCDB5'][i % 3]}"/>`;
    if (lvl >= 5) { const fx = Math.round(W * 0.57); s += `<ellipse cx="${fx}" cy="556" rx="96" ry="18" fill="#6E9FB4"/><ellipse cx="${fx}" cy="554" rx="76" ry="11" fill="#A9D4E4"/><path d="M${fx - 30},554 q10,-4 20,0 M${fx + 8},557 q10,-4 20,0" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`; }
    s += portraitsAndRest(L, '#87583F');
    // Khung kính hai bên
    s += `<rect x="0" y="${T - 40}" width="12" height="${L.bottom - T + 40}" fill="#1E1C1B"/><rect x="${W - 12}" y="${T - 40}" width="12" height="${L.bottom - T + 40}" fill="#1E1C1B"/>`;
    return s;
  }
  // Kính phía trước: vài vệt phản chiếu và đường ghép giữa hai tấm kính trượt
  function terrariumFront(L) {
    const W = L.W, T = L.top;
    return `<g id="glassFront" pointer-events="none"><path d="M${W * 0.06},${T + 46} L${W * 0.13},${T + 46} L${W * 0.05},${L.bottom} L${W * -0.02},${L.bottom}Z" fill="#fff" opacity=".05"/>
      <path d="M${W * 0.15},${T + 46} L${W * 0.17},${T + 46} L${W * 0.09},${L.bottom} L${W * 0.07},${L.bottom}Z" fill="#fff" opacity=".05"/>
      <rect x="${(W * 0.385).toFixed(1)}" y="${T + 46}" width="3" height="${L.bottom - T}" fill="#fff" opacity=".16"/><rect x="${(W * 0.385 + 3).toFixed(1)}" y="${T + 46}" width="1.5" height="${L.bottom - T}" fill="#000" opacity=".12"/>
      <path d="M${W * 0.9},${T + 46} L${W * 0.94},${T + 46} L${W * 0.88},${L.bottom} L${W * 0.84},${L.bottom}Z" fill="#fff" opacity=".035"/></g>`;
  }

  /* ---------- Khu rừng nhỏ (theo ảnh rừng koala: thân nâu đỏ, lá bạch đàn xanh tươi, tán rừng nhiều lớp) ---------- */
  function trunk(x, w, top, seed) {
    let g = '';
    for (let i = 0; i < 5; i++) { const gx = x - w * 0.32 + (i * w * 0.64) / 4; g += `<path d="M${gx.toFixed(1)},544 C${(gx + (rnd(seed + i) - 0.5) * 8).toFixed(1)},420 ${(gx + (rnd(seed + i + 9) - 0.5) * 8).toFixed(1)},${top + 120} ${gx.toFixed(1)},${top}" stroke="#6A3423" stroke-width="2.4" fill="none" opacity=".75"/>`; }
    return `<path d="M${x - w / 2},548 C${x - w / 2 + 4},420 ${x - w / 2 - 4},${top + 100} ${x - w / 2 + 6},${top} L${x + w / 2 - 6},${top} C${x + w / 2 + 4},${top + 100} ${x + w / 2 - 4},420 ${x + w / 2},548Z" fill="#8B4A2F"/>
      <path d="M${x - w / 2 + 6},544 C${x - w / 2 + 8},420 ${x - w / 2 + 2},${top + 100} ${x - w / 2 + 10},${top}" stroke="#A8624A" stroke-width="${(w * 0.18).toFixed(1)}" fill="none" opacity=".6"/>${g}
      <path d="M${x - w / 2},548 C${x - w / 2 - 14},556 ${x - w / 2 - 26},554 ${x - w / 2 - 30},550 M${x + w / 2},548 C${x + w / 2 + 14},556 ${x + w / 2 + 26},554 ${x + w / 2 + 30},550" stroke="#7A3F28" stroke-width="8" fill="none" stroke-linecap="round"/>`;
  }
  // Lá cọ phía xa (tán rừng nhiệt đới phía sau như ảnh)
  function palm(x, y, s, rot, c) {
    let leaflets = '';
    for (let i = 1; i < 10; i++) leaflets += `<path d="M${i * 14},${-i * 3} l${8 - i * 0.4},${18 - i} M${i * 14},${-i * 3} l${6 - i * 0.3},${-16 + i}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
    return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${s})" class="dim" data-c="${c}"><path d="M0,0 Q70,-26 136,-24" stroke="${c}" stroke-width="3" fill="none"/>${leaflets}</g>`;
  }
  function forestBG(L) {
    const W = L.W, T = L.top, lvl = L.lvl, w = L.win, d = L.door, k = L.desk, sh = L.shelf, h = w.bot - w.top;
    const se = B.scene?.season ? B.scene.season() : 'summer';
    let stars = '', rain = '', clouds = '';
    for (let i = 0; i < 22; i++) stars += `<circle class="star" cx="${(w.x1 + rnd(i) * w.w).toFixed(1)}" cy="${(w.top + rnd(i + 40) * h * 0.7).toFixed(1)}" r="${(0.8 + rnd(i + 80) * 1.3).toFixed(1)}" fill="#fff" style="animation-delay:${(rnd(i + 99) * 4).toFixed(1)}s"/>`;
    for (let i = 0; i < 36; i++) rain += `<path class="drop" d="M${(w.x1 - 10 + rnd(i + 200) * (w.w + 40)).toFixed(1)},${w.top - 30} l-7,26" style="animation-delay:${(-rnd(i + 240) * 1.2).toFixed(2)}s;animation-duration:${(0.55 + rnd(i + 280) * 0.4).toFixed(2)}s"/>`;
    clouds = `<g class="cloud c1"><ellipse cx="${w.x1 + 70}" cy="${w.top + 60}" rx="44" ry="14" class="dim" data-c="#FFFFFF" fill="#fff"/><ellipse cx="${w.x1 + 100}" cy="${w.top + 50}" rx="28" ry="13" class="dim" data-c="#FFFFFF" fill="#fff"/></g>
      <g class="cloud c2"><ellipse cx="${w.x1 + w.w * 0.7}" cy="${w.top + 100}" rx="36" ry="12" class="dim" data-c="#FFFFFF" fill="#fff"/><ellipse cx="${w.x1 + w.w * 0.7 - 24}" cy="${w.top + 92}" rx="22" ry="11" class="dim" data-c="#FFFFFF" fill="#fff"/></g>`;
    let s = `<defs><linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1"><stop id="skyTop" offset="0" stop-color="#8EC3EA"/><stop id="skyBot" offset="1" stop-color="#DDF0F7"/></linearGradient>
      <clipPath id="gapClip"><ellipse cx="${w.cx}" cy="${(w.top + w.bot) / 2}" rx="${w.w / 2 + 40}" ry="${h / 2 + 50}"/></clipPath>
      <linearGradient id="grassG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5E8A44"/><stop offset="1" stop-color="#78A458"/></linearGradient>
      <linearGradient id="fogG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E3F0D8" stop-opacity="0"/><stop offset="1" stop-color="#E3F0D8" stop-opacity=".28"/></linearGradient></defs>
      <rect x="0" y="${T - 40}" width="${W}" height="${600 - T}" fill="#2F5532"/>
      <g clip-path="url(#gapClip)"><rect x="${w.x1 - 60}" y="${w.top - 60}" width="${w.w + 120}" height="${h + 120}" fill="url(#skyGrad)"/>
        <g id="stars">${stars}</g><circle id="sun" r="24" fill="#FFEFB0"/>
        <g id="moon"><circle r="16" fill="#F6F1DC"/><circle cx="-4" cy="-3" r="3" fill="#E4DEC4"/><circle cx="5" cy="4" r="2" fill="#E4DEC4"/></g>
        <g id="clouds">${clouds}</g>
        <rect id="overcast" x="${w.x1 - 60}" y="${w.top - 60}" width="${w.w + 120}" height="${h + 120}" fill="#93A0AE" opacity="0"/>
        <g id="rain" style="display:none">${rain}</g></g>`;
    // Rừng xa: các lớp tán xanh đậm, thân cây mảnh và lá cọ
    for (let i = 0; i < 9; i++) s += `<rect class="dim" data-c="#6E7A5E" fill="#6E7A5E" x="${(rnd(i + 880) * W).toFixed(1)}" y="${T}" width="${(6 + rnd(i + 890) * 8).toFixed(1)}" height="${540 - T}" opacity=".7"/>`;
    for (let i = 0, x = -40; x < W + 60; i++) { const r = 50 + rnd(i + 900) * 40; s += `<circle class="dim" data-c="#3E6A3E" fill="#3E6A3E" cx="${x.toFixed(1)}" cy="${(470 - rnd(i + 930) * 70).toFixed(1)}" r="${r.toFixed(1)}"/>`; x += r * 1.2; }
    for (let i = 0; i < 8; i++) s += palm((rnd(i + 940) * W).toFixed(0), (380 + rnd(i + 950) * 100).toFixed(0), (0.9 + rnd(i + 960) * 0.5).toFixed(2), (i % 2 ? -30 : -150) + (rnd(i + 970) - 0.5) * 40, '#4F7F46');
    for (let i = 0, x = -20; x < W + 60; i++) { const r = 40 + rnd(i + 980) * 30; s += `<circle class="dim" data-c="#4C7A48" fill="#4C7A48" cx="${x.toFixed(1)}" cy="${(522 - rnd(i + 990) * 30).toFixed(1)}" r="${r.toFixed(1)}"/>`; x += r * 1.3; }
    s += `<rect x="0" y="380" width="${W}" height="170" fill="url(#fogG)"/>`;
    if (lvl >= 5) s += `<path d="M0,552 C${W * 0.25},540 ${W * 0.5},566 ${W * 0.75},550 S${W},556 ${W + 10},552 L${W + 10},578 C${W * 0.75},572 ${W * 0.5},590 ${W * 0.25},572 S0,580 -10,578Z" fill="#8EC3D8"/><g class="stream-ripple">${[0.12, 0.34, 0.56, 0.8].map((f, i) => `<path d="M${W * f},${562 + (i % 2) * 6} q14,-4 28,0" stroke="#E6F4FA" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
    // Thân cây vỏ nâu đỏ và những cành bắc chéo
    [[0.035, 56], [0.235, 44], [0.565, 48], [0.795, 64]].forEach(([f, tw], i) => (s += trunk(Math.round(W * f), tw, T - 40, 1000 + i * 20)));
    s += wood(`M${W * 0.235},${T + 200} C${W * 0.3},${T + 120} ${W * 0.36},${T + 70} ${W * 0.42},${T - 10}`, 14) + wood(`M${W * 0.565},${T + 260} C${W * 0.52},${T + 180} ${W * 0.47},${T + 140} ${W * 0.4},${T + 110}`, 12);
    s += gumLeaves(W * 0.42, T + 4, 16, 3000) + gumLeaves(W * 0.4, T + 106, 12, 3100);
    // Cành ngang thấp trên thân cây giữa: chỗ koala leo lên ngồi
    s += wood(`M${W * 0.565 + 8},372 C${W * 0.53},370 ${W * 0.5},362 ${W * 0.455},350`, 16) + gumLeaves(W * 0.455, 346, 12, 3150);
    // Cành ngang làm kệ cúp; cành cao hơn để treo đồ
    const tx = Math.round(W * 0.795);
    s += wood(`M${tx - 20},${sh.y + 14} C${tx - 80},${sh.y + 6} ${sh.cx - sh.w / 2 + 40},${sh.y + 8} ${sh.cx - sh.w / 2 - 10},${sh.y - 4}`, 20) + wood(`M${tx - 20},${sh.y - 190} C${tx - 90},${sh.y - 204} ${sh.cx - 60},${sh.y - 200} ${sh.cx - 120},${sh.y - 214}`, 12);
    s += gumLeaves(sh.cx - sh.w / 2 - 6, sh.y - 6, 9, 3200) + gumLeaves(sh.cx - 124, sh.y - 216, 9, 3300);
    // Tán lá bạch đàn dày quanh khoảng trời
    for (let i = 0; i < 34; i++) {
      const x = rnd(i + 1100) * W, y = T - 20 + rnd(i + 1150) * 170, r = 46 + rnd(i + 1200) * 46;
      const dx = (x - w.cx) / (w.w / 2 + 40), dy = (y - (w.top + w.bot) / 2) / (h / 2 + 50);
      if (dx * dx + dy * dy < 1.05) continue;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${['#3F7A3A', '#4E8A3E', '#2F6630'][i % 3]}"/>`;
    }
    for (let i = 0; i < 30; i++) {
      const x = rnd(i + 1400) * W, y = T + rnd(i + 1450) * 190;
      const dx = (x - w.cx) / (w.w / 2 + 40), dy = (y - (w.top + w.bot) / 2) / (h / 2 + 50);
      if (dx * dx + dy * dy < 0.8) continue;
      s += gumLeaves(x, y, 12, 1500 + i * 17);
    }
    for (let i = 0; i < 12; i++) {
      const x = rnd(i + 1300) * W, y0 = T + 40 + rnd(i + 1330) * 120, len = 60 + rnd(i + 1360) * 80;
      s += `<path d="M${x.toFixed(1)},${y0.toFixed(1)} q6,${len / 2} 0,${len}" stroke="#6A3423" stroke-width="1.6" fill="none"/>`;
      for (let j = 1; j < len / 16; j++) s += gumLeaf(x + (j % 2 ? 3 : -3), y0 + j * 16, j % 2 ? 160 : 200, 0.9, GUM[(i + j) % GUM.length]);
    }
    // Lối mòn ở bên phải
    s += `<path d="M${d.x - 20},548 C${d.x - 30},${d.top + 10} ${d.x + 10},${d.top - 40} ${d.x + d.w / 2},${d.top - 44} C${d.x + d.w - 10},${d.top - 40} ${d.x + d.w + 30},${d.top + 10} ${d.x + d.w + 20},548Z" fill="#3F7A3A"/>
      <path d="M${d.x + 10},548 C${d.x + 6},${d.top + 30} ${d.x + 30},${d.top} ${d.x + d.w / 2},${d.top - 4} C${d.x + d.w - 30},${d.top} ${d.x + d.w - 6},${d.top + 30} ${d.x + d.w - 10},548Z" fill="#1F3320"/>
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => gumLeaves(d.x - 14 + i * 28, d.top - 30 + Math.abs(3 - i) * 14, 7, 3400 + i * 11)).join('')}
      <g transform="translate(${d.x - 30},548)"><rect x="-4" y="-92" width="8" height="92" fill="#7A3F28"/><path d="M-6,-88 h62 l12,12 l-12,12 h-62Z" fill="#B98552"/><text x="28" y="-71" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="12" fill="#5A3E28">Lối mòn</text></g>`;
    s += B.photos ? B.photos.svg(L) : '';
    // Gốc cây làm bàn: hũ sao và đèn nấm
    s += `<g id="desk"><path d="M${k.x + 14},548 C${k.x + 20},${k.top + 40} ${k.x + 16},${k.top + 20} ${k.x + 20},${k.top + 8} L${k.x + k.w - 20},${k.top + 8} C${k.x + k.w - 16},${k.top + 20} ${k.x + k.w - 20},${k.top + 40} ${k.x + k.w - 14},548Z" fill="#8B4A2F"/>
      <path d="M${k.x + 14},548 C${k.x - 4},552 ${k.x - 14},548 ${k.x - 18},544 M${k.x + k.w - 14},548 C${k.x + k.w + 4},552 ${k.x + k.w + 14},548 ${k.x + k.w + 18},544" stroke="#7A3F28" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M${k.x + 40},${k.top + 30} v60 M${k.x + 90},${k.top + 24} v80 M${k.x + 150},${k.top + 30} v66" stroke="#6A3423" stroke-width="2.4" opacity=".7"/>
      <ellipse cx="${k.x + k.w / 2}" cy="${k.top + 8}" rx="${k.w / 2 - 18}" ry="14" fill="#C98E60"/><ellipse cx="${k.x + k.w / 2}" cy="${k.top + 8}" rx="${k.w / 2 - 36}" ry="9" fill="none" stroke="#A8704A" stroke-width="2"/><ellipse cx="${k.x + k.w / 2}" cy="${k.top + 8}" rx="${k.w / 2 - 60}" ry="5" fill="none" stroke="#A8704A" stroke-width="2"/>
      ${moss(k.x + 40, k.top + 6, 40, 1500)}
      <g transform="translate(${L.deskLamp.x},${k.top + 6})"><path d="M-4,0 C-5,-14 -3,-24 0,-30 C3,-24 5,-14 4,0Z" fill="#E9E2D4"/><path class="desk-bulb" d="M-18,-26 C-18,-46 18,-46 18,-26 C9,-22 -9,-22 -18,-26Z" fill="#D9CBB0"/></g>
      <g transform="translate(${L.jar.x},${k.top + 6})"><rect x="-13" y="-38" width="26" height="38" rx="8" fill="#EAF2EE" opacity=".75" stroke="#B8C7BF" stroke-width="1.5"/><rect x="-10" y="-43" width="20" height="7" rx="3" fill="#C89B66"/><g id="jarStars"></g></g></g>`;
    s += trophiesAndWall(L);
    // Mặt đất: cỏ xanh, dương xỉ dọc mép sau, lá rụng
    s += `<rect x="0" y="540" width="${W}" height="${L.bottom - 536}" fill="url(#grassG)"/>`;
    for (let i = 0, x = -20; x < W + 40; i++) { const r = 18 + rnd(i + 1600) * 16; s += `<circle cx="${x.toFixed(1)}" cy="${(546 - rnd(i + 1640) * 6).toFixed(1)}" r="${r.toFixed(1)}" fill="${i % 2 ? '#4E7E3E' : '#5E8E48'}"/>`; x += r * 1.4; }
    for (let i = 0; i < 9; i++) { const x = rnd(i + 1680) * W; s += `<g transform="translate(${x.toFixed(1)},552) scale(.55)">${plantArt('fo_plant1').replace(/<ellipse[^>]*opacity="\.13"\/>/, '')}</g>`; }
    // Mảng cỏ đậm nhạt và hoa dại nhỏ để mặt đất không bị trống
    for (let i = 0; i < 26; i++) s += `<ellipse cx="${((i % 9) * (W / 8) + (rnd(i * 7 + 5) - 0.5) * 120).toFixed(1)}" cy="${(580 + Math.floor(i / 9) * 80 + rnd(i * 11 + 3) * 50).toFixed(1)}" rx="${(50 + rnd(i * 13 + 1) * 60).toFixed(1)}" ry="${(9 + rnd(i * 17 + 7) * 8).toFixed(1)}" fill="${i % 2 ? '#5A8A44' : '#88B266'}" opacity=".45"/>`;
    for (let i = 0; i < 22; i++) { const x = ((i % 11) * (W / 10) + (rnd(i * 19 + 2) - 0.5) * 90).toFixed(1), y = (600 + Math.floor(i / 11) * 110 + rnd(i * 23 + 9) * 70).toFixed(1); s += `<circle cx="${x}" cy="${y}" r="3.2" fill="${['#FFFFFF', '#F6D36B', '#F3B6C2'][i % 3]}"/><circle cx="${x}" cy="${y}" r="1.2" fill="#E8A13A"/>`; }
    const litter = se === 'autumn' ? ['#C98E4A', '#D9A55A', '#A8743E', '#7DB862'] : ['#7DB862', '#5E9A4A', '#C9B07A', '#8CC46E'];
    for (let i = 0; i < 60; i++) s += leaf((rnd(i + 1700) * W).toFixed(1), (566 + rnd(i + 1780) * 230).toFixed(1), (rnd(i + 1860) * 360).toFixed(0), 0.6, litter[i % 4]);
    for (let i = 0; i < 40; i++) { const x = rnd(i + 1900) * W, y = 570 + rnd(i + 1950) * 220; s += `<path d="M${x.toFixed(1)},${y.toFixed(1)} l-3,-10 M${x.toFixed(1)},${y.toFixed(1)} l2,-12 M${x.toFixed(1)},${y.toFixed(1)} l6,-8" stroke="#4E7E3E" stroke-width="2" stroke-linecap="round"/>`; }
    if (lvl >= 2) {
      for (let i = 0; i < 7; i++) s += rockShape(Math.round(d.x - 60 - i * 110), 640 + Math.round(Math.sin(i) * 30), 26, 11, '#C9C2B4', 0);
      for (let i = 0; i < 10; i++) s += moss(rnd(i + 2100) * W, 556 + rnd(i + 2140) * 20, 40, 2200 + i * 10);
    }
    // Lửa trại cấp 4: đặt giữa hai thân cây phía sau bãi cỏ, không đè lên chỗ ngủ
    if (lvl >= 4) s += `<g transform="translate(${L.fire.x},${L.fire.y})">${[-44, -26, -8, 10, 28, 44].map((x, i) => rockShape(x, 6 - (i % 2) * 2, 12, 8, i % 2 ? '#8F877F' : '#A39B93', 0)).join('')}<path d="M-30,0 L30,-10 M-30,-10 L30,0" stroke="#7A3F28" stroke-width="8" stroke-linecap="round"/>
      <g id="fire" transform="translate(0,-4)"><path class="flame f1" d="M-22,0 C-30,-26 -8,-34 -6,-62 C8,-44 30,-30 22,0Z" fill="#F2A03E"/><path class="flame f2" d="M-12,0 C-16,-18 -2,-22 0,-40 C8,-26 18,-18 12,0Z" fill="#FFD56B"/></g></g>`;
    let flies = '';
    for (let i = 0; i < 16; i++) flies += `<circle class="firefly" cx="${(rnd(i + 2300) * W).toFixed(1)}" cy="${(360 + rnd(i + 2340) * 360).toFixed(1)}" r="3" fill="#E9FF9A" style="animation-delay:${(-rnd(i + 2380) * 4).toFixed(2)}s;animation-duration:${(3 + rnd(i + 2420) * 3).toFixed(2)}s"/>`;
    s += `<g id="fireflies">${flies}</g>`;
    s += portraitsAndRest(L, '#7A3F28');
    return s;
  }

  function bg(L) {
    const lights = B.scene.placed().lights ? `<g id="stringLights">${A.lights(L.W, L.top + (L.hab === 'forest' ? 60 : 70))}</g>` : '';
    if (HABS[L.hab]) return HABS[L.hab].bg(L) + lights;
    if (L.hab === 'terrarium') return terrariumBG(L) + lights;
    if (L.hab === 'forest') return forestBG(L) + lights;
    return '';
  }
  function front(L) { if (HABS[L.hab]) return HABS[L.hab].front ? HABS[L.hab].front(L) : ''; return L.hab === 'terrarium' ? terrariumFront(L) : ''; }

  /* ---------- Ánh sáng riêng: đèn sưởi trong bể, đom đóm trong rừng ---------- */
  // Đèn sưởi bật ban ngày (7 giờ đến 19 giờ 30) sau khi bạn đã làm xong buổi sáng; trả về các nguồn sáng thêm
  function light(L, st) {
    const scene = document.getElementById('scene'), extra = [];
    if (HABS[L.hab]) { if (HABS[L.hab].light) return HABS[L.hab].light(L, st); scene.classList.remove('heat-on'); return { extra, handledBeam: false }; }
    if (L.hab === 'terrarium') {
      const on = !st.closed && st.h >= 7 && st.h < 19.5;
      scene.classList.toggle('heat-on', on);
      const beam = document.getElementById('beam'), patch = document.getElementById('patch'), w = L.win, cx = w.cx;
      if (on) {
        beam.setAttribute('points', `${cx - w.w / 4},${L.top + 104} ${cx + w.w / 4},${L.top + 104} ${cx + w.w * 0.75},640 ${cx - w.w * 0.75},640`);
        patch.setAttribute('points', `${cx - w.w * 0.7},584 ${cx + w.w * 0.7},584 ${cx + w.w * 0.8},630 ${cx - w.w * 0.8},630`);
        ['beamC1', 'beamC2'].forEach((id) => document.getElementById(id).setAttribute('stop-color', '#FFCF8A'));
        patch.setAttribute('fill', '#FFCF8A');
        beam.setAttribute('opacity', '.26'); patch.setAttribute('opacity', '.38');
        extra.push({ x: cx, y: 560, r: 320, a: 0.85, halo: 44, hy: L.top + 102 });
      } else { beam.setAttribute('opacity', 0); patch.setAttribute('opacity', 0); }
      return { extra, handledBeam: true };
    }
    if (L.hab === 'forest') {
      scene.classList.remove('heat-on');
      if (st.dark) for (let i = 0; i < 5; i++) extra.push({ x: Math.round(rnd(i + 2300) * L.W), y: Math.round(360 + rnd(i + 2340) * 360), r: 90, a: 0.5, halo: 0 });
      // Rừng không có khung cửa sổ: không vẽ vệt nắng hình chữ nhật trên nền cỏ
      ['beam', 'patch'].forEach((id) => document.getElementById(id)?.setAttribute('opacity', 0));
      return { extra, handledBeam: true };
    }
    scene.classList.remove('heat-on');
    return { extra, handledBeam: false };
  }

  /* ---------- Chỗ đậu: nơi Bun nhảy lên, leo lên, chui vào hay chạy trong đó ---------- */
  // Mỗi chỗ đậu: x, y (chỗ đứng dưới đất), lift (nâng lên bao nhiêu), pose, kind (jump | climb | hide | wheel), who (loài dùng được)
  function perches(L) {
    // Tầng của bạn khác có sẵn món đồ chơi chính của chỗ ở đó (bánh xe, cành leo...); tầng của Bun dùng đồ Bun đã mua
    const out = [], bed = L.bed, toy = (id) => (B.floors?.viewingOther() ? (B.floors.toys(L.hab).includes(id) ? L.toys[id] : null) : B.S.house.owned.includes(id) && !(B.S.house.stored || []).includes(id) ? L.toys[id] : null);
    if (L.hab === 'room' && L.sofa) out.push({ id: 'sofa', x: L.sofa.x - 46, y: L.sofa.y + 3, lift: 66, pose: 'lie', kind: 'jump', who: ['dog', 'minpin', 'cat'], say: 'Sofa êm ghê, cho tớ nằm một chút nha.' });
    // Ghế cạnh cửa sổ (đệm ở độ cao 448): nhảy lên nằm ngắm vườn; mèo còn nhảy được lên mặt tủ trang trí
    if (L.hab === 'room' && L.seat) out.push({ id: 'seat', x: Math.round(L.seat.x1 + (L.seat.x2 - L.seat.x1) * 0.36), y: 594, lift: 594 - 450, pose: 'lie', kind: 'jump', who: ['dog', 'minpin', 'cat'], say: 'Nằm đây ngắm vườn thích ghê.' });
    if (L.hab === 'room' && L.desk && L.side && !L.side.fire && !L.tank) out.push({ id: 'side', x: L.desk.x + 36, y: 594, lift: 594 - L.desk.top, pose: 'sit', kind: 'jump', who: ['cat'], say: 'Trên tủ cao nhìn được cả phòng.' });
    if (L.hab === 'terrarium') {
      const br = toy('toy_branch');
      if (br) out.push({ id: 'branch', x: br.x + 10, y: br.y + 2, lift: 44, pose: 'lie', kind: 'climb', who: ['snake'], say: 'Sss… trên cành cao nhìn rõ cả bể.' });
      out.push({ id: 'hide', x: bed.cx, y: bed.cy + 4, lift: 0, pose: 'sit', kind: 'hide', who: ['snake'] });
    }
    // Koala quay lưng ôm thân cây giữa rồi leo lên ngồi ở cành ngang (vẽ trong forestBG ở độ cao cố định)
    if (L.hab === 'forest') out.push({ id: 'trunk', x: Math.round(L.W * 0.565) - 26, y: 600, lift: 600 - 360, pose: 'sit', kind: 'climb', dir: -1, who: ['koala'], say: 'Ư ừm… trên này mát ghê.', min: 18000, max: 32000 });
    if (HABS[L.hab] && HABS[L.hab].perches) HABS[L.hab].perches(L, out, toy);
    // Tầng của bạn khác không bày giường của chỗ ở (bạn ấy có giường riêng) nên bỏ các chỗ trốn gắn với giường
    return B.floors?.viewingOther() ? out.filter((p) => p.id !== 'den' && p.id !== 'hide') : out;
  }
  // Đăng ký một chỗ ở mới: tên, đồ trong tiệm, bộ đồ khởi đầu, tên các cấp nhà và cách vẽ
  function register(id, def) {
    HABS[id] = def; NAMES[id] = def.name; STARTER[id] = def.starter; HOUSE_TEXT[id] = def.house;
    if (def.open) OPEN.add(id);
    def.items.forEach((it) => { it.hab = id; ITEMS.push(it); if (!B.ITEMS.some((x) => x.id === it.id)) B.ITEMS.push(it); });
  }
  // Đồ nghề vẽ dùng chung cho homes.js
  const kit = { rnd, shadow, leaf, rockShape, moss, wood, pothos, trophiesAndWall, portraitsAndRest };
  B.habitats = { ensure, layout, bg, front, light, current, perches, register, kit, open: (h) => OPEN.has(h || current()), name: (h) => NAMES[h || current()], info: (h) => HABS[h || current()], starter: (h) => STARTER[h], thumb: (h, lv) => A.houseThumb(lv, h), names: NAMES, ITEMS };
})();
