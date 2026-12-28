/* Hiên Nhà Bun — công việc, phần thưởng, chuỗi ngày, tổng kết, phiên tập trung */
(function () {
  'use strict';
  const B = window.B, U = B.util, R = B.RULES;
  const rank = { ui: 0, i: 1, u: 2, n: 3 };

  function slotRate(n) {
    if (n < R.fullSlots) return 1;
    if (n < R.fullSlots + R.halfSlots) return 0.5;
    return R.tailRate;
  }
  const isFresh = (t) => !t.planned && B.now() - t.createdAt < R.freshMs;
  // Tính thưởng cho một việc nếu hoàn thành ngay lúc này.
  // ignoreFresh: dùng khi hiển thị trong danh sách, để việc vừa thêm vẫn hiện mức thưởng đầy đủ của nó
  function reward(t, ignoreFresh) {
    const S = B.S, base = B.PRI[t.priority].coins, notes = [];
    const slot = slotRate(S.day.rewardCount);
    if (slot < 1) notes.push(slot === 0.5 ? 'Đã qua 6 việc hôm nay: thưởng còn một nửa' : 'Đã qua 8 việc hôm nay: thưởng tượng trưng');
    let fresh = 1, plan = 1;
    if (t.planned && !t.carried) { plan = R.planBonus; notes.push('Đã lên kế hoạch từ hôm trước: +20%'); }
    else if (!ignoreFresh && isFresh(t)) { fresh = R.freshRate; notes.push('Việc vừa thêm đã xong ngay: Bun chỉ mừng nho nhỏ'); }
    return { coins: Math.max(1, Math.round(base * slot * fresh * plan)), notes, slot };
  }
  // Thưởng thêm khi xong trong thời gian đã định (không thưởng thêm cho việc làm vội để tránh khuyến khích làm ẩu)
  function timeBonus(t, slot) {
    return Math.max(2, Math.round(B.PRI[t.priority].coins * 0.12 * (slot || 1)));
  }

  function gapAllRest(last, today) {
    let k = U.addDays(last, 1), guard = 0;
    while (k < today && guard++ < 400) {
      if (!B.S.restDays[k]) return false;
      k = U.addDays(k, 1);
    }
    return true;
  }
  function bumpStreak(today) {
    const st = B.S.streak;
    if (st.lastDate === today) return false;
    st.current = st.lastDate && gapAllRest(st.lastDate, today) ? st.current + 1 : 1;
    st.lastDate = today;
    st.best = Math.max(st.best, st.current);
    return true;
  }
  // Tick muộn cho một ngày cũ có thể nối lại chuỗi ngày đã đứt: đếm lại từ lịch sử, chỉ tăng chứ không giảm
  function mendStreak() {
    const S = B.S, st = S.streak, today = B.time.today();
    const doneOn = (k) => (k === today ? S.tasks.some((t) => t.date === k && t.done) : (S.history[k]?.done || 0) > 0);
    let k = doneOn(today) ? today : U.addDays(today, -1), n = 0, last = null, guard = 0;
    while (guard++ < 400) {
      if (doneOn(k)) { n++; last = last || k; } else if (!S.restDays[k]) break;
      k = U.addDays(k, -1);
    }
    if (!last || n <= B.tasks.liveStreak()) return;
    st.current = n; st.lastDate = last; st.best = Math.max(st.best, n);
  }
  function awardCompletionBonuses(today, shift, bonuses) {
    const S = B.S;
    if (bumpStreak(today) && !S.day.bonus.streak) {
      S.day.bonus.streak = true;
      const coins = Math.min(20, S.streak.current * 2);
      B.earn(coins, `bonus:${today}:streak`); bonuses.push({ label: `Chuỗi ${S.streak.current} ngày`, coins });
      if ([3, 7, 14, 30, 50, 100].includes(S.streak.current)) B.mem.add({ key: 'streak_' + S.streak.current, icon: 'flame', title: `Chuỗi ${S.streak.current} ngày`, text: 'Mỗi ngày một chút, và Bun đều ở đó.' });
    }
    const stats = B.tasks.stats(today), shiftStats = stats[shift];
    if (shiftStats.t >= 2 && shiftStats.d === shiftStats.t && !S.day.bonus[shift]) {
      S.day.bonus[shift] = true; B.earn(R.shiftBonus, `bonus:${today}:${shift}`);
      bonuses.push({ label: shift === 'am' ? 'Trọn ca sáng' : 'Trọn ca chiều tối', coins: R.shiftBonus });
    }
    const allDone = stats.total >= 3 && stats.done === stats.total && !S.day.bonus.all;
    if (allDone) {
      S.day.bonus.all = true; B.earn(R.allDoneBonus, `bonus:${today}:all`); S.totals.daysAllDone++;
      bonuses.push({ label: 'Ngày trọn vẹn', coins: R.allDoneBonus });
      B.mem.add({ key: 'first_all_done', icon: 'star', title: 'Ngày trọn vẹn đầu tiên', text: `Hôm nay bạn hoàn thành cả ${stats.total} việc. Bun chạy ba vòng quanh phòng để ăn mừng.` });
    }
    return allDone;
  }
  function completionTime(t, opts, bonuses) {
    t.actual = null; t.onTime = false; t.actualSrc = null;
    let actual = null;
    if (opts.actual != null) actual = Math.round(opts.actual);
    else if (t.spent >= 1) actual = Math.round(t.spent);
    const source = opts.actual != null ? 'user' : 'timer';
    return actual == null ? { actual, time: null } : { actual, time: B.tasks.setActual(t, actual, source, bonuses) };
  }
  function rememberCompletion(t, hour, totals) {
    B.mem.add({ key: 'first_task', icon: 'check', title: 'Việc đầu tiên hoàn thành', text: `"${t.title}". Bun ${B.species ? B.species().cheer : 'vẫy đuôi suốt một lúc lâu'}.` });
    if (totals.tasksDone === 100) B.mem.add({ key: 'tasks_100', icon: 'star', title: 'Việc thứ một trăm', text: 'Một trăm lần bạn giữ lời với chính mình.' });
    if (hour >= 23 || hour < 4) B.mem.add({ key: 'late_night', icon: 'moon', title: 'Thức khuya cùng nhau', text: 'Đã khuya mà bạn vẫn làm xong việc. Bun hé mắt nhìn rồi ngủ tiếp bên cạnh.' });
  }
  function markCompleted(t, S, now, hour, taskReward) {
    if (S.focus && S.focus.taskId === t.id && S.focus.kind !== 'break') B.focus.finishEarly(true);
    t.done = true; t.doneAt = now; t.reward = taskReward.coins; t.timeBonus = 0; t.slotAtDone = taskReward.slot; t.freshDone = isFresh(t);
    (t.steps || []).forEach((step) => { if (!step.done) { step.done = true; step.doneAt = now; } });
    t.shift = B.plan.nowMin() < B.plan.toMin(S.plan.noonAt) ? 'am' : 'pm';
    S.day.rewardCount++; B.earn(taskReward.coins);
    S.totals.tasksDone++; S.bun.counters.tasks++; S.habit.hours[hour]++;
    if (hour < 8 && hour >= 4) S.totals.earlyTasks++;
    S.bun.stats.joy = U.clamp(S.bun.stats.joy + 6 * taskReward.slot, 0, 100);
    B.addBond(3); B.care();
  }

  function updateTaskTextFields(task, patch) {
    if (patch.title != null) { const title = String(patch.title).trim().slice(0, 140); if (title) task.title = title; }
    if (patch.cat != null) task.cat = String(patch.cat).slice(0, 30) || 'Khác';
    if (patch.notes != null) task.notes = String(patch.notes).trim().slice(0, 500);
    if (patch.dod != null) {
      const description = String(patch.dod).trim().slice(0, 240);
      if (description !== task.dod) { task.dod = description; task.dodAuto = !description; }
    }
  }

  function updateTaskPreferences(task, patch) {
    if (patch.load && B.LOADS[patch.load]) task.load = patch.load;
    if (patch.diff && B.DIFFS[patch.diff]) task.diff = patch.diff;
    if (patch.deadline !== undefined) task.deadline = patch.deadline || null;
    if (patch.prefTime !== undefined) task.prefTime = patch.prefTime || null;
    if (patch.shiftPref !== undefined) task.shiftPref = patch.shiftPref === 'am' || patch.shiftPref === 'pm' ? patch.shiftPref : null;
  }

  function updateTaskFields(task, patch) {
    updateTaskTextFields(task, patch);
    updateTaskPreferences(task, patch);
  }

  function updatePriority(task, priority) {
    if (!priority || !B.PRI[priority]) return false;
    const result = B.tasks.capPriority(priority, task.date, task.id);
    task.priority = result.priority;
    return result.capped;
  }

  // Đổi giữa "liền mạch" và "chia nhỏ". Thời gian đã làm (spent) vẫn được giữ.
  function updateMode(task, mode) {
    if (mode === undefined) return;
    const next = mode === 'block' ? 'block' : null;
    if (next === (task.mode || null)) return;
    task.mode = next;
    if (next === 'block') task.steps = [];
    else if (!task.done && task.est > 90 && !task.steps.some((step) => !step.done)) task.steps = B.plan.makeSteps(task.title, B.plan.remainingOf(task));
  }

  function updateEstimate(task, estimate) {
    const next = U.clamp(Math.round(+estimate), 5, B.plan.MAX_EST), unfinished = task.steps.filter((step) => !step.done);
    if (!unfinished.length) {
      task.est = next;
      if (next > 90 && !task.done && task.mode !== 'block') task.steps = B.plan.makeSteps(task.title, next);
      return;
    }
    const ratio = next / Math.max(5, unfinished.reduce((sum, step) => sum + step.est, 0));
    unfinished.forEach((step) => { step.est = B.plan.round5(step.est * ratio); });
    task.est = task.steps.reduce((sum, step) => sum + step.est, 0);
  }

  function updateAutoDescription(task) {
    if (!task.dodAuto && task.dod) return;
    task.dod = B.plan.scope(task.title, Math.min(90, task.est));
    task.dodAuto = true;
  }

  function appendVolumeSuggestions(summary, out) {
    if (summary.rate >= 0.8 && summary.total >= 3) out.push(`Một ngày rất trọn vẹn. Số lượng ${summary.total} việc có vẻ vừa sức, hãy giữ nhịp này.`);
    if (summary.total > 6 && summary.rate < 0.7) out.push(`Hôm nay có ${summary.total} việc, hơi nhiều. Ngày mai thử chọn tối đa 5 việc.`);
    if (summary.acc && summary.acc.n >= 2 && summary.acc.ratio > 1.25) out.push(`Các việc hôm nay mất khoảng ${Math.round(summary.acc.ratio * 100)}% thời gian dự kiến. Ngày mai hãy cộng thêm một phần tư thời gian cho việc tương tự.`);
    const urgentLeft = summary.pri.ui[1] - summary.pri.ui[0];
    if (urgentLeft > 0) out.push(`Còn ${urgentLeft} việc Gấp & Quan trọng dang dở. Ngày mai hãy làm nó đầu tiên, trước khi mở tin nhắn.`);
  }

  function appendShiftSuggestions(summary, out) {
    const completionRate = (shift) => shift[1] ? shift[0] / shift[1] : null;
    const morning = completionRate(summary.am), evening = completionRate(summary.pm);
    if (morning != null && evening != null && morning < evening - 0.3) out.push('Ca sáng hụt hơn ca chiều. Thử bắt đầu buổi sáng bằng một việc chỉ mất 10 phút để lấy đà.');
    if (morning != null && evening != null && evening < morning - 0.3) out.push('Ca chiều tối đuối hơn ca sáng. Thử dồn việc quan trọng lên buổi sáng.');
  }

  function appendFollowUpSuggestions(summary, out) {
    if (summary.stuck?.length) out.push(`Việc "${summary.stuck[0].title}" đã dời ${summary.stuck[0].carried} lần. Thử chia nhỏ nó ra, hoặc mạnh dạn bỏ đi.`);
    if (!summary.focusMin && summary.rate < 0.8) out.push('Thử một phiên "Ngồi cùng Bun" 25 phút cho việc khó nhất của ngày mai.');
  }

  function closeDay(date) {
    const S = B.S, list = S.tasks.filter((t) => t.date === date);
    if (!list.length && !S.restDays[date] && !(S.day.date === date && S.day.coinsEarned)) return;
    const sh = (s) => { const l = list.filter((t) => t.shift === s); return [l.filter((t) => t.done).length, l.length]; };
    const pri = {};
    B.PRI_ORDER.forEach((p) => { const l = list.filter((t) => t.priority === p); pri[p] = [l.filter((t) => t.done).length, l.length]; });
    const isDay = S.day.date === date, done = list.filter((t) => t.done);
    S.history[date] = {
      total: list.length, done: done.length, coins: isDay ? S.day.coinsEarned : 0, focusMin: isDay ? S.day.focusMin : 0,
      am: sh('am'), pm: sh('pm'), pri, rest: !!S.restDays[date],
      estMin: done.reduce((a, t) => a + (t.est || 0), 0), actMin: done.reduce((a, t) => a + (t.actual || 0), 0), onTime: done.filter((t) => t.onTime).length,
      items: list.map((t) => ({ t: t.title, d: t.done ? 1 : 0, p: t.priority, e: t.est || 0, a: t.actual || 0, c: t.cat || '' })),
    };
  }

  B.tasks = {
    today: () => B.time.today(),
    tomorrow: () => U.addDays(B.time.today(), 1),
    list(date) {
      return B.S.tasks.filter((t) => t.date === date).sort((a, b) => rank[a.priority] - rank[b.priority] || a.createdAt - b.createdAt);
    },
    get: (id) => B.S.tasks.find((t) => t.id === id),
    stats(date) {
      const l = B.S.tasks.filter((t) => t.date === date), c = (x) => x.filter((t) => t.done).length;
      const am = l.filter((t) => t.shift === 'am'), pm = l.filter((t) => t.shift === 'pm');
      return { total: l.length, done: c(l), am: { t: am.length, d: c(am) }, pm: { t: pm.length, d: c(pm) }, rate: l.length ? c(l) / l.length : 0 };
    },
    preview: (t, ignoreFresh) => reward(t, ignoreFresh),
    timeBonus: (t) => timeBonus(t, slotRate(B.S.day.rewardCount)),
    fullSlotsLeft: () => Math.max(0, R.fullSlots - B.S.day.rewardCount),
    liveStreak() {
      const st = B.S.streak, today = B.time.today();
      if (!st.lastDate) return 0;
      return st.lastDate === today || gapAllRest(st.lastDate, today) ? st.current : 0;
    },
    // Hạ mức ưu tiên nếu đã quá 3 việc "Gấp & Quan trọng" trong ngày
    capPriority(priority, date, exceptId) {
      if (priority !== 'ui') return { priority, capped: false };
      const n = B.S.tasks.filter((t) => t.date === date && t.priority === 'ui' && t.id !== exceptId).length;
      return n >= R.maxUiPerDay ? { priority: 'i', capped: true } : { priority, capped: false };
    },
    add(data) {
      const title = String(data.title || '').trim().slice(0, 140);
      if (!title) return null;
      const today = B.time.today(), date = data.date || today, g = B.plan.guess(title);
      const cap = B.tasks.capPriority(B.PRI[data.priority] ? data.priority : 'i', date);
      const est = U.clamp(Math.round(+data.est || 30), 5, B.plan.MAX_EST), noon = B.plan.toMin(B.S.plan.noonAt);
      const t = {
        id: U.uid(), title, shift: data.shift === 'pm' || (!data.shift && date === today && B.plan.nowMin() >= noon) ? 'pm' : 'am', priority: cap.priority, date,
        done: false, doneAt: null, createdAt: B.now(), planned: date > today, carried: 0, reward: 0,
        cat: String(data.cat || g.cat).slice(0, 30), est, load: B.LOADS[data.load] ? data.load : g.load, diff: B.DIFFS[data.diff] ? data.diff : 'med',
        deadline: data.deadline || null, prefTime: data.prefTime || null, shiftPref: data.shiftPref === "am" || data.shiftPref === "pm" ? data.shiftPref : null, dod: String(data.dod || '').trim().slice(0, 240), dodAuto: false,
        notes: String(data.notes || '').trim().slice(0, 500), steps: [], spent: 0, mode: data.mode === 'block' ? 'block' : null,
      };
      if (!t.dod) { t.dod = B.plan.scope(title, Math.min(est, 90)); t.dodAuto = true; }
      // Việc lớn hơn một phiên dài được chia thành các bước nhỏ, làm từng bước một.
      // Việc liền mạch (ví dụ chạy xe 6 tiếng) giữ nguyên một khối.
      if (t.mode === 'block') t.steps = [];
      else if (data.steps?.length) t.steps = data.steps;
      else if (est > 90) t.steps = B.plan.makeSteps(title, est);
      B.S.tasks.push(t);
      B.store.save(); B.emit('tasks');
      return { task: t, capped: cap.capped };
    },
    update(id, patch) {
      const t = B.tasks.get(id);
      if (!t) return null;
      const capped = updatePriority(t, patch.priority);
      updateTaskFields(t, patch);
      updateMode(t, patch.mode);
      if (patch.est != null && +patch.est !== t.est) updateEstimate(t, patch.est);
      updateAutoDescription(t);
      B.store.save(); B.emit('tasks');
      return { task: t, capped };
    },
    remove(id) {
      const S = B.S, i = S.tasks.findIndex((t) => t.id === id);
      if (i < 0) return;
      if (S.focus && S.focus.taskId === id) S.focus.taskId = null;
      S.tasks.splice(i, 1);
      B.store.save(); B.emit('tasks');
    },
    toggle(id, opts) {
      const t = B.tasks.get(id);
      if (!t || t.date !== B.time.today()) return null;
      return t.done ? B.tasks.uncomplete(t) : B.tasks.complete(t, opts);
    },
    complete(t, opts) {
      opts = opts || {};
      const S = B.S, now = B.now(), today = B.time.today(), hr = new Date(now).getHours();
      const r = reward(t), bonuses = [];
      markCompleted(t, S, now, hr, r);
      const { actual, time } = completionTime(t, opts, bonuses);
      const allDone = awardCompletionBonuses(today, t.shift, bonuses);
      rememberCompletion(t, hr, S.totals);
      B.store.save();
      const out = { task: t, coins: r.coins, notes: r.notes, bonuses, allDone, time, needActual: actual == null };
      B.emit('taskDone', out); B.emit('tasks');
      B.ach.check();
      return out;
    },
    // Ghi nhận thời gian thực tế của một việc đã xong; trao thưởng đúng giờ nếu chưa trao
    setActual(t, minutes, src, bonuses) {
      const S = B.S;
      if (!t?.done) return null;
      t.actual = Math.max(1, Math.round(minutes)); t.actualSrc = src || 'user';
      const est = t.est || 30, onTime = t.actual <= est * 1.1 + 1, early = t.actual <= est * 0.8;
      B.plan.learn(t, t.actual);
      const out = { actual: t.actual, est, onTime, early, coins: 0 };
      if (onTime && !t.timeBonus && !t.freshDone) {
        out.coins = t.timeBonus = timeBonus(t, t.slotAtDone);
        B.earn(out.coins); S.day.onTime++;
        if (bonuses) bonuses.push({ label: early ? 'Xong sớm hơn dự kiến' : 'Xong trong thời gian đã định', coins: out.coins });
      }
      t.onTime = onTime;
      B.store.save();
      if (!bonuses) { B.emit('tasks'); B.emit('change'); }
      return out;
    },
    uncomplete(t) {
      const S = B.S;
      t.done = false; t.doneAt = null;
      if (t.reward) B.refund(t.reward + (t.timeBonus || 0));
      if (t.timeBonus) S.day.onTime = Math.max(0, S.day.onTime - 1);
      t.reward = 0; t.timeBonus = 0; t.actual = null; t.onTime = false;
      if (t.steps?.length) { const last = t.steps[t.steps.length - 1]; last.done = false; last.doneAt = null; }
      S.day.rewardCount = Math.max(0, S.day.rewardCount - 1);
      S.totals.tasksDone = Math.max(0, S.totals.tasksDone - 1);
      S.bun.counters.tasks = Math.max(0, S.bun.counters.tasks - 1);
      B.store.save(); B.emit('tasks');
      return { task: t, undone: true };
    },

    // Việc chưa xong của các ngày trước, mới nhất trước
    leftovers() {
      const today = B.time.today();
      return B.S.tasks.filter((t) => !t.done && t.date < today).sort((a, b) => b.date.localeCompare(a.date) || rank[a.priority] - rank[b.priority] || a.createdAt - b.createdAt);
    },
    // Tick muộn một việc của ngày trước: xu và lịch sử tính cho đúng ngày đó
    leftReward(t) {
      const h = B.S.history[t.date], slot = slotRate(h ? h.done : 0), plan = t.planned && !t.carried ? R.planBonus : 1;
      return { slot, coins: Math.max(1, Math.round(B.PRI[t.priority].coins * slot * plan)) };
    },
    completeLeft(t) {
      const S = B.S, today = B.time.today();
      if (!t || t.done || t.date >= today) return null;
      const h = S.history[t.date], { slot, coins } = B.tasks.leftReward(t);
      if (S.focus && S.focus.taskId === t.id && S.focus.kind !== 'break') B.focus.finishEarly(true);
      const now = B.now();
      t.done = true; t.doneAt = now; t.lateDone = true; t.reward = coins; t.timeBonus = 0; t.slotAtDone = slot; t.freshDone = false;
      (t.steps || []).forEach((step) => { if (!step.done) { step.done = true; step.doneAt = now; } });
      // Xu vào ví như thường, nhưng không tính vào thống kê của hôm nay (đã ghi cho ngày của việc ở dưới)
      const earned = B.earn(coins);
      S.day.coinsEarned = Math.max(0, S.day.coinsEarned - earned);
      S.totals.tasksDone++; S.bun.counters.tasks++;
      S.bun.stats.joy = U.clamp(S.bun.stats.joy + 6 * slot, 0, 100);
      B.addBond(3); B.care();
      if (h) {
        h.done++; h.coins = (h.coins || 0) + coins; h.estMin = (h.estMin || 0) + (t.est || 0);
        const item = (h.items || []).find((x) => x.t === t.title && !x.d);
        if (item) item.d = 1;
        if (h.pri?.[t.priority]) h.pri[t.priority][0]++;
        if (Array.isArray(h[t.shift])) h[t.shift][0]++;
      }
      mendStreak();
      B.store.save();
      const out = { task: t, coins, notes: [], bonuses: [], allDone: false, time: null, needActual: false, late: true };
      B.emit('taskDone', out); B.emit('tasks'); B.emit('change');
      B.ach.check();
      return out;
    },
    // Đưa việc dở của ngày trước vào hôm nay
    takeToday(t) {
      if (!t || t.done) return;
      t.date = B.time.today(); t.carried = (t.carried || 0) + 1; t.planned = true; t.skipped = null;
      B.store.save(); B.emit('tasks');
    },

    // Chuyển ngày: lưu lịch sử, giữ việc dang dở ở ngày của nó, đặt lại bộ đếm
    ensureDay() {
      const S = B.S, today = B.time.today();
      if (S.day.date === today) return false;
      if (S.day.date > today) { S.day = B.newDay(today); return true; } // đồng hồ máy bị chỉnh lùi
      B.store.backup();
      let k = S.day.date, guard = 0;
      while (k < today && guard++ < 800) { closeDay(k); k = U.addDays(k, 1); }
      const keep = [];
      let plannedToday = false;
      S.tasks.forEach((t) => {
        t.skipped = null;
      if (t.date >= today) { if (t.date === today && t.planned) { plannedToday = true; } keep.push(t); return; }
        if (t.done) return;
        // Việc dở không tự dời nữa: giữ nguyên ngày của nó để bạn tự tick (vẫn tính cho đúng ngày đó),
        // hoặc chọn làm hôm nay, dời sang mai. Xem mục "Còn dở từ hôm trước".
        keep.push(t);
      });
      S.tasks = keep;
      if (S.plan?.rollKeep && S.plan.rollKeep.until < today) delete S.plan.rollKeep;
      if (plannedToday) S.totals.plannedDays++;
      const st = S.streak;
      if (st.lastDate && st.lastDate < U.addDays(today, -1) && !gapAllRest(st.lastDate, today)) st.current = 0;
      const keys = Object.keys(S.history).sort((a, b) => a.localeCompare(b));
      while (keys.length > 400) delete S.history[keys.shift()];
      S.day = B.newDay(today);
      B.store.saveNow();
      B.emit('newDay'); B.emit('tasks');
      return true;
    },

    // Tổng kết: hôm nay lấy từ danh sách sống, ngày cũ lấy từ lịch sử
    summary(date) {
      const S = B.S, today = B.time.today();
      if (date === today || !date) {
        const l = B.tasks.list(today), st = B.tasks.stats(today), pri = {}, done = l.filter((t) => t.done);
        B.PRI_ORDER.forEach((p) => { const x = l.filter((t) => t.priority === p); pri[p] = [x.filter((t) => t.done).length, x.length]; });
        return { date: today, total: st.total, done: st.done, rate: st.rate, coins: S.day.coinsEarned, focusMin: S.day.focusMin, am: [st.am.d, st.am.t], pm: [st.pm.d, st.pm.t], pri,
          estMin: done.reduce((a, t) => a + (t.est || 0), 0), actMin: done.reduce((a, t) => a + (t.actual || 0), 0), onTime: done.filter((t) => t.onTime).length, acc: B.plan.accuracy(l),
          stuck: l.filter((t) => !t.done && t.carried >= 2), items: l.map((t) => ({ t: t.title, d: t.done ? 1 : 0, p: t.priority, e: t.est || 0, a: t.actual || 0, c: t.cat || '' })) };
      }
      const h = S.history[date];
      return h ? { date, rate: h.total ? h.done / h.total : 0, stuck: [], ...h } : null;
    },
    suggestions(sum) {
      const out = [], tmr = B.tasks.list(B.tasks.tomorrow()).length;
      if (!sum.total) out.push('Hôm nay chưa có việc nào được ghi lại. Ngày mai thử đặt ba việc nhỏ thôi, Bun sẽ chờ.');
      else {
        appendVolumeSuggestions(sum, out);
        appendShiftSuggestions(sum, out);
        appendFollowUpSuggestions(sum, out);
      }
      if (!tmr) out.push('Ngày mai chưa có kế hoạch. Dành hai phút chọn ba việc chính nhé.');
      return out.slice(0, 3);
    },
    // Ghi nhật ký cuối ngày (mỗi ngày một lần)
    eveningRitual() {
      const S = B.S;
      if (S.day.eveningDone) return false;
      S.day.eveningDone = true;
      const s = B.tasks.summary();
      B.earn(5, `ritual:${S.day.date}:evening`); B.care();
      let txt = `Bạn làm xong ${s.done}/${s.total} việc. Bun nói như vậy là đã cố gắng rồi.`;
      if (!s.total) txt = 'Một ngày thong thả. Bun nằm bên cửa sổ gần hết buổi chiều.';
      else if (s.rate >= 1) txt = `Bạn làm xong cả ${s.total} việc. Bun ${B.species ? B.species().sleepy : 'đi ngủ với cái đuôi vẫn còn vẫy'}.`;
      B.mem.add({ icon: 'moon', title: `Nhật ký ${U.fmtDate(s.date, true)}`, text: txt });
      B.store.save(); B.emit('change');
      return true;
    },
    morningRitual() {
      const S = B.S;
      if (S.day.morningDone) return false;
      S.day.morningDone = true;
      B.earn(5, `ritual:${S.day.date}:morning`); B.care();
      B.store.save(); B.emit('change');
      return true;
    },
    noonRitual() {
      const S = B.S;
      if (S.day.noonDone) return false;
      S.day.noonDone = true;
      B.earn(5, `ritual:${S.day.date}:noon`); B.care();
      B.store.save(); B.emit('change');
      return true;
    },
  };

  /* ---------- Phiên tập trung và quãng nghỉ ---------- */
  function credit(f, mins, full) {
    const S = B.S, t = f.taskId && B.tasks.get(f.taskId);
    mins = Math.max(0, Math.round(mins));
    if (t && mins >= 1) t.spent = (t.spent || 0) + mins;
    if (mins >= 1) {
      S.sessions.push({ at: f.startAt, min: mins, plan: f.minutes, title: t ? t.title : '', done: !!full });
      if (S.sessions.length > 200) S.sessions.splice(0, S.sessions.length - 200);
    }
  }
  function payout(f, mins) {
    const S = B.S;
    const capLeft = Math.max(0, R.focusDailyCapMin - S.day.focusMin);
    const coins = Math.round((Math.min(mins, capLeft) / 5) * R.focusCoinPer5);
    S.day.focusMin += mins; S.totals.focusMin += mins; S.totals.focusSessions++; S.bun.counters.focusMin += mins;
    S.habit.hours[new Date(f.startAt).getHours()]++;
    if (coins) B.earn(coins, `focus:${f.startAt}`);
    S.bun.stats.joy = U.clamp(S.bun.stats.joy + 8, 0, 100);
    B.addBond(4); B.care();
    B.mem.add({ key: 'first_focus', icon: 'timer', title: 'Lần đầu ngồi cùng nhau', text: `${mins} phút bạn làm việc, Bun nằm im bên chân bàn không rời nửa bước.` });
    return coins;
  }
  B.focus = {
    // kind: 'work' (mặc định) hoặc 'break'
    start(minutes, taskId, stepId, kind) {
      const now = B.now();
      minutes = U.clamp(Math.round(minutes), 1, 180);
      B.S.focus = { startAt: now, endAt: now + minutes * 60000, minutes, taskId: taskId || null, stepId: stepId || null, kind: kind || 'work' };
      B.store.saveNow(); B.emit('focus', { type: 'start', kind: B.S.focus.kind });
    },
    remaining: () => (B.S.focus ? B.S.focus.endAt - B.now() : 0),
    elapsedMin: () => (B.S.focus ? U.clamp((B.now() - B.S.focus.startAt) / 60000, 0, B.S.focus.minutes) : 0),
    cancel() {
      const f = B.S.focus;
      if (!f) return;
      if (f.kind !== 'break') credit(f, B.focus.elapsedMin(), false); // thời gian đã làm vẫn được tính cho việc đó
      B.S.focus = null;
      B.store.saveNow(); B.emit('focus', { type: 'cancel', kind: f.kind }); B.emit('tasks');
    },
    // Kết thúc sớm vì việc đã xong: tính thưởng theo số phút thực làm
    finishEarly(silent) {
      const S = B.S, f = S.focus;
      if (!f || f.kind === 'break') return null;
      const mins = Math.round(B.focus.elapsedMin());
      S.focus = null;
      credit(f, mins, true);
      const coins = mins >= 5 ? payout(f, mins) : 0;
      B.store.saveNow();
      const out = { type: 'done', early: true, minutes: mins, coins, taskId: f.taskId, silent: !!silent };
      B.emit('focus', out); B.emit('change');
      return out;
    },
    // Gọi định kỳ; nếu phiên đã hết giờ thì trao thưởng (kể cả khi ứng dụng từng bị đóng)
    tick() {
      const S = B.S, f = S.focus;
      if (!f || B.now() < f.endAt) return null;
      S.focus = null;
      if (f.kind === 'break') { B.store.saveNow(); const o = { type: 'breakEnd', taskId: f.taskId, stepId: f.stepId }; B.emit('focus', o); return o; }
      credit(f, f.minutes, true);
      const coins = payout(f, f.minutes), t = f.taskId && B.tasks.get(f.taskId);
      B.store.saveNow();
      const out = { type: 'done', minutes: f.minutes, coins, taskId: f.taskId, stepId: f.stepId, timeUp: !!(t && !t.done) };
      B.emit('focus', out); B.emit('change'); B.emit('tasks');
      B.ach.check();
      return out;
    },
  };
})();
