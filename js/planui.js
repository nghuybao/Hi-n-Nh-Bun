/* Hiên Nhà Bun — giao diện lập kế hoạch: nhập việc nhanh, lịch theo khối giờ, sắp lại, nhìn lại buổi sáng */
(function () {
  'use strict';
  const B = window.B, U = B.util, $ = U.$, $$ = U.$$, esc = U.esc, ic = B.icon, P = () => B.plan;
  const st = { form: null, menu: null, askActual: null, drag: null, doneOpen: {}, focusForm: false, justDone: null };
  const dur = (m) => {
    if (m < 60) return m + '′';
    const remainder = m % 60 ? ' ' + (m % 60) + '′' : '';
    return `${Math.floor(m / 60)} giờ${remainder}`;
  };
  const cats = () => B.CATS.slice(0, -1).concat(B.S.plan.cats || [], ['Khác']).filter((c, i, a) => a.indexOf(c) === i);

  /* ---------- Biểu mẫu nhập việc ---------- */
  function newForm(date, task) {
    if (task) return { id: task.id, date: task.date, title: task.title, est: task.est, priority: task.priority, cat: task.cat, load: task.load, diff: task.diff, deadline: task.deadline || '', prefTime: task.prefTime || '', dod: task.dodAuto ? '' : task.dod || '', notes: task.notes || '', more: true, split: false, shiftPref: task.shiftPref || 'auto', mode: task.mode === 'block' ? 'block' : 'split' };
    return { id: null, date, title: '', est: 30, priority: 'i', cat: null, load: null, diff: 'med', deadline: '', prefTime: '', dod: '', notes: '', more: false, split: false, shiftPref: arguments[2] || 'auto', mode: 'split' };
  }
  // Thời lượng gợi ý: việc thường tính bằng phút, việc liền mạch tính bằng giờ
  const BLOCK_DURS = [60, 120, 180, 240, 360, 480];
  const durLabel = (d) => (d >= 60 && d % 60 === 0 ? d / 60 + ' giờ' : d + '′');
  function formHints(f) {
    const g = P().guess(f.title || ''), cat = f.cat || g.cat, load = f.load || g.load, est = +f.est || 30;
    const learned = P().suggestEst(cat, est);
    return { g, cat, load, est, scope: P().scope(f.title || '', Math.min(est, 90)), learned };
  }
  function scopeLine(f, h) {
    if (f.mode === 'block') return `Làm liền một mạch ${dur(h.est)}: không chia bước, không chèn giờ nghỉ, bữa ăn tính gọn bên trong. ${f.prefTime ? `Bắt đầu lúc <b>${esc(f.prefTime)}</b>.` : 'Chọn giờ bắt đầu nếu việc này có giờ cố định.'}`;
    if (h.est > 90) return `Việc dài ${dur(h.est)} sẽ được chia thành các bước nhỏ, mỗi bước tối đa ${B.S.plan.focusLen}′. Kết quả cuối: <b>${esc(h.scope)}</b>`;
    return `Với ${h.est} phút, mục tiêu vừa sức là: <b>${esc(h.scope)}</b>`;
  }
  function formHTML() {
    const f = st.form, h = formHints(f), block = f.mode === 'block', durs = block ? BLOCK_DURS : B.DURS, custom = !durs.includes(+f.est);
    const pill = (attr, val, label, on, cls) => `<button type="button" class="pill ${cls || ''} ${on ? 'on' : ''}" data-${attr}="${val}" aria-pressed="${on}">${label}</button>`;
    let splitOption = '';
    if (!f.id && !block && h.est > 30 && h.est <= 90) {
      const checked = f.split ? 'checked' : '';
      splitOption = `<label class="check"><input type="checkbox" name="split" ${checked}>Chia sẵn thành các bước nhỏ</label>`;
    }
    return `<li class="task-form"><form data-form>
      <input type="text" name="title" maxlength="140" placeholder="Việc cần làm…" value="${esc(f.title)}" autocomplete="off" aria-label="Tên công việc">
      <div class="f-line" role="group" aria-label="Cách làm"><span class="f-lbl">Cách làm</span>${pill('mode', 'split', 'Chia nhỏ', !block)}${pill('mode', 'block', 'Liền mạch', block)}</div>
      <div class="f-line"><span class="f-lbl">Thời lượng</span>${durs.map((d) => pill('dur', d, durLabel(d), +f.est === d)).join('')}<input type="number" name="est" min="5" max="${P().MAX_EST}" step="5" class="f-num ${custom ? 'on' : ''}" value="${custom ? f.est : ''}" placeholder="phút" aria-label="Số phút khác"></div>
      ${block ? `<div class="f-line"><label class="f-lbl" for="fStart">Bắt đầu lúc</label><input type="time" id="fStart" name="prefTime" value="${esc(f.prefTime)}"><span class="f-lbl">(tùy chọn)</span></div>` : ''}
      <div class="pri-pills" role="group" aria-label="Mức ưu tiên">${B.PRI_ORDER.map((p) => pill('pri', p, B.PRI[p].short, f.priority === p, 'p-' + p)).join('')}</div>
      <div class="f-line" role="group" aria-label="Ca làm việc"><span class="f-lbl">Ca</span>${[['auto', 'Bun tự xếp'], ['am', 'Ca sáng'], ['pm', 'Ca chiều tối']].map((x) => pill('shiftp', x[0], x[1], (f.shiftPref || 'auto') === x[0])).join('')}</div>
      <p class="f-scope">${scopeLine(f, h)}</p>
      ${h.learned ? `<p class="f-learn">${ic('timer')}<span>Việc thuộc "${esc(h.cat)}" của bạn thường mất khoảng ${h.learned.ratio.toFixed(1).replace('.', ',')} lần dự kiến.</span><button type="button" class="btn soft sm" data-dur="${h.learned.est}">Dùng ${h.learned.est}′</button></p>` : ''}
      <button type="button" class="f-more" data-more aria-expanded="${f.more}">${ic('chevron')}${f.more ? 'Ẩn bớt chi tiết' : `Thêm chi tiết <small class="f-guess">Bun đoán: ${esc(h.cat)} · ${B.LOADS[h.load]}</small>`}</button>
      ${f.more ? `<div class="f-adv">
        <div class="f-line"><span class="f-lbl">Lĩnh vực</span>${cats().map((c) => pill('cat', esc(c), esc(c), h.cat === c)).join('')}<input type="text" name="catNew" class="f-txt" maxlength="20" placeholder="lĩnh vực khác" aria-label="Lĩnh vực khác"></div>
        <div class="f-line"><span class="f-lbl">Mức tập trung</span>${pill('load', 'deep', 'Việc sâu', h.load === 'deep')}${pill('load', 'light', 'Việc nhẹ', h.load === 'light')}<span class="f-lbl" style="margin-left:8px">Độ khó</span>${Object.keys(B.DIFFS).map((d) => pill('diff', d, B.DIFFS[d], f.diff === d)).join('')}</div>
        <div class="f-line"><label class="f-lbl" for="fDeadline">Hạn</label><input type="date" id="fDeadline" name="deadline" value="${esc(f.deadline)}">${block ? '' : `<label class="f-lbl" for="fPref" style="margin-left:8px">Giờ muốn làm</label><input type="time" id="fPref" name="prefTime" value="${esc(f.prefTime)}">`}</div>
        <label class="f-lbl" for="fDod">Kết quả mong đợi</label><textarea id="fDod" name="dod" rows="2" maxlength="240" placeholder="${esc(h.scope)}">${esc(f.dod)}</textarea>
        <label class="f-lbl" for="fNotes">Ghi chú</label><textarea id="fNotes" name="notes" rows="2" maxlength="500" placeholder="Tùy chọn">${esc(f.notes)}</textarea>
        ${splitOption}
      </div>` : ''}
      <div class="form-row"><span class="grow"></span><button type="button" class="btn ghost sm" data-cancel>${f.id ? 'Hủy' : 'Xong'}</button><button type="submit" class="btn primary sm">${f.id ? 'Lưu' : 'Thêm việc'}</button></div>
    </form></li>`;
  }
  function submitForm() {
    const f = st.form;
    if (!f) return;
    const title = f.title.trim(), inp = $('#panel .task-form input[name=title]');
    if (!title) { if (inp) { inp.classList.remove('shake'); inp.getBoundingClientRect(); inp.classList.add('shake'); inp.focus(); } return; }
    const est = U.clamp(Math.round(+f.est || 30), 5, P().MAX_EST);
    const data = { title, est, priority: f.priority, cat: f.cat || undefined, load: f.load || undefined, diff: f.diff, deadline: f.deadline || null, prefTime: f.prefTime || null, dod: f.dod, notes: f.notes, date: f.date, shiftPref: f.shiftPref || 'auto', mode: f.mode === 'block' ? 'block' : 'split' };
    st.watch = true; // báo cho người dùng nếu lịch phải xếp lại vì thay đổi này
    if (f.cat && !B.CATS.includes(f.cat) && !(B.S.plan.cats || []).includes(f.cat)) B.S.plan.cats = (B.S.plan.cats || []).concat([f.cat]).slice(-8);
    if (!f.id && f.split && f.mode !== 'block' && est <= 90) data.steps = P().makeSteps(title, est, est >= 60 ? 30 : 15);
    const res = f.id ? B.tasks.update(f.id, data) : B.tasks.add(data);
    if (res?.capped) B.ui.toast('Mỗi ngày chỉ nên có ba việc Gấp & Quan trọng. Việc này được xếp vào mức Quan trọng.', { icon: 'star', ms: 5500 });
    if (res && !f.id && res.task.steps.length) B.ui.toast(`Đã chia "${esc(res.task.title)}" thành ${res.task.steps.length} bước nhỏ. Bạn chỉ cần làm từng bước một.`, { icon: 'list', ms: 5500 });
    st.form = f.id ? null : newForm(f.date, null, f.shiftPref);
    st.focusForm = !f.id;
    B.ui.renderTabs();
  }

  /* ---------- Hàng trong lịch ---------- */
  function chips(t, extra) {
    const m = [`<span class="chip-p p-${t.priority}">${B.PRI[t.priority].short}</span>`, `<span class="chip-c">${esc(t.cat)}</span>`, `<span class="chip-c ${t.load}">${t.load === 'deep' ? 'Sâu' : 'Nhẹ'}${t.diff === 'hard' ? ' · khó' : ''}</span>`];
    if (P().isBlock(t)) m.push('<span class="chip-c">Liền mạch</span>');
    if (t.deadline) {
      const g = Math.round((U.parseKey(t.deadline) - U.parseKey(B.time.today())) / 86400000);
      let deadlineLabel = U.fmtDate(t.deadline, true);
      if (g < 0) deadlineLabel = 'đã qua';
      else if (g === 0) deadlineLabel = 'hôm nay';
      m.push(`<span class="chip-c ${g <= 0 ? 'due' : ''}">hạn ${deadlineLabel}</span>`);
    }
    if (t.carried) m.push(`<span class="t-carried">đã dời ${t.carried} lần</span>`);
    if (t.spent >= 1 && !t.done) m.push(`<span class="t-carried">đã làm ${Math.round(t.spent)}′</span>`);
    return m.concat(extra || []).join('');
  }
  function menuHTML(t, b, isToday) {
    const a = (act, label, icn) => `<button class="mini" data-act="${act}">${icn ? ic(icn) : ''}${label}</button>`;
    const steps = b.stepId ? '' : a('steps', 'Chia thành bước nhỏ', 'list');
    const half = isToday && !b.stepId && b.est > 30 && !P().isBlock(t) ? a('half', 'Chỉ làm 30′ hôm nay') : '';
    const dayActions = isToday ? a('skip', 'Bỏ qua hôm nay') + a('tomorrow', 'Dời sang mai', 'arrow') : a('totoday', 'Chuyển về hôm nay');
    return `<div class="blk-menu">${a('edit', 'Sửa', 'pencil')}${a('minus', '−15′')}${a('plus', '+15′')}${steps}${half}${a('up', 'Đưa lên')}${a('down', 'Đưa xuống')}${dayActions}${a('del', 'Xóa', 'trash')}</div>`;
  }
  function blockStep(task, block) { return block.stepId && task.steps.find((step) => step.id === block.stepId); }
  function blockIsRunning(task, block) {
    return B.S.focus && B.S.focus.taskId === task.id && B.S.focus.kind !== 'break' && (!block.stepId || B.S.focus.stepId === block.stepId);
  }
  function blockReward(task, isToday) {
    return isToday ? B.tasks.preview(task, true).coins : Math.round(B.PRI[task.priority].coins * B.RULES.planBonus);
  }
  function blockActions(taskTitle, block, isToday, running) {
    const check = isToday ? `<button class="chk" data-act="toggle" role="checkbox" aria-checked="false" aria-label="Đánh dấu hoàn thành: ${esc(taskTitle)}">${ic('check')}</button>` : '';
    const label = running ? 'Đang đếm giờ' : 'Bắt đầu đếm giờ cho khối này';
    const start = isToday ? `<button data-act="start" title="${label}" aria-label="Bắt đầu đếm giờ">${ic('timer')}</button>` : '';
    const menu = st.menu === block.key ? menuHTML(task, block, isToday) : '';
    return { check, start, menu };
  }
  function blockStepMarkup(step) { return step ? `<small> · ${esc(step.title)}</small>` : ''; }
  function blockExtraMarkup(block, task, isToday) {
    const extra = [`<span class="t-reward">${ic('coin')}+${blockReward(task, isToday)}</span>`];
    const doneSteps = task.steps.filter((step) => step.done).length;
    if (task.steps.length) extra.push(`<span class="chip-c">bước ${doneSteps + 1}/${task.steps.length}</span>`);
    return chips(task, extra);
  }
  function taskBlockHTML(block, task, isToday) {
    const step = blockStep(task, block), running = blockIsRunning(task, block);
    const actions = blockActions(step ? step.title : task.title, block, isToday, running);
    const stepTitle = blockStepMarkup(step), outcome = step ? step.outcome || '' : task.dod || '';
    const stepAttr = block.stepId ? 'data-step="' + block.stepId + '"' : '';
    const innerBreak = block.inner ? ` +${block.inner} nghỉ` : '';
    const fixedLabel = block.fixed ? ' · giờ cố định' : '';
    const runningClass = running ? 'running' : '';
    const rowClass = `blk p-${task.priority} ${task.load} ${runningClass}`;
    const times = `${P().fmtMin(block.s)} đến ${P().fmtMin(block.e)}`;
    const metadata = blockExtraMarkup(block, task, isToday);
    const why = esc(block.reason || '') + fixedLabel;
    return `<li class="${rowClass}" draggable="true" data-key="${block.key}" data-id="${task.id}" ${stepAttr}>
      <div class="blk-time" title="${times}"><b>${P().fmtMin(block.s)}</b><span>${P().fmtMin(block.e)}</span><small>${dur(block.est)}${innerBreak}</small></div>
      ${actions.check}<div class="t-main"><div class="t-title">${esc(task.title)}${stepTitle}</div>
        <div class="t-dod">${ic('arrow')}<span>${esc(outcome)}</span></div>
        <div class="t-meta">${metadata}</div><div class="t-why">${why}</div>${actions.menu}</div>
      <div class="t-actions on">${actions.start}<button data-act="menu" title="Thao tác khác" aria-label="Thao tác khác" aria-expanded="${st.menu === block.key}">${ic('sliders')}</button></div>
    </li>`;
  }
  function blockRow(b, date, isToday) {
    const t = B.tasks.get(b.taskId);
    if (!t) return '';
    // Việc nhiều bước có nhiều khối: biểu mẫu sửa chỉ hiện ở khối đầu tiên
    if (st.form && st.form.id === t.id) {
      if (st.formShown) return '';
      st.formShown = true;
      return formHTML();
    }
    return taskBlockHTML(b, t, isToday);
  }
  function restRow(b, date) {
    const removeButton = b.type === 'busy' ? `<button class="mini" data-delbusy="${b.id}" data-date="${date}" aria-label="Xóa việc đã hẹn">${ic('x')}</button>` : '';
    return `<li class="blk-rest ${b.type}"><span>${P().fmtMin(b.s)} – ${P().fmtMin(b.e)}</span><b>${esc(b.title)}</b>${removeButton}</li>`;
  }
  function doneRow(t) {
    const ask = st.askActual === t.id && !t.actual, est = t.est || 30;
    let time;
    if (t.actual) {
      const status = t.onTime ? ' · đúng giờ' : '';
      const state = t.onTime ? 'ok' : '';
      time = `<span class="chip-c ${state}">${t.actual}′ / dự kiến ${est}′${status}</span>`;
    } else {
      time = '<button class="mini" data-act="ask">Ghi thời gian thực tế</button>';
    }
    const actualForm = ask ? `<div class="blk-menu"><span class="f-lbl">Mất bao lâu?</span><button class="mini" data-actual="${Math.max(5, Math.round(est * 0.75))}">Nhanh hơn</button><button class="mini" data-actual="${est}">Khoảng ${est}′</button><button class="mini" data-actual="${Math.round(est * 1.5)}">Lâu hơn</button><input type="number" class="f-num on" min="1" max="600" placeholder="phút" aria-label="Số phút thực tế" data-actualinput></div>` : '';
    return `<li class="task done p-${t.priority} ${st.justDone === t.id ? 'just-done' : ''}" data-id="${t.id}">
      <button class="chk" data-act="toggle" role="checkbox" aria-checked="true" aria-label="Bỏ đánh dấu: ${esc(t.title)}">${ic('check')}</button>
      <div class="t-main"><div class="t-title">${esc(t.title)}</div><div class="t-meta"><span class="t-reward got">${ic('coin')}+${(t.reward || 0) + (t.timeBonus || 0)}</span>${time}</div>
        ${actualForm}</div>
      <div class="t-actions"><button data-act="del" title="Xóa" aria-label="Xóa">${ic('trash')}</button></div></li>`;
  }
  function looseRow(t, kind, isToday, why) {
    if (st.form && st.form.id === t.id) { if (st.formShown) { return ''; } st.formShown = true; return formHTML(); }
    const whyHtml = why ? `<div class="t-why">${esc(why)}</div>` : '';
    let actions = '<button class="mini" data-act="half">Chỉ làm 30′</button><button class="mini" data-act="minus">−15′</button>';
    if (kind === 'skip') actions = '<button class="mini" data-act="unskip">Làm lại hôm nay</button>';
    if (isToday) actions += '<button class="mini" data-act="tomorrow">Dời sang mai</button>';
    actions += '<button class="mini" data-act="edit">Sửa</button><button class="mini" data-act="del">Xóa</button>';
    const actionMenu = `<div class="blk-menu">${actions}</div>`;
    const remainingChip = `<span class="chip-c">${dur(P().remainingOf(t))}</span>`;
    const metadata = chips(t, [remainingChip]);
    // Việc chưa xếp vừa hoặc đã để sau vẫn có thể đã làm xong (ví dụ soát lại lúc tối muộn), nên vẫn cho tích hoàn thành
    const chk = isToday ? `<button class="chk" data-act="toggle" role="checkbox" aria-checked="false" aria-label="Đánh dấu hoàn thành: ${esc(t.title)}">${ic('check')}</button>` : '<span class="dot"></span>';
    return `<li class="task loose p-${t.priority}" data-id="${t.id}">${chk}<div class="t-main"><div class="t-title">${esc(t.title)}</div><div class="t-meta">${metadata}</div>${whyHtml}${actionMenu}</div></li>`;
  }

  /* ---------- Báo cho người dùng khi lịch tự xếp lại ---------- */
  // So lịch mới với lịch vừa hiển thị: việc nào vừa được xếp vào, việc nào bị đẩy ra "Chưa xếp vừa"
  function noticeChanges(date, plan) {
    const snap = (st.snap = st.snap || {}), prev = snap[date], placed = {}, over = {};
    plan.blocks.forEach((b) => { if (b.type === 'task' && placed[b.taskId] == null) placed[b.taskId] = b.s; });
    plan.overflow.forEach((x) => (over[x.taskId] = 1));
    snap[date] = { placed, over, madeAt: plan.madeAt };
    const moved = [];
    if (!prev || prev.madeAt === plan.madeAt || !st.watch) return moved;
    st.watch = false;
    const inT = Object.keys(placed).filter((id) => prev.over[id]), outT = Object.keys(over).filter((id) => prev.placed[id] != null);
    const name = (id) => { const t = B.tasks.get(id); return t ? `"${esc(t.title)}"` : ''; };
    const parts = [];
    if (inT.length) parts.push(inT.map((id) => name(id) + ' vào ' + P().fmtMin(placed[id])).join(', '));
    if (outT.length) parts.push(`${outT.map(name).join(', ')} chuyển sang Chưa xếp vừa`);
    if (parts.length) B.ui.toast(`<b>Bun đã xếp lại lịch:</b> ${parts.join('; ')}.`, { icon: 'list', ms: 6500 });
    return inT;
  }

  function dayHeader(isToday, date, all, plan, stats, percent, rewardSlotsLeft) {
    if (isToday) {
      let rewardNote = '';
      if (rewardSlotsLeft <= 0) rewardNote = ' Đã hết lượt thưởng đầy đủ.';
      let sub = `${dur(plan.stats.work)} việc còn lại, dự kiến xong lúc ${P().fmtMin(plan.stats.end)}.${rewardNote}`;
      if (!stats.total) sub = 'Thêm vài việc, Bun sẽ gợi ý thứ tự và giờ làm.';
      else if (stats.done === stats.total) sub = 'Xong hết rồi. Bun đang rất vui.';
      const taskSummary = stats.total ? `${stats.done}/${stats.total} việc hôm nay` : 'Chưa có việc nào';
      const percentMarkup = `<span>${percent}<small>%</small></span>`;
      return `<div class="progress-card"><div class="ring" style="--p:${percent}">${percentMarkup}</div><div class="pc-text"><strong>${taskSummary}</strong><span>${sub}</span></div></div>`;
    }
    const count = all.length;
    let tip = `Đã có ${count} việc, hơi nhiều rồi. Thử bớt đi để ngày mai nhẹ hơn.`;
    if (!count) tip = 'Chọn ba việc chính cho ngày mai. Việc lên kế hoạch trước được thưởng thêm 20%.';
    else if (count <= 5) tip = `Đã có ${count} việc, tổng ${dur(plan.stats.work)}. Một ngày đẹp thường chỉ cần ba đến năm việc.`;
    let meter = '';
    for (let i = 0; i < 5; i++) meter += `<i class="${i < count ? 'on' : ''}"></i>`;
    const extra = count > 5 ? `<b>+${count - 5}</b>` : '';
    const warning = count > 5 ? 'warn' : '';
    return `<div class="plan-card ${warning}"><strong>${U.fmtDate(date)}</strong><span>${tip}</span><div class="plan-meter">${meter}${extra}</div></div>`;
  }

  function shiftSection(shift, label, sub, context) {
    const { isToday, date, plan, noon, done, rows, addAt } = context;
    const shiftDone = isToday ? done.filter((task) => task.shift === shift).sort((a, b) => a.doneAt - b.doneAt).map(doneRow).join('') : '';
    const taskCount = plan.blocks.filter((block) => block.type === 'task' && (block.s < noon) === (shift === 'am')).length;
    const doneCount = done.filter((task) => task.shift === shift).length;
    const form = addAt === shift ? `<ul class="tasks">${formHTML()}</ul>` : '';
    const morningPassed = isToday && shift === 'am' && P().nowMin() >= noon;
    if (!shiftDone && !rows[shift] && morningPassed && !form) return '';
    const shiftLabel = shift === 'am' ? 'ca sáng' : 'ca chiều tối';
    const addButton = form || morningPassed ? '' : `<button class="add-task" data-add data-date="${date}" data-shift="${shift}">${ic('plus')}Thêm việc vào ${shiftLabel}</button>`;
    const empty = emptyShiftMarkup(shift, shiftDone, rows, form);
    let countLabel = '';
    if (taskCount + doneCount) countLabel = `${isToday ? doneCount + '/' : ''}${taskCount + doneCount}`;
    const countMarkup = countLabel ? `<span class="sh-count">${countLabel}</span>` : '';
    const icon = shift === 'am' ? 'sun' : 'moon';
    return `<section class="shift"><header><span class="sh-ic">${ic(icon)}</span><h3>${label}</h3><small>${sub}</small><span class="grow"></span>${countMarkup}</header>
      <ul class="tasks sched" data-date="${date}">${shiftDone}${rows[shift]}</ul>${empty}${form}${addButton}</section>`;
  }
  function emptyShiftMarkup(shift, shiftDone, rows, form) {
    if (shiftDone || rows[shift] || form) return '';
    const text = shift === 'am' ? 'Chưa có khối việc nào cho buổi sáng.' : 'Chưa có khối việc nào cho buổi chiều tối.';
    return `<p class="empty">${text}</p>`;
  }
  function dayChrome({ date, isToday, plan, percent, rewardSlotsLeft, late, dp, noon }) {
    const summaryItems = plan.summary.map((summary) => `<li>${esc(summary)}</li>`).join('');
    const openAttr = st.whyOpen ? 'open' : '';
    const why = plan.summary.length ? `<details class="why" ${openAttr}><summary>${ic('star')}Vì sao Bun xếp như vậy?</summary><ul>${summaryItems}</ul></details>` : '';
    const lateBar = late >= 12 ? `<div class="late-bar">${ic('timer')}<span>Lịch đang chậm ${dur(late)} so với dự kiến. Không sao cả, mình sắp lại phần còn lại.</span><button class="btn primary sm" data-relate>Sắp lại từ bây giờ</button></div>` : '';
    const replan = isToday ? `<button class="btn soft sm" data-replan>${ic('sliders')}Điều chỉnh ngày</button>` : '';
    const automatic = dp.order?.length ? `<button class="btn ghost sm" data-auto data-date="${date}">Để Bun sắp lại</button>` : '';
    const tools = `<div class="plan-tools"><button class="btn primary sm" data-add data-date="${date}">${ic('plus')}Thêm việc</button>${replan}<button class="btn soft sm" data-addbusy data-date="${date}">Có hẹn</button>${automatic}<button class="btn ghost sm" data-plansettings title="Giờ làm việc và nhịp nghỉ" aria-label="Thiết lập lịch">${ic('timer')}</button></div>`;
    return { why, lateBar, tools, footer: dayFooter(isToday, noon) };
  }
  function dayFooter(isToday, noon) {
    if (!isToday) return '<p class="hint">Đây là lịch dự kiến. Sáng mai Bun sẽ tính lại theo giờ bạn thực sự bắt đầu.</p>';
    const noonButton = P().nowMin() >= noon
      ? `<button class="btn soft" data-noon>${ic('sun')}Nhìn lại buổi sáng</button>`
      : '';
    return `<div class="tab-foot">${noonButton}<button class="btn soft" data-summary>${ic('moon')}Tổng kết ngày</button></div><p class="hint">Kéo thả để đổi thứ tự. Sáu việc đầu mỗi ngày nhận đủ thưởng; xong trong thời gian đã định được thưởng thêm.</p>`;
  }

  /* ---------- Vẽ cả ngày ---------- */
  function renderDay(date, el) {
    const S = B.S, today = B.time.today(), isToday = date === today, plan = P().get(date), noon = P().toMin(S.plan.noonAt);
    const all = S.tasks.filter((t) => t.date === date), done = all.filter((t) => t.done), stt = B.tasks.stats(date);
    const pct = Math.round(stt.rate * 100), left = B.tasks.fullSlotsLeft(), late = isToday ? P().lateBy() : 0, dp = P().dayState(date);
    const adding = st.form && !st.form.id && st.form.date === date, addAt = adding ? st.form.at || 'top' : null;
    st.formShown = false;
    const moved = noticeChanges(date, plan);
    const head = dayHeader(isToday, date, all, plan, stt, pct, left);
    const chrome = dayChrome({ date, isToday, plan, percent: pct, rewardSlotsLeft: left, late, dp, noon });

    const rows = { am: '', pm: '' };
    plan.blocks.forEach((b) => { rows[b.s < noon ? 'am' : 'pm'] += b.type === 'task' ? blockRow(b, date, isToday) : restRow(b, date); });
    const shiftContext = { isToday, date, plan, noon, done, rows, addAt };
    const overIds = [], over = plan.overflow.filter((x) => (!overIds.includes(x.taskId) ? overIds.push(x.taskId) : false)).map((x) => B.tasks.get(x.taskId)).filter(Boolean);
    const skipped = all.filter((t) => !t.done && t.skipped === date);
    const topForm = addAt === 'top' ? `<ul class="tasks">${formHTML()}</ul>` : '';
    const shiftHtml = shiftSection('am', 'Ca sáng', `trước ${S.plan.noonAt}`, shiftContext) + shiftSection('pm', 'Ca chiều tối', `từ ${S.plan.noonAt}`, shiftContext);
    const overSection = overflowMarkup(over, plan, date, isToday);
    const skippedSection = skippedMarkup(skipped, isToday);
    const leftover = isToday ? leftoverMarkup() : '';
    el.innerHTML = head + chrome.lateBar + chrome.tools + leftover + topForm + chrome.why + shiftHtml + overSection + skippedSection + chrome.footer;
    st.justDone = null;
    moved.forEach((id) => $$(`.blk[data-id="${id}"]`, el).forEach((r) => r.classList.add('just-moved')));
    const inp = $('.task-form input[name=title]', el);
    if (inp && st.focusForm) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    st.focusForm = false;
  }
  function overflowMarkup(tasks, plan, date, isToday) {
    if (!tasks.length) return '';
    const end = P().fmtMin(plan.endMin), free = Math.max(0, plan.endMin - plan.stats.end);
    const why = (task) => {
      const need = P().remainingOf(task);
      if (free >= need) return `Cần ${dur(need)} liền mạch, nhưng các khoảng trống còn lại bị giờ ăn hoặc giờ hẹn chia nhỏ.`;
      return `Cần ${dur(need)}, nhưng sau các việc ưu tiên hơn chỉ còn ${dur(free)} trước ${end}.`;
    };
    // Đã qua giờ kết thúc ngày: không còn chỗ xếp, nhưng việc đã làm xong vẫn tích được (tính cho hôm nay tới ranh giới ngày)
    if (isToday && P().nowMin() >= plan.endMin - 5) {
      const late = tasks.map((task) => looseRow(task, 'over', isToday)).join('');
      return `<section class="shift"><header><span class="sh-ic">${ic('moon')}</span><h3>Còn lại hôm nay</h3><small>đã qua ${end}</small></header><p class="hint">Đã qua giờ kết thúc ngày. Việc nào bạn đã làm xong thì cứ tích hoàn thành, vẫn được tính cho hôm nay tới ${P().fmtMin(B.time.rollMin())}. Sau đó việc còn dở vẫn ở lại để bạn tick hoặc dời.</p><ul class="tasks">${late}</ul></section>`;
    }
    const dateLabel = isToday ? 'hôm nay' : 'ngày mai';
    const rows = tasks.map((task) => looseRow(task, 'over', isToday, why(task))).join('');
    return `<section class="shift"><header><h3>Chưa xếp vừa ${dateLabel}</h3><small>ngày kết thúc lúc ${end}</small></header><ul class="tasks">${rows}</ul></section>`;
  }
  // Việc dở của các ngày trước: không tự dời nữa, bạn tự tick (xu tính cho đúng ngày đó), làm hôm nay hoặc dời sang mai
  function leftoverRow(t) {
    const when = t.date === U.addDays(B.time.today(), -1) ? 'hôm qua' : U.fmtDate(t.date, true);
    const coins = B.tasks.leftReward(t).coins;
    const actions = `<button class="mini" data-act="take">Làm hôm nay</button><button class="mini" data-act="tomorrow">Dời sang mai</button><button class="mini" data-act="del">Xóa</button>`;
    return `<li class="task loose left p-${t.priority}" data-id="${t.id}"><button class="chk" data-act="leftdone" role="checkbox" aria-checked="false" aria-label="Đã xong ${esc(when)}: ${esc(t.title)}">${ic('check')}</button>
      <div class="t-main"><div class="t-title">${esc(t.title)}</div><div class="t-meta"><span class="chip-c">của ${esc(when)}</span><span class="t-reward">${ic('coin')}+${coins}</span>${chips(t)}</div><div class="blk-menu">${actions}</div></div></li>`;
  }
  function leftoverMarkup() {
    const list = B.tasks.leftovers();
    if (!list.length) return '';
    return `<section class="shift leftover"><header><span class="sh-ic">${ic('arrow')}</span><h3>Còn dở từ hôm trước</h3><small>${list.length} việc</small></header>
      <p class="hint">Việc nào bạn đã làm xong thì tick, xu vẫn được tính cho đúng ngày đó. Việc chưa làm thì chọn làm hôm nay hoặc dời sang mai.</p><ul class="tasks">${list.map(leftoverRow).join('')}</ul></section>`;
  }
  function skippedMarkup(tasks, isToday) {
    if (!tasks.length) return '';
    const rows = tasks.map((task) => looseRow(task, 'skip', isToday)).join('');
    return `<section class="shift"><header><h3>Để sau</h3><small>đã bỏ qua hôm nay</small></header><ul class="tasks">${rows}</ul></section>`;
  }

  /* ---------- Xử lý thao tác ---------- */
  function moveKey(date, key, dir, beforeKey) {
    const keys = P().get(date).blocks.filter((b) => b.type === 'task').map((b) => b.key).concat(P().get(date).overflow.map((x) => x.key));
    const i = keys.indexOf(key);
    if (i < 0) return;
    keys.splice(i, 1);
    let j = beforeKey ? keys.indexOf(beforeKey) : U.clamp(i + dir, 0, keys.length);
    if (j < 0) j = keys.length;
    keys.splice(j, 0, key);
    P().reorder(date, keys);
  }
  function completeStep(id, stepId, task, rect) {
    const result = P().stepToggle(id, stepId);
    if (result && result.coins == null) {
      B.bun.sayCat('taskDone', 2600);
      B.ui.toast(`Xong một bước của "${esc(task.title)}". Còn ${task.steps.filter((step) => !step.done).length} bước.`, { icon: 'check', ms: 3200 });
      return;
    }
    if (result) afterDone(result, rect);
  }
  function completeTask(id, task, rect) {
    st.justDone = task.done ? null : id;
    const res = B.tasks.toggle(id);
    if (!res) return;
    if (res.undone) { st.askActual = null; B.ui.toast('Đã bỏ đánh dấu, phần thưởng của việc này được thu lại.', { ms: 3200 }); B.ui.renderTabs(); } else afterDone(res, rect);
  }
  function completeBlock(row, btn) {
    const id = row.dataset.id, stepId = row.dataset.step, task = B.tasks.get(id);
    if (!task) return;
    const rect = btn.getBoundingClientRect();
    if (stepId && !task.done) return completeStep(id, stepId, task, rect);
    completeTask(id, task, rect);
  }
  function afterDone(res, r) {
    B.ui.floatText(`+${res.coins} xu`, r.left + r.width / 2, r.top);
    res.bonuses.forEach((b) => B.ui.toast(`<b>${b.label}</b>: thưởng thêm ${b.coins} xu`, { icon: 'gift' }));
    const note = res.notes.find((n) => /vừa thêm|qua \d việc/.test(n));
    if (note) B.ui.toast(note + '.', { icon: 'coin', ms: 5000 });
    if (res.time && !res.time.onTime) B.ui.toast(`Việc này mất ${res.time.actual}′ so với ${res.time.est}′ dự kiến. Bun đã ghi lại để lần sau ước lượng sát hơn.`, { icon: 'timer', ms: 5500 });
    st.askActual = res.needActual ? res.task.id : null;
    B.ui.renderTabs();
  }
  function onClick(e) {
    const t = e.target, q = (s) => t.closest(s);
    if (handleFormClick(q)) return true;
    if (handlePanelClick(q)) return true;
    const act = q('[data-act]'), row = q('.blk, .task');
    if (!act || !row) return false;
    const id = row.dataset.id, key = row.dataset.key || id, task = B.tasks.get(id), date = task ? task.date : B.time.today(), a = act.dataset.act;
    if (!task) return true;
    runTaskAction(a, { row, button: act, task, key, id, date });
    return true;
  }
  function refreshTabs(keepFocus) { if (keepFocus) { st.focusForm = true; } B.ui.renderTabs(); }
  function handleFormClick(q) {
    const add = q('[data-add]');
    if (add?.dataset.date) {
      const shift = add.dataset.shift || null;
      st.form = newForm(add.dataset.date, null, shift || 'auto'); st.form.at = shift || 'top';
      st.focusForm = true; st.menu = null; refreshTabs(); return true;
    }
    if (q('[data-cancel]')) { st.form = null; refreshTabs(); return true; }
    if (!st.form) return false;
    const formActions = [
      ['[data-shiftp]', (button) => { st.form.shiftPref = button.dataset.shiftp; }],
      ['[data-mode]', (button) => {
        const block = button.dataset.mode === 'block';
        st.form.mode = block ? 'block' : 'split';
        // Đổi sang liền mạch thì gợi ý thời lượng theo giờ, đổi lại thì về khoảng phút quen thuộc
        if (block && st.form.est < 60) st.form.est = 120;
        if (!block && st.form.est > 90 && BLOCK_DURS.includes(st.form.est)) st.form.est = 60;
      }],
      ['[data-pri]', (button) => { st.form.priority = button.dataset.pri; }],
      ['[data-dur]', (button) => { st.form.est = +button.dataset.dur; }],
      ['[data-cat]', (button) => { st.form.cat = button.dataset.cat; }],
      ['[data-load]', (button) => { st.form.load = button.dataset.load; }],
      ['[data-diff]', (button) => { st.form.diff = button.dataset.diff; }],
    ];
    for (const [selector, change] of formActions) {
      const button = q(selector);
      if (button) { change(button); refreshTabs(true); return true; }
    }
    if (!q('[data-more]')) return false;
    st.form.more = !st.form.more; refreshTabs(true); return true;
  }
  function handlePanelClick(q) {
    const panelActions = [
      ['[data-replan]', () => openAdjust()],
      ['[data-relate]', () => { P().apply(P().propose('late')); B.ui.toast('Đã sắp lại phần còn lại của ngày, bắt đầu từ bây giờ.', { icon: 'timer' }); }],
      ['[data-auto]', (button) => P().autoOrder(button.dataset.date)],
      ['[data-addbusy]', (button) => openBusy(button.dataset.date)],
      ['[data-delbusy]', (button) => { st.watch = true; P().removeBusy(button.dataset.date, button.dataset.delbusy); }],
      ['[data-plansettings]', () => openPlanSettings()],
      ['[data-noon]', () => openNoon(true)],
      ['[data-actual]', (button) => { const row = q('.task'); recordActual(row.dataset.id, +button.dataset.actual); }],
    ];
    for (const [selector, run] of panelActions) {
      const button = q(selector);
      if (button) { run(button); return true; }
    }
    return false;
  }
  function runTaskAction(action, d) {
    const changesSchedule = ['toggle', 'del', 'minus', 'plus', 'steps', 'half', 'up', 'down', 'skip', 'unskip', 'tomorrow', 'totoday', 'take'];
    if (changesSchedule.includes(action)) st.watch = true;
    const actions = {
      toggle: () => completeBlock(d.row, d.button),
      menu: () => { st.menu = st.menu === d.key ? null : d.key; refreshTabs(); },
      start: () => startBlock(d.task, d.row.dataset.step),
      ask: () => { st.askActual = d.id; refreshTabs(); },
      edit: () => { st.form = newForm(d.date, d.task); st.focusForm = true; st.menu = null; refreshTabs(); },
      del: () => B.ui.confirm('Xóa việc này?', esc(d.task.title), 'Xóa', true).then((ok) => ok && B.tasks.remove(d.id)),
      minus: () => changeEstimate(d, -15), plus: () => changeEstimate(d, 15),
      steps: () => { P().toSteps(d.id); st.menu = null; B.ui.toast(`Đã chia thành ${d.task.steps.filter((s) => !s.done).length} bước nhỏ, mỗi bước có kết quả riêng.`, { icon: 'list' }); },
      half: () => splitForToday(d.id),
      up: () => moveKey(d.date, d.key, -1), down: () => moveKey(d.date, d.key, 1),
      skip: () => { P().skipToday(d.id); st.menu = null; B.ui.toast('Đã để việc này sang một bên hôm nay. Lịch còn lại được tính lại.', { ms: 3600 }); },
      unskip: () => P().skipToday(d.id, false),
      tomorrow: () => { P().moveTomorrow(d.id); st.menu = null; B.ui.toast('Đã dời sang ngày mai.', { icon: 'arrow', ms: 3000 }); },
      leftdone: () => {
        const r = d.button.getBoundingClientRect(), res = B.tasks.completeLeft(d.task);
        if (!res) return;
        B.ui.floatText(`+${res.coins} xu`, r.left + r.width / 2, r.top);
        B.ui.toast(`Đã ghi "${esc(d.task.title)}" là xong cho ngày ${U.fmtDate(d.task.date, true)}: +${res.coins} xu.`, { icon: 'coin', ms: 4200 });
        B.ui.renderTabs();
      },
      take: () => { B.tasks.takeToday(d.task); B.ui.toast('Đã đưa vào lịch hôm nay.', { icon: 'arrow', ms: 3000 }); },
      totoday: () => { d.task.date = B.time.today(); d.task.planned = false; st.menu = null; B.store.save(); B.emit('tasks'); },
    };
    if (actions[action]) { actions[action](); }
  }
  function changeEstimate(d, delta) {
    const step = d.row.dataset.step && d.task.steps.find((item) => item.id === d.row.dataset.step);
    if (!step) { P().setEst(d.id, P().remainingOf(d.task) + (d.task.spent || 0) + delta); return; }
    step.est = U.clamp(step.est + delta, 5, 180); d.task.est = d.task.steps.reduce((sum, item) => sum + item.est, 0); B.store.save(); B.emit('tasks');
  }
  function splitForToday(id) {
    const nextTask = P().splitTask(id, 30); st.menu = null;
    B.ui.toast(nextTask ? `Hôm nay chỉ làm 30′. Phần còn lại (${dur(nextTask.est)}) đã chuyển sang ngày mai, tiến độ được giữ nguyên.` : 'Việc này đã đủ ngắn rồi.', { icon: 'arrow', ms: 5200 });
    if (!nextTask) refreshTabs();
  }
  function recordActual(id, minutes) {
    const t = B.tasks.get(id);
    if (!t || !Number.isFinite(minutes) || minutes <= 0) return;
    const r = B.tasks.setActual(t, minutes, 'user');
    st.askActual = null;
    if (r?.coins) B.ui.toast(`<b>${r.early ? 'Xong sớm hơn dự kiến' : 'Xong trong thời gian đã định'}</b>: thưởng thêm ${r.coins} xu`, { icon: 'gift' });
    else if (r && !r.onTime) B.ui.toast('Đã ghi lại. Lần sau Bun sẽ gợi ý thời lượng sát hơn cho việc tương tự.', { icon: 'timer' });
  }
  function onInput(e) {
    const el = e.target, f = st.form;
    if (el.dataset.actualinput !== undefined) return;
    if (!f || !el.closest('.task-form')) return;
    if (el.name === 'title') updateTitleInput(el, f);
    else if (el.name === 'est') updateEstimateInput(el, f);
    else if (el.name === 'catNew') f.cat = el.value.trim() || null;
    else if (el.name === 'split') f.split = el.checked;
    else if (['deadline', 'prefTime', 'dod', 'notes'].includes(el.name)) f[el.name] = el.value;
  }
  function updateTitleInput(el, form) {
    form.title = el.value;
    const hints = formHints(form), scope = $('#panel .f-scope'), guess = $('#panel .f-guess'), dod = $('#panel textarea[name=dod]');
    if (scope) scope.innerHTML = scopeLine(form, hints);
    if (guess) guess.textContent = `Bun đoán: ${hints.cat} · ${B.LOADS[hints.load]}`;
    if (dod) dod.placeholder = hints.scope;
  }
  function updateEstimateInput(el, form) {
    if (+el.value < 5) return;
    form.est = Math.round(+el.value);
    const scope = $('#panel .f-scope');
    if (scope) scope.innerHTML = scopeLine(form, formHints(form));
    $$('#panel .task-form [data-dur]').forEach((button) => button.classList.toggle('on', +button.dataset.dur === form.est));
    el.classList.add('on');
  }
  function onKey(e) {
    if (e.key === 'Enter' && e.target.dataset?.actualinput !== undefined) { e.preventDefault(); recordActual(e.target.closest('.task').dataset.id, +e.target.value); }
  }
  // Kéo thả để đổi thứ tự
  function bindDrag(panel) {
    panel.addEventListener('dragstart', (e) => { const r = e.target.closest?.('.blk'); if (!r) { return; } st.drag = r.dataset.key; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', st.drag); } catch (error_) { /* bỏ qua */ } });
    panel.addEventListener('dragend', () => { st.drag = null; $$('.blk.dragging, .blk.over', panel).forEach((r) => r.classList.remove('dragging', 'over')); });
    panel.addEventListener('dragover', (e) => { const r = e.target.closest?.('.blk'); if (!st.drag || !r) { return; } e.preventDefault(); $$('.blk.over', panel).forEach((x) => x !== r && x.classList.remove('over')); r.classList.add('over'); });
    panel.addEventListener('drop', (e) => {
      const r = e.target.closest?.('.blk');
      if (!st.drag || !r) return;
      e.preventDefault();
      const t = B.tasks.get(r.dataset.id);
      if (t && r.dataset.key !== st.drag) { st.watch = true; } if (t && r.dataset.key !== st.drag) moveKey(t.date, st.drag, 0, r.dataset.key);
      st.drag = null;
    });
  }

  /* ---------- Đếm giờ cho một khối ---------- */
  function startBlock(task, stepId) {
    const S = B.S;
    if (S.focus) return B.ui.toast('Đang có một phiên đếm giờ. Hãy kết thúc phiên đó trước.', { icon: 'timer' });
    const step = stepId && task.steps.find((s) => s.id === stepId), est = step ? step.est : P().remainingOf(task);
    // Khối liền mạch đếm giờ một mạch (tối đa 3 tiếng một phiên), việc thường theo nhịp làm và nghỉ
    B.focus.start(Math.min(est, P().isBlock(task) ? 180 : S.plan.focusLen), task.id, stepId || null);
  }
  function openTimeUp(taskId, stepId) {
    const S = B.S, t = B.tasks.get(taskId);
    if (!t || t.done) return;
    const step = stepId && t.steps.find((s) => s.id === stepId), name = esc(t.title) + (step ? ' · ' + esc(step.title) : '');
    const m = B.ui.modal({ title: 'Hết giờ của khối này', cls: 'small', html: `<p><b>${name}</b></p><p>Bạn đã làm ${dur(Math.round(t.spent))} trên ${dur(t.est)} dự kiến. ${t.spent > t.est ? 'Lâu hơn dự kiến một chút cũng không sao, Bun ghi lại để lần sau ước lượng sát hơn.' : ''}</p>
      <div class="col-btns"><button class="btn primary" data-tu="done" data-autofocus>${ic('check')}Xong rồi</button><button class="btn soft" data-tu="break">Nghỉ ${S.plan.breakLen}′ rồi làm tiếp</button><button class="btn soft" data-tu="more">Thêm 10 phút nữa</button>
      <button class="btn soft" data-tu="later">Làm tiếp lúc khác trong hôm nay</button><button class="btn ghost" data-tu="tomorrow">Dời phần còn lại sang mai</button></div><p class="hint">Dù chọn gì, thời gian đã làm vẫn được giữ.</p>` });
    m.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tu]');
      if (!b) return;
      const a = b.dataset.tu;
      m.close();
      if (a === 'done') { const res = step ? P().stepToggle(taskId, stepId) : B.tasks.complete(t); if (res?.coins != null) { res.bonuses.forEach((x) => B.ui.toast(`<b>${x.label}</b>: thưởng thêm ${x.coins} xu`, { icon: 'gift' })); B.ui.toast(`Hoàn thành "${esc(t.title)}": +${res.coins} xu.`, { icon: 'coin' }); } }
      else if (a === 'break') B.focus.start(S.plan.breakLen, taskId, stepId, 'break');
      else if (a === 'more') B.focus.start(10, taskId, stepId);
      else if (a === 'later') { if (step) { step.est = Math.max(step.est, 15); } else { t.est = P().round5(t.spent + 30); } B.store.save(); B.emit('tasks'); B.ui.toast('Đã cộng thêm thời gian và xếp lại việc này vào phần còn lại của ngày.', { icon: 'timer' }); }
      else if (a === 'tomorrow') { if (!step) { t.est = P().round5(t.spent + 30); } P().moveTomorrow(taskId); B.ui.toast('Đã dời sang mai. Phần đã làm hôm nay vẫn được ghi nhận.', { icon: 'arrow' }); }
    });
  }

  /* ---------- Điều chỉnh ngày ---------- */
  function changeText(c) {
    const t = B.tasks.get(c.taskId);
    if (!t) return '';
    if (c.action === 'shrink') return `<b>${esc(t.title)}</b>: hôm nay chỉ làm ${c.to}′, phần còn lại (${dur(c.rest)}) để ngày mai.`;
    if (c.action === 'tomorrow') return `<b>${esc(t.title)}</b>: dời sang ngày mai.`;
    return `<b>${esc(t.title)}</b>: làm được một phần, các bước còn lại để hôm sau.`;
  }
  function planPreview(plan) {
    const rows = plan.blocks.map((b) => {
      const t = b.type === 'task' && B.tasks.get(b.taskId), step = t && b.stepId && t.steps.find((s) => s.id === b.stepId);
      let title = esc(b.title), duration = dur(b.e - b.s);
      if (t) {
        title = esc(t.title);
        if (step) title += ' · ' + esc(step.title);
        duration = dur(b.est) + (t.load === 'deep' ? ' · sâu' : ' · nhẹ');
      }
      return `<li class="${b.type}"><span>${P().fmtMin(b.s)}</span><b>${title}</b><small>${duration}</small></li>`;
    }).join('');
    return rows ? `<ul class="mini-plan">${rows}</ul>` : '<p class="empty">Không còn khối việc nào. Bạn có thể nghỉ ngơi.</p>';
  }
  function openAdjust() {
    const S = B.S;
    let kind = 'late', prm = {}, pr = P().propose('late');
    const m = B.ui.modal({ title: 'Điều chỉnh ngày hôm nay' });
    const draw = () => {
      const now = P().nowMin();
      let busyForm = '', lessForm = '', tiredNote = '';
      if (kind === 'busy') {
        const start = P().fmtMin(prm.s != null ? prm.s : now), end = P().fmtMin(prm.e != null ? prm.e : now + 60);
        busyForm = `<div class="f-line"><label class="f-lbl" for="bzS">Từ</label><input type="time" id="bzS" value="${start}"><label class="f-lbl" for="bzE">đến</label><input type="time" id="bzE" value="${end}"><input type="text" id="bzT" class="f-txt on" maxlength="40" placeholder="việc gì" value="${esc(prm.title || '')}"></div>`;
      }
      if (kind === 'less') {
        const durations = [60, 120, 180, 240].map((x) => `<button class="pill ${prm.minutes === x ? 'on' : ''}" data-less="${x}">${x / 60} giờ</button>`).join('');
        lessForm = `<div class="f-line"><span class="f-lbl">Mình chỉ còn</span>${durations}</div>`;
      }
      if (kind === 'tired') tiredNote = '<p class="hint" style="margin:0 0 8px">Khi mệt, các phiên tập trung được rút còn tối đa 30 phút và việc sâu chưa gấp sẽ được thu nhỏ.</p>';
      const changeItems = pr.changes.map((c) => `<li>${ic('arrow')}<span>${changeText(c)}</span></li>`).join('');
      const changeList = pr.changes.length ? `<ul class="tips">${changeItems}</ul>` : '<p class="empty">Không cần bỏ bớt việc nào, chỉ dời giờ cho hợp lý.</p>';
      m.render(`<p>Chuyện gì đang xảy ra? Bun sẽ sắp lại phần còn lại cho vừa sức.</p>
        <div class="seg">${[['late', 'Bắt đầu trễ'], ['tired', 'Đang mệt'], ['busy', 'Có việc đột xuất'], ['less', 'Còn ít thời gian']].map((k) => `<button data-kind="${k[0]}" class="${kind === k[0] ? 'on' : ''}">${k[1]}</button>`).join('')}</div>
        ${busyForm}${lessForm}${tiredNote}
        <h3 class="sec-title" style="margin-top:6px">Thay đổi đề xuất</h3>${changeList}
        <h3 class="sec-title">Lịch còn lại</h3>${planPreview(pr.plan)}
        <p class="hint">Một việc lỡ không làm hỏng cả ngày. Việc Gấp & Quan trọng và việc có hạn hôm nay luôn được giữ lại.</p>
        <div class="row end"><button class="btn ghost" data-close>Thôi</button><button class="btn primary" data-apply data-autofocus>Áp dụng lịch này</button></div>`);
    };
    const recalc = () => { const sE = $('#bzS', m.body); if (kind === 'busy' && sE) { prm.s = P().toMin(sE.value); prm.e = Math.max(prm.s + 10, P().toMin($('#bzE', m.body).value)); prm.title = $('#bzT', m.body).value; } if (kind === 'less' && !prm.minutes) { prm.minutes = 120; } if (kind === 'busy' && prm.s == null) { prm.s = P().nowMin(); prm.e = prm.s + 60; } pr = P().propose(kind, prm); draw(); };
    draw();
    m.body.addEventListener('click', (e) => {
      const k = e.target.closest('[data-kind]'), l = e.target.closest('[data-less]');
      if (k) { kind = k.dataset.kind; prm = {}; return recalc(); }
      if (l) { prm.minutes = +l.dataset.less; return recalc(); }
      if (e.target.closest('[data-apply]')) { if (kind === 'busy') { const sE = $('#bzS', m.body); prm.s = P().toMin(sE.value); prm.e = Math.max(prm.s + 10, P().toMin($('#bzE', m.body).value)); prm.title = $('#bzT', m.body).value; pr = P().propose(kind, prm); } P().apply(pr); m.close(); B.ui.toast('Đã sắp lại ngày hôm nay. Cứ làm từng khối một.', { icon: 'check' }); if (S.bun && !S.bun.away) B.bun.say('Không sao đâu, mình làm lại từ đây nha.', 4200); }
    });
    m.body.addEventListener('change', (e) => { if (['bzS', 'bzE'].includes(e.target.id)) recalc(); });
  }
  function openBusy(date) {
    const now = date === B.time.today() ? P().nowMin() : 14 * 60;
    const m = B.ui.modal({ title: 'Thêm việc đã hẹn', cls: 'small', html: `<p>Khoảng thời gian này sẽ được để trống, các khối việc tự chảy quanh nó.</p>
      <div class="f-line"><label class="f-lbl" for="bS">Từ</label><input type="time" id="bS" value="${P().fmtMin(Math.ceil(now / 30) * 30)}"><label class="f-lbl" for="bE">đến</label><input type="time" id="bE" value="${P().fmtMin(Math.ceil(now / 30) * 30 + 60)}"></div>
      <input type="text" id="bT" class="f-txt on" style="width:100%;margin-top:8px" maxlength="40" placeholder="Ví dụ: học trên lớp, đi khám, gặp bạn">
      <div class="row end"><button class="btn ghost" data-close>Thôi</button><button class="btn primary" data-ok data-autofocus>Thêm</button></div>` });
    m.body.addEventListener('click', (e) => { if (!e.target.closest('[data-ok]')) { return; } const s = P().toMin($('#bS', m.body).value); st.watch = true; P().addBusy(date, { title: $('#bT', m.body).value.trim() || 'Việc đã hẹn', s, e: Math.max(s + 10, P().toMin($('#bE', m.body).value)) }); m.close(); });
  }
  function openPlanSettings() {
    const S = B.S, p = S.plan, pat = `${p.focusLen}/${p.breakLen}`;
    const m = B.ui.modal({ title: 'Thiết lập lịch làm việc', cls: 'small', html: `<div class="f-grid">
        <label for="psS">Bắt đầu ngày</label><input type="time" id="psS" value="${p.dayStart}"><label for="psE">Kết thúc ngày</label><input type="time" id="psE" value="${p.dayEnd}">
        <p class="hint" id="psRoll" style="grid-column:1/-1;margin:0">${rollHint(p.dayStart, p.dayEnd)}</p>
        <label for="psL">Ăn trưa lúc</label><input type="time" id="psL" value="${p.lunchAt}"><label for="psLm">Nghỉ trưa (phút)</label><input type="number" id="psLm" min="0" max="180" step="5" value="${p.lunchMin}">
        <label for="psD">Ăn tối lúc</label><input type="time" id="psD" value="${p.dinnerAt}"><label for="psDm">Ăn tối (phút)</label><input type="number" id="psDm" min="0" max="180" step="5" value="${p.dinnerMin}">
        <label for="psN">Nhìn lại buổi sáng lúc</label><input type="time" id="psN" value="${p.noonAt}"></div>
      <label class="check" style="margin:8px 0"><input type="checkbox" id="psNo" ${p.noonOn ? 'checked' : ''}>Tự mở màn hình nhìn lại buổi sáng</label>
      <span class="f-lbl">Nhịp làm và nghỉ</span><div class="seg" style="margin-top:4px">${[['25/5', '25′ làm, 5′ nghỉ'], ['50/10', '50′ làm, 10′ nghỉ'], ['x', 'Tự chọn']].map((k) => `<button data-pat="${k[0]}" class="${(k[0] === pat) || (k[0] === 'x' && pat !== '25/5' && pat !== '50/10') ? 'on' : ''}">${k[1]}</button>`).join('')}</div>
      <div class="f-line"><label class="f-lbl" for="psF">Làm</label><input type="number" id="psF" class="f-num on" min="10" max="120" step="5" value="${p.focusLen}"><label class="f-lbl" for="psB">Nghỉ</label><input type="number" id="psB" class="f-num on" min="3" max="30" value="${p.breakLen}"><span class="f-lbl">phút</span></div>
      <div class="row end"><button class="btn primary" data-save data-autofocus>Lưu</button></div>` });
    m.body.addEventListener('click', (e) => {
      const pt = e.target.closest('[data-pat]');
      if (pt && pt.dataset.pat !== 'x') { const v = pt.dataset.pat.split('/'); $('#psF', m.body).value = v[0]; $('#psB', m.body).value = v[1]; $$('[data-pat]', m.body).forEach((b) => b.classList.toggle('on', b === pt)); }
      if (!e.target.closest('[data-save]')) return;
      const g = (id) => $('#' + id, m.body).value;
      const oldRoll = B.time.rollMin(), oldDay = S.day.date;
      const win = dayWindowOf(g('psS') || p.dayStart, g('psE') || p.dayEnd);
      p.dayStart = win.start; p.dayEnd = win.end; p.lunchAt = g('psL') || p.lunchAt; p.dinnerAt = g('psD') || p.dinnerAt; p.noonAt = g('psN') || p.noonAt;
      p.lunchMin = U.clamp(+g('psLm') || 0, 0, 180); p.dinnerMin = U.clamp(+g('psDm') || 0, 0, 180); p.focusLen = U.clamp(+g('psF') || 50, 10, 120); p.breakLen = U.clamp(+g('psB') || 10, 3, 30); p.noonOn = $('#psNo', m.body).checked;
      // Ranh giới ngày mới chỉ áp dụng từ ngày sau, để ngày đang dở không bị cắt ngang hay kéo lùi
      delete p.rollKeep;
      if (B.time.dayKey() !== oldDay) p.rollKeep = { min: oldRoll, until: oldDay };
      B.store.save(); m.close(); B.emit('tasks');
    });
    m.body.addEventListener('input', (e) => {
      if (!['psS', 'psE'].includes(e.target.id)) return;
      const win = dayWindowOf($('#psS', m.body).value || p.dayStart, $('#psE', m.body).value || p.dayEnd);
      $('#psRoll', m.body).innerHTML = rollHint(win.start, win.end);
    });
  }
  // Ngày làm việc có thể kéo qua nửa đêm (10:00 tới 02:00), dài từ 1 tới 20 tiếng
  function dayWindowOf(start, end) {
    const s = P().toMin(start), e0 = P().toMin(end), e = e0 <= s ? e0 + 1440 : e0;
    return { start, end: P().fmtMin(e - s <= 60 ? s + 120 : Math.min(e, s + 1200)) };
  }
  function rollHint(start, end) {
    const s = P().toMin(start), e0 = P().toMin(end), over = e0 <= s ? ' (qua nửa đêm)' : '';
    return `Ngày mới bắt đầu lúc <b>${P().fmtMin(B.time.rollFor(start, end))}</b>${over}. Trước giờ đó, việc bạn tick vẫn tính cho hôm trước.`;
  }

  /* ---------- Nhìn lại buổi sáng (mốc 12 giờ) ---------- */
  function shouldOpenNoon() {
    const S = B.S, now = P().nowMin();
    return S.plan.noonOn && !S.day.noonDone && !S.bun.away && !B.walk?.state.on && now >= P().toMin(S.plan.noonAt) && now < 20 * 60 && !S.focus && !B.ui.state.modals.length && S.seenIntro;
  }
  function openNoon(manual) {
    const S = B.S;
    if (!manual && !shouldOpenNoon()) return false;
    let energy = P().dayState(B.time.today()).energy || 'normal', pr;
    const d = P().noonData(), m = B.ui.modal({ title: 'Nhìn lại buổi sáng của bạn', cls: 'wide noon' });
    const draw = () => {
      pr = P().propose(energy === 'low' ? 'tired' : 'late', { energy });
      const mit = P().mit(pr.plan), pct = Math.round(d.rate * 100), others = pr.plan.blocks.filter((b) => b.type === 'task' && (!mit || b.key !== mit.block.key));
      const endFree = Math.max(0, pr.plan.endMin - P().nowMin());
      const morningTitle = d.doneAm.length ? `Sáng nay bạn đã xong ${d.doneAm.length} việc` : 'Buổi sáng đã qua';
      const morningPlan = d.planned.length ? `Kế hoạch buổi sáng có ${d.planned.length} việc, bạn hoàn thành ${d.doneAm.filter((t) => d.planned.includes(t)).length}.` : 'Sáng nay chưa có kế hoạch cụ thể.';
      const recordedTime = d.minutes ? `Thời gian đã ghi nhận: ${dur(Math.round(d.minutes))}.` : '';
      const completedRows = d.doneAm.map((t) => {
        const actual = t.actual ? ` <small>(${t.actual}′ / ${t.est}′)</small>` : '';
        let priority = '';
        if (t.priority === 'ui' || t.priority === 'i') priority = ' <small class="chip-p p-' + t.priority + '">' + B.PRI[t.priority].short + '</small>';
        return `<li>${esc(t.title)}${actual}${priority}</li>`;
      }).join('');
      const completedSection = d.doneAm.length ? `<h3 class="sec-title" style="margin-top:4px">Điều bạn đã làm được</h3><ul class="plain-list good">${completedRows}</ul>` : '';
      const remainingRows = d.left.slice(0, 6).map((t) => `<li>${esc(t.title)} <small>(${dur(P().remainingOf(t))})</small></li>`).join('');
      const moreRemaining = d.left.length > 6 ? `<li>và ${d.left.length - 6} việc nữa</li>` : '';
      const remainingSection = d.left.length ? `<h3 class="sec-title">Còn dang dở</h3><ul class="plain-list">${remainingRows}${moreRemaining}</ul>` : '';
      const insightRows = d.insights.map((x) => `<li>${ic('star')}<span>${esc(x)}</span></li>`).join('');
      const insightsSection = d.insights.length ? `<h3 class="sec-title">Điều rút ra</h3><ul class="tips">${insightRows}</ul>` : '';
      const changeRows = pr.changes.map((c) => `<li>${ic('arrow')}<span>${changeText(c)}</span></li>`).join('');
      const changesSection = pr.changes.length ? `<ul class="tips" style="margin-top:8px">${changeRows}</ul>` : '';
      m.render(`<div class="noon-grid"><div>
          <div class="sum-top"><div class="ring" style="--p:${pct}"><span>${d.doneAm.length}<small> việc</small></span></div><div><strong style="font:700 17px var(--font-h);color:var(--brown-d)">${morningTitle}</strong>
            <p style="margin:2px 0 0">${morningPlan} ${recordedTime}</p></div></div>
          ${completedSection}${remainingSection}${insightsSection}
        </div><div>
          <div class="noon-msg">${B.art.avatar(S.bun.outfit)}<p>Bạn vẫn còn cả buổi chiều và buổi tối. Một buổi sáng chưa hoàn hảo không quyết định cả ngày hôm nay. Bạn vẫn còn cơ hội để làm điều gì đó có ý nghĩa.</p></div>
          <span class="f-lbl">Năng lượng của bạn lúc này</span><div class="seg" style="margin-top:4px">${[['high', 'Còn khỏe'], ['normal', 'Bình thường'], ['low', 'Hơi đuối']].map((k) => `<button data-en="${k[0]}" class="${energy === k[0] ? 'on' : ''}">${k[1]}</button>`).join('')}</div>
          ${mit ? `<div class="mit"><small>Việc quan trọng nhất của nửa ngày còn lại</small><strong>${esc(mit.task.title)}</strong><span>${P().fmtMin(mit.block.s)} – ${P().fmtMin(mit.block.e)} · ${esc(mit.task.dod || '')}</span></div>` : '<p class="empty">Không còn việc nào đang chờ. Bạn có thể thêm một việc nhỏ có ý nghĩa cho buổi chiều.</p>'}
          ${others.length ? `<h3 class="sec-title">Kế hoạch chiều và tối</h3>${planPreview(pr.plan)}` : ''}
          ${changesSection}
          <p class="hint">Còn khoảng ${dur(endFree)} đến hết ngày, đã trừ giờ ăn và các quãng nghỉ.</p>
        </div></div>
        <div class="row end"><button class="btn ghost" data-skip>Mình tự sắp</button><button class="btn primary" data-use data-autofocus>${ic('sun')}Bắt đầu nửa ngày mới${S.day.noonDone ? '' : ' (+5 xu)'}</button></div>`);
    };
    draw();
    m.body.addEventListener('click', (e) => {
      const en = e.target.closest('[data-en]');
      if (en) { energy = en.dataset.en; return draw(); }
      const use = e.target.closest('[data-use]'), skip = e.target.closest('[data-skip]');
      if (!use && !skip) return;
      if (use) { pr.o.energy = energy === 'high' ? 'normal' : energy; P().apply(pr); }
      if (B.tasks.noonRitual()) B.ui.toast('Nửa ngày mới bắt đầu. Thưởng 5 xu vì đã dừng lại nhìn lại.', { icon: 'sun' });
      m.close();
      if (!S.bun.away) B.bun.cheer('day');
    });
    return true;
  }

  B.planui = { renderDay, onClick, onInput, onKey, submitForm, bindDrag, openAdjust, openNoon, shouldOpenNoon, openTimeUp, openPlanSettings, startBlock, dur, state: st };
})();
