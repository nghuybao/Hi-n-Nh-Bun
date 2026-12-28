/* Hiên Nhà Bun — bạn của Bun: mỗi bạn có hình dáng, tính cách và thói quen riêng. Bạn sống ở tầng hợp với loài mình (floors.js),
   bạn ở chuồng quây hay bể kính chỉ đi lại trong đó, và các bạn biết dùng đồ trên tiểu cảnh (lên sofa, leo tháp mèo, chạy bánh xe...). */
(function () {
  'use strict';
  const B = window.B, U = B.util;
  const actors = {}; // id -> trạng thái đang chạy
  let started = false, last = 0;
  const pnow = () => performance.now();
  const reduce = () => document.documentElement.classList.contains('reduce-motion');
  const SPEED = { cat: 84, rabbit: 116, hedgehog: 36, dog: 100, snake: 30, koala: 34 };

  /* ---------- Hình vẽ: các bạn vẽ cùng bộ hình với Bun (creatures.js), nhỏ hơn Bun một chút ---------- */
  // Cỡ người so với Bun là cún: nhím nhỏ nhất, thỏ nhỏ hơn mèo, trăn cuộn tròn và koala cỡ vừa
  const SIZE = { dog: 0.86, minpin: 0.78, cat: 0.74, rabbit: 0.66, hedgehog: 0.5, snake: 0.8, koala: 0.8 };
  const POSE = { up: 'stand', sit: 'sit', lie: 'lie', sleep: 'sleep', eat: 'eat', back: 'back' };
  const size = (kind) => SIZE[kind] || 0.8;
  const body = (kind, cls) => B.art.bun({ cls: 'fbun ' + (cls || ''), species: kind, pose: 'stand', mood: 'happy', outfit: {} });
  function one(p) {
    // Bạn cùng loài với Bun (khi Bun sang đời mới đổi loài) được tô màu lông khác cho dễ phân biệt
    const same = p.kind === B.S.bun.species ? ' same' : '';
    return `<g class="friend ${p.kind}${same}" id="fr-${p.id}" data-id="${p.id}" data-y="700" data-pose="up">${body(p.kind)}<g class="f-fx"></g></g>`;
  }
  const thumb = (kind) => B.art.portrait({}, 'sit', 'happy', kind);

  /* ---------- Diễn viên ---------- */
  const Lay = () => B.scene.layout();
  function baseScale(y) { const f = Lay().floor; return 0.74 + ((U.clamp(y, f.y1, f.y2) - f.y1) / (f.y2 - f.y1)) * 0.22; }
  function apply(a) {
    if (!a.el) return;
    const s = (a.box?.tank ? 0.52 : baseScale(a.y)) * size(a.kind), up = (a.box?.lift || 0) + (a.lift || 0);
    a.el.setAttribute('transform', `translate(${a.x.toFixed(1)},${(a.y - up).toFixed(1)}) scale(${s.toFixed(3)})`);
    a.flip.style.transform = `scaleX(${a.dir})`;
    if (Math.abs(a.y - a.placedY) > 2) { a.placedY = a.y; a.el.dataset.y = Math.round(a.y); B.scene.sortAll(); }
  }
  function setPose(a, p) {
    a.pose = p;
    if (!a.el) return;
    a.el.dataset.pose = p;
    a.inner.dataset.pose = POSE[p] || 'stand';
    a.inner.dataset.eyes = p === 'sleep' ? 'closed' : 'open';
    a.inner.dataset.mouth = p === 'sleep' ? 'calm' : 'open';
  }
  const stopFeet = (a) => { a.el?.classList.remove('moving'); a.inner?.classList.remove('walking', 'running'); };
  // Bạn ở bể kính chỉ đi lại trong đó
  function boxOf(a) {
    const L = Lay(), enc = B.floors ? B.floors.enclosure(a.pet) : null;
    if (enc === 'tank' && L.tank) return { x1: L.tank.x1 + 22, x2: L.tank.x2 - 26, y1: L.tank.y1, y2: L.tank.y2, lift: L.tank.lift, tank: true };
    return null;
  }
  function goTo(a, x, y, onArrival, fast, exact) {
    const f = a.box || Lay().floor, pad = a.box ? 0 : 20;
    leavePerch(a);
    const cx = U.clamp(x, f.x1 - pad, f.x2 + pad), cy = U.clamp(y, f.y1, f.y2);
    a.target = a.box ? { x: cx, y: cy } : exact ? { x, y } : B.scene.free(cx, cy);
    a.onArrival = onArrival || null; a.fast = !!fast;
    setPose(a, 'up');
    a.el.classList.add('moving');
    a.inner.classList.add(fast ? 'running' : 'walking');
  }
  const snd = (a) => { if (B.audio) B.audio.play(a.kind, { src: 'pet' }); };

  /* ---------- Dùng đồ trên tiểu cảnh: lên sofa, leo tháp mèo, ôm thân cây, chạy bánh xe, chui ống ---------- */
  function liftTo(a, to, ms, arc, done, toX) {
    const from = a.lift || 0, x0 = a.x, t0 = pnow(), id = (a.liftId = (a.liftId || 0) + 1);
    const finish = () => { a.lift = to; if (toX != null) a.x = toX; apply(a); if (done) done(); };
    if (reduce() || ms <= 0) { finish(); return; }
    const step = () => {
      if (id !== a.liftId || !a.el) return;
      const k = Math.min(1, (pnow() - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      a.lift = from + (to - from) * e + (arc || 0) * Math.sin(Math.PI * k);
      if (toX != null) a.x = x0 + (toX - x0) * e;
      apply(a);
      if (k < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
  }
  function leavePerch(a) {
    const p = a.perch;
    a.el?.classList.remove('hiding');
    if (p?.toy) document.querySelector(`#svgActors .toy[data-toy="${p.toy}"]`)?.classList.remove('wheel-on');
    a.perch = null; a.liftId = (a.liftId || 0) + 1;
    if ((a.lift || 0) > 4 && p && a.el) {
      const h = a.lift * (a.el.transform.baseVal.consolidate()?.matrix.a || 1);
      a.lift = 0; apply(a);
      a.el.animate?.([{ translate: `0 ${-h}px` }, { translate: '0 0' }], { duration: reduce() ? 1 : 240 + h * 0.9, easing: 'cubic-bezier(.5,0,.9,.6)', composite: 'add' });
    } else a.lift = 0;
  }
  function perchesFor(a) {
    const L = Lay(), bs = B.bun.state, taken = new Set(Object.values(actors).map((o) => o.perch && o.perch.id).filter(Boolean));
    if (!B.floors?.viewingOther() && bs.perch) taken.add(bs.perch.id);
    return (L.perches || []).filter((p) => p.who && p.who.includes(a.kind) && !taken.has(p.id));
  }
  function usePerch(a, p) {
    const hops = (p.via || []).concat([{ x: p.x, lift: p.lift }]), start = hops[0];
    goTo(a, start.x, p.y, () => {
      a.perch = p; a.until = pnow() + 60000; // đang leo, nhảy: chưa nghĩ việc khác
      if (p.dir) a.dir = p.dir;
      apply(a);
      const settle = () => { setPose(a, p.pose || 'sit'); if (p.dir) { a.dir = p.dir; apply(a); } if (Math.random() < 0.3) fx(a); a.until = pnow() + U.rand(p.min || 10000, p.max || 20000); };
      if (p.kind === 'hide') { a.el.classList.add('hiding'); setPose(a, 'sit'); a.until = pnow() + U.rand(7000, 13000); return; }
      if (p.kind === 'den') { a.dir = 1; apply(a); settle(); return; }
      if (p.kind === 'wheel') {
        liftTo(a, p.lift || 0, 360, 24, () => {
          setPose(a, 'up'); a.inner.classList.add('walking');
          document.querySelector(`#svgActors .toy[data-toy="${p.toy}"]`)?.classList.add('wheel-on');
          a.until = pnow() + U.rand(8000, 14000);
        });
        return;
      }
      if (p.kind === 'climb') { setPose(a, p.climbPose || 'back'); liftTo(a, p.lift, 900 + p.lift * 10, 0, settle); return; }
      setPose(a, 'up');
      let i = 0;
      const next = () => {
        if (a.perch !== p) return;
        if (i >= hops.length) { settle(); return; }
        const h = hops[i++];
        if (h.x !== a.x) a.dir = h.x > a.x ? 1 : -1;
        apply(a);
        liftTo(a, h.lift, 440 + Math.abs(h.lift - (a.lift || 0)) * 0.6, 30, () => setTimeout(next, i < hops.length ? 240 : 0), h.x);
      };
      next();
    }, false, true);
  }
  // Mỗi lần gọi một hành động mới thì thôi chân đi và tắt các trạng thái cũ
  function arriveActor(actor) {
    actor.x = actor.target.x; actor.y = actor.target.y; actor.target = null;
    stopFeet(actor);
    const callback = actor.onArrival;
    actor.onArrival = null;
    apply(actor);
    if (callback) callback();
  }

  // Ăn hoặc uống ở bát riêng của mình
  function eat(a, what) {
    const sp = B.pets.spotOf(a.pet, what);
    if (!sp) { a.until = pnow() + 4000; return; }
    const off = a.box?.tank ? 22 : 54;
    goTo(a, sp.x - off, sp.y + 4, () => {
      a.dir = 1; apply(a); setPose(a, 'eat'); a.el.classList.add('eating');
      if (B.audio) B.audio.play(what === 'food' ? 'eat' : 'drink', { src: 'pet' });
      a.until = pnow() + 3200;
      setTimeout(() => { if (a.el) { a.el.classList.remove('eating'); if (a.pose === 'eat') setPose(a, 'up'); } B.pets.consume(a.pet, what); fx(a); }, reduce() ? 600 : 3000);
    });
  }
  // Chơi với đồ chơi riêng: chạy tới, nhảy nhót quanh nó
  function playOwn(a) {
    const toy = B.pets.objects(Lay()).find((o) => o.pet === a.pet && o.it.role === 'toy');
    if (!toy) return;
    goTo(a, toy.x - (a.box?.tank ? 20 : 46), toy.y + 4, () => { a.dir = 1; apply(a); fx(a); fx(a, B.friendDef(a.kind).sound); snd(a); a.until = pnow() + 6000; let n = 0; const hop = () => { if (n++ > 2 || !a.el) { a.until = pnow() + 5000; return; } a.el.classList.add('hop'); setTimeout(() => { if (a.el) { a.el.classList.remove('hop'); } setTimeout(hop, 160); }, 380); }; hop(); }, !a.box);
  }
  function fx(a, text) {
    if (!a.el) return;
    const g = a.el.querySelector('.f-fx'), low = a.pose === 'sleep' || a.pose === 'lie', top = low ? -120 : -210;
    g.insertAdjacentHTML('beforeend', text ? `<g transform="translate(0,${top - 30}) scale(1.5)"><text class="fx-say" text-anchor="middle">${U.esc(text)}</text></g>` : `<g transform="translate(${U.rand(-30, 30).toFixed(0)},${top}) scale(1.6)"><path class="fx-heart" d="M0,7 C-12,-3 -7,-12 0,-6 C7,-12 12,-3 0,7Z"/></g>`);
    const n = g.lastElementChild;
    setTimeout(() => n?.remove(), 1700);
  }
  function restSpot(a, i) {
    const sp = B.scene.spots(), L = Lay();
    // Mỗi bạn ngủ ở giường riêng của mình (ghế cửa sổ, sofa, mặt tủ là chỗ đậu, chọn khi đi chơi trong phòng)
    const own = B.pets?.spotOf ? B.pets.spotOf(a.pet, 'bed') : null;
    if (own) return { x: own.x, y: own.y + 4 };
    if (a.box) return { x: U.rand(a.box.x1, a.box.x2), y: a.box.y2 };
    if (a.kind === 'hedgehog') return L.lvl >= 4 && B.scene.light().fireOn ? { x: sp.fire.x + 90, y: sp.fire.y + 8 } : { x: sp.bed.x - 170, y: sp.bed.y + 40 };
    return { x: sp.rug.x + (i % 2 ? 90 : -90), y: sp.rug.y + 10 };
  }
  function settle(a, spot, sleep) {
    const land = () => { setPose(a, sleep ? 'sleep' : U.pick(['sit', 'lie'])); a.until = pnow() + U.rand(14000, 30000); };
    goTo(a, spot.x, spot.y, land);
  }
  // Chỉ những bạn đi lại tự do ở chung tầng với Bun mới chạy tới làm quen
  const canMeet = (a) => !a.box && !B.floors?.viewingOther() && !B.S.bun.away;
  function meet(a) {
    if (!canMeet(a)) { a.until = pnow() + 3000; return; }
    const bs = B.bun.state;
    goTo(a, bs.x + (a.x < bs.x ? -110 : 110), bs.y + 6, () => {
      a.dir = bs.x > a.x ? 1 : -1; apply(a);
      fx(a); B.pets.bond(a.id, 1);
      if (B.bun.friendHello) B.bun.friendHello(a.pet);
      B.mem.add({ key: 'meet_' + a.kind, icon: 'heart', title: `Bun làm quen với ${a.pet.name}`, text: 'Hai đứa ngửi nhau một lúc rồi cùng nằm xuống thảm.' });
      a.until = pnow() + U.rand(5000, 9000);
    });
  }
  function decide(a, i) {
    // Đói hay khát thì tự tìm tới bát riêng của mình
    const P = a.pet, S0 = B.S;
    if (feedIfNeeded(a, P, S0)) return;
    if (askForFood(a, P)) return;
    wanderFriend(a, i, a.box || Lay().floor, B.S);
  }
  function wanderFriend(actor, index, floor, S) {
    if (S.bun.away && !B.floors?.viewingOther()) { actor.until = pnow() + 8000; return; }
    const hour = B.time.hour(), sleeping = hour >= 22.5 || hour < 6 || (!B.floors?.viewingOther() && B.bun.state.pose === 'sleep');
    if (sleeping) { settleAtNight(actor, index); return; }
    const roll = Math.random(), spots = actor.box ? [] : perchesFor(actor);
    if (roll < 0.2 && canMeet(actor) && !S.focus) { meet(actor); return; }
    if (roll < 0.42 && spots.length) { usePerch(actor, U.pick(spots)); return; }
    if (roll < 0.68) { goTo(actor, U.rand(floor.x1, floor.x2), U.rand(floor.y1 + (actor.box ? 0 : 10), floor.y2), () => { actor.until = pnow() + U.rand(2000, 6000); }); return; }
    if (roll < 0.86) { settle(actor, restSpot(actor, index), Math.random() < 0.5); return; }
    setPose(actor, U.pick(['up', 'sit'])); actor.until = pnow() + U.rand(5000, 11000);
  }
  function feedIfNeeded(a, pet, state) {
    if (!pet || (state.bun.away && !B.floors?.viewingOther())) return false;
    if (pet.hunger < 40 && (pet.bowlFood || 0) > 0 && B.pets.spotOf(pet, 'food')) { eat(a, 'food'); return true; }
    if (pet.thirst < 40 && (pet.bowlWater || 0) > 0 && B.pets.spotOf(pet, 'water')) { eat(a, 'water'); return true; }
    return false;
  }
  function askForFood(a, pet) {
    if (!pet || (pet.hunger >= 25 && pet.thirst >= 25) || pnow() <= (a.askUntil || 0)) return false;
    a.askUntil = pnow() + 120000;
    const spot = B.pets.spotOf(pet, pet.hunger < 25 ? 'food' : 'water');
    if (!spot) return false;
    goTo(a, spot.x - (a.box?.tank ? 22 : 54), spot.y + 6, () => { fx(a, B.friendDef(a.kind).sound); snd(a); a.until = pnow() + 8000; });
    return true;
  }
  function settleAtNight(a, i) {
    if (a.pose === 'sleep') { a.until = pnow() + 20000; return; }
    settle(a, restSpot(a, i), true);
  }
  function advanceActor(actor, time, dt, index) {
    if (!actor.el?.isConnected) return;
    if (!actor.target) {
      if (time > actor.until) { decide(actor, index); }
      return;
    }
    const dx = actor.target.x - actor.x, dy = actor.target.y - actor.y, distance = Math.hypot(dx, dy);
    const speed = (SPEED[actor.kind] || 60) * (actor.fast ? 2.6 : 1) * (actor.box?.tank ? 0.5 : 1) * (reduce() ? 5 : 1);
    if (Math.abs(dx) > 2) actor.dir = dx > 0 ? 1 : -1;
    if (distance <= speed * dt) return arriveActor(actor);
    actor.x += (dx / distance) * speed * dt;
    actor.y += (dy / distance) * speed * dt;
    apply(actor);
  }
  function frame(t) {
    const dt = Math.min(0.12, (t - last) / 1000);
    last = t;
    Object.keys(actors).forEach((id, i) => advanceActor(actors[id], t, dt, i));
    requestAnimationFrame(frame);
  }
  function bind() {
    const f = Lay().floor;
    (B.S.pets || []).forEach((p, i) => {
      const a = actors[p.id] || (actors[p.id] = { id: p.id, kind: p.kind, x: f.x1 + 120 + i * 130, y: f.y2 - 30 - i * 30, dir: 1, pose: 'up', target: null, until: pnow() + 1500 + i * 900, placedY: -1 });
      a.pet = p;
      a.el = document.getElementById('fr-' + p.id);
      if (!a.el) return;
      a.flip = a.el.querySelector('.bun-flip'); a.inner = a.el.querySelector('.bun');
      // Dựng lại cảnh (đổi tầng, mua đồ...) thì bỏ chỗ đậu cũ; bạn trong chuồng hay bể thì đứng lại trong đó
      const box = boxOf(a), moved = !!a.box !== !!box || a.hab !== Lay().hab;
      a.box = box; a.hab = Lay().hab; a.perch = null; a.lift = 0; a.liftId = (a.liftId || 0) + 1;
      const lim = box || f;
      if (moved && box) { a.x = U.rand(lim.x1, lim.x2); a.y = U.rand(lim.y1, lim.y2); a.target = null; }
      if (a.target) { a.target.x = U.clamp(a.target.x, lim.x1, lim.x2); a.target.y = U.clamp(a.target.y, lim.y1, lim.y2); }
      a.x = U.clamp(a.x, lim.x1, lim.x2); a.y = U.clamp(a.y, lim.y1, lim.y2);
      a.placedY = -1;
      setPose(a, a.pose === 'eat' ? 'up' : a.pose);
      if (a.target) { a.el.classList.add('moving'); a.inner.classList.add(a.fast ? 'running' : 'walking'); }
      apply(a);
    });
    Object.keys(actors).forEach((id) => { if (!B.S.pets.some((p) => p.id === id)) delete actors[id]; });
  }

  B.friends = {
    thumb, body, size,
    // Chỉ vẽ những bạn sống ở tầng đang xem
    svg: () => (B.S.pets || []).filter((p) => !B.floors || B.floors.here(p)).map(one).join(''),
    list: () => Object.keys(actors).map((id) => actors[id]).filter((a) => a.el?.isConnected),
    init() {
      bind();
      B.on('sceneBuilt', bind);
      // Bạn mới về: nếu ở chung tầng với Bun thì đi từ cửa vào làm quen
      B.on('pets', () => { B.scene.build(); const a = actors[B.S.pets[B.S.pets.length - 1].id]; if (a && a.el?.isConnected && !a.box) { const d = B.scene.spots().door; a.x = d.x; a.y = d.y; apply(a); meet(a); } });
      // Khi Bun chơi đùa, các bạn đi lại tự do ở chung tầng cũng chạy theo
      B.on('bunPlay', () => B.friends.list().forEach((a) => {
        if (a.kind === 'hedgehog' || a.kind === 'snake' || a.kind === 'koala' || a.pose === 'sleep' || a.box || B.floors?.viewingOther()) return;
        const f = Lay().floor; let n = 0;
        const run = () => { if (n++ >= 3) { a.until = pnow() + 3000; return; } goTo(a, U.rand(f.x1 + 40, f.x2 - 40), U.rand(f.y1 + 20, f.y2 - 10), run, true); };
        run();
      }));
      if (!started) { started = true; last = pnow(); requestAnimationFrame(frame); }
    },
    pet(id) {
      const a = actors[id];
      if (!a) return;
      fx(a); fx(a, B.friendDef(a.kind).sound); snd(a);
      if (a.pose === 'sleep') { setPose(a, 'up'); a.until = pnow() + 6000; }
      B.pets.bond(id, 1); B.care(); B.store.save();
    },
    // Bun chủ động lại gần một bạn (không lại gần bạn đang ở trong chuồng, bể kính hay trên cao)
    nearest() { const l = B.friends.list().filter((a) => !a.box && !a.perch); return l.length ? U.pick(l) : null; },
    greeted(id) { const a = actors[id]; if (a) { fx(a); B.pets.bond(id, 1); if (a.pose !== 'sleep') a.until = pnow() + 6000; } },
    goEat(id, what) { const a = actors[id]; if (a) { a.target = null; setPose(a, 'up'); eat(a, what); } },
    playOwn(id) { const a = actors[id]; if (a) { setPose(a, 'up'); playOwn(a); } },
    // Gọi một bạn tới chỗ đậu cụ thể (dùng khi thử trong app)
    perch(id, perchId) { const a = actors[id], p = (Lay().perches || []).find((q) => q.id === perchId); if (a?.el && p) { usePerch(a, p); return true; } return false; },
  };
})();
