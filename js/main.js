/* Hiên Nhà Bun — khởi động, vòng lặp thời gian, kết nối các phần */
(function () {
  'use strict';
  const B = window.B, U = B.util;
  const HOUR = 3600000;
  let hiddenAt = 0;

  B.applyMotion = () => {
  const sys = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.classList.toggle('reduce-motion', !!(B.S.settings.reduceMotion || sys));
  };

  function awayText(ms, before) {
    const st = B.S.bun.stats, bits = [];
    if (B.rest.activeAt(B.now())) bits.push('Bà đã trông Bun giúp bạn.');
    else {
      if (ms > 5 * HOUR) bits.push('Bun đã ngủ một giấc ngon.');
      if (before.hunger - st.hunger > 25) bits.push('Bát hạt đã vơi nhiều.');
      if (before.thirst - st.thirst > 25) bits.push('Bát nước gần cạn.');
      if (!bits.length) bits.push('Bun vẫn ổn và đang chờ bạn.');
    }
    return bits.join(' ');
  }

  // Nhịp chạy định kỳ: tiến đồng hồ mô phỏng, kiểm tra sang ngày, cập nhật ánh sáng
  function tick() {
    const S = B.S, now = B.now();
    B.sim.advance(now);
    S.lastSeen = now;
    B.tasks.ensureDay();
    B.focus.tick();
    if (S.bun.away) B.ui.openAway();
    B.scene.updateLight(); B.scene.updateBowls();
    B.ui.renderHud(); B.bun.refresh();
    if (!document.hidden && B.planui.shouldOpenNoon()) B.planui.openNoon();
    if (B.worldui) B.worldui.tick();
    B.store.save();
  }

  function boot() {
    B.store.load();
    const S = B.S, now = B.now();
    const away = Math.max(0, now - (S.lastSeen || now)), before = { ...S.bun.stats };
    if (B.isFirstRun) S.lastSurprise = now;
    B.applyMotion();
    B.sim.advance(now);
    B.tasks.ensureDay();
    const focusDone = B.focus.tick();
    S.lastSeen = now;
    B.store.saveNow();

    // Lịch còn lại của hôm nay luôn được tính lại từ thời điểm mở ứng dụng
    if (!S.focus) B.plan.rebuild();
    document.body.classList.toggle('focus-mode', !!(S.focus && S.focus.kind !== 'break'));
    B.scene.build();
    initModules(); bindEvents(); welcome(S, away, before, focusDone); startTimers(away); observeSceneSize();
  }
  function initModules() {
    B.bun.init();
    if (B.friends) B.friends.init();
    if (B.floors) B.floors.init();
    B.ui.init();
    if (B.focusui) B.focusui.init();
    if (B.worldui) B.worldui.init();
    if (B.walk) B.walk.init();
    if (B.room) B.room.init();
    if (B.audio) B.audio.init();
  }
  function bindEvents() {
    B.on('taskDone', (info) => { B.bun.celebrate(info); B.scene.updateJar(); });
    B.on('house', onHouseChange);
    B.on('focus', onFocusChange);
    B.on('newDay', () => { B.scene.updateLight(); B.scene.updateJar(); B.ui.state.morningShown = false; B.ui.renderAll(); });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', saveOnPageHide);
  }
  function onHouseChange(d) {
    B.scene.build();
    if (!d.bought && !d.level) return;
    const spots = B.scene.spots(), slot = d.item?.slot;
    if (d.level) B.bun.cheer('newHome');
    else if (B.WEAR_SLOTS.includes(slot)) B.bun.cheer('newWear');
    else B.bun.cheer('newItem', itemTarget(spots, slot));
  }
  function itemTarget(spots, slot) {
    if (slot === 'bed') return { x: spots.bed.x - 150, y: spots.bed.y + 30 };
    if (slot === 'rug') return spots.rug;
    return spots.front;
  }
  function onFocusChange(d) {
    B.ui.renderFocus(); B.ui.renderActions();
    document.body.classList.toggle('focus-mode', !!(B.S.focus && B.S.focus.kind !== 'break'));
    if (B.ui.state.tab === 'focus') B.ui.renderTabs();
    if (d.type === 'start') return focusStarted(d);
    if (d.type === 'cancel') { if (d.kind !== 'break') { B.bun.focusEnd(false); } return; }
    if (d.type === 'breakEnd') return breakEnded(d);
    if (d.type === 'done' && !d.silent) finishFocus(d);
  }
  function focusStarted(d) {
    if (d.kind === 'break') { B.bun.sayCat('focusEnd', 3500); return; }
    B.bun.focusStart();
    if (B.focusui) B.ui.setTab('focus');
  }
  function breakEnded(d) {
    const task = d.taskId && B.tasks.get(d.taskId);
    if (task && !task.done) B.ui.confirm('Hết giờ nghỉ', `Làm tiếp "${U.esc(task.title)}" chứ?`, 'Làm tiếp', false).then((ok) => ok && B.planui.startBlock(task, d.stepId));
    else B.ui.toast('Hết giờ nghỉ rồi. Sẵn sàng cho khối việc tiếp theo chưa?', { icon: 'timer', ms: 6000 });
  }
  function finishFocus(d) {
    B.bun.focusEnd(true);
    const task = d.taskId && B.tasks.get(d.taskId), taskText = task ? ` cho việc "${U.esc(task.title)}"` : '';
    let rewardText = '';
    if (d.coins) rewardText = `Thưởng ${d.coins} xu.`;
    else if (d.minutes >= 5) rewardText = 'Hôm nay đã đạt mức thưởng tập trung tối đa.';
    B.ui.toast(`Xong phiên ${d.minutes} phút${taskText}. ${rewardText}`, { icon: 'timer', ms: 7000 });
    if (d.timeUp) setTimeout(() => B.planui.openTimeUp(d.taskId, d.stepId), 600);
  }
  function welcome(S, away, before, focusDone) {
    if (S.bun.away) { B.ui.openAway(); return; }
    B.bun.welcome(B.isFirstRun ? 4 * HOUR : away);
    if (!S.seenIntro) B.ui.openIntro();
    else showAwayAndMorning(S, away, before);
    if (focusDone) {
      const rewardText = focusDone.coins ? ` Thưởng ${focusDone.coins} xu.` : '';
      B.ui.toast(`Phiên tập trung ${focusDone.minutes} phút đã hoàn thành trong lúc bạn vắng.${rewardText}`, { icon: 'timer', ms: 7000 });
    }
    if (B.restoredFromBackup) B.ui.toast('Dữ liệu chính bị lỗi nên đã khôi phục từ bản sao lưu tự động gần nhất.', { icon: 'download', ms: 9000 });
  }
  function showAwayAndMorning(S, away, before) {
    if (away > 30 * 60000) B.ui.notice(`Bạn đi vắng ${U.fmtAway(away)}`, awayText(away, before));
    const hour = B.time.hour();
    if (hour >= 5 && hour < 12 && !S.day.morningDone) setTimeout(B.ui.openMorning, 1800);
    else setTimeout(() => { if (B.planui.shouldOpenNoon()) B.planui.openNoon(); }, 2200);
  }
  function startTimers(away) {
    setInterval(() => { if (B.S.focus) { B.ui.renderFocus(); B.focus.tick(); } }, 1000);
    setInterval(tick, 20000);
    setInterval(() => { if (!document.hidden && Math.random() < 0.3) B.ui.surprise(); }, 5 * 60000);
    setTimeout(() => { if (!B.isFirstRun && away > 4 * HOUR) B.ui.surprise(); }, 15000);
  }
  function onVisibilityChange() {
    if (document.hidden) { hiddenAt = B.now(); B.S.lastSeen = hiddenAt; if (!B.skipSave) { B.store.saveNow(); } return; }
    const gone = hiddenAt ? B.now() - hiddenAt : 0, before = { ...B.S.bun.stats };
    if (gone > 10 * 60000 && !B.S.focus) B.plan.rebuild();
    tick(); B.ui.renderTabs(); B.ui.renderFocus();
    if (gone > 10 * 60000 && !B.S.bun.away) {
      B.bun.welcome(gone);
      if (gone > 30 * 60000) B.ui.notice(`Bạn đi vắng ${U.fmtAway(gone)}`, awayText(gone, before));
    }
  }
  function saveOnPageHide() { if (!B.skipSave) { B.S.lastSeen = B.now(); B.store.saveNow(); } }
  function observeSceneSize() {
    let timer = null, lastSize = '';
    const scene = document.getElementById('scene');
    const onSize = () => {
      const rect = scene.getBoundingClientRect(), size = Math.round(rect.width) + 'x' + Math.round(rect.height);
      if (size === lastSize || rect.width < 50 || rect.height < 50) return;
      lastSize = size; clearTimeout(timer); timer = setTimeout(() => B.scene.build(), 160);
    };
    const rect = scene.getBoundingClientRect();
    lastSize = Math.round(rect.width) + 'x' + Math.round(rect.height);
    if (window.ResizeObserver) new ResizeObserver(onSize).observe(scene);
    window.addEventListener('resize', onSize);
    if (B.account) B.account.afterBoot();
  }

  // Trước khi dựng nhà: chọn khách hay tài khoản (cổng chào chỉ hiện với người mới hoặc sau khi đăng xuất)
  function start() {
    const go = () => { try { boot(); } catch (e) { console.error(e); } };
    if (!B.account) return go();
    B.account.boot().then(go, (e) => { console.error(e); go(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
