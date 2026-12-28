const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function run(source, context) {
  vm.runInContext(fs.readFileSync(path.join(root, source), 'utf8'), context, {
    filename: path.join(root, source),
  });
}

function loadPlan() {
  const B = {
    util: {
      clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
      parseKey: (key) => new Date(`${key}T00:00:00`),
      uid: (() => { let id = 0; return () => `step-${++id}`; })(),
    },
    S: {
      plan: {
        dayStart: '09:00', dayEnd: '17:00', focusLen: 50, breakLen: 10,
        noonAt: '12:00', lunchAt: '12:00', lunchMin: 60, dinnerAt: '18:00', dinnerMin: 0,
      },
      tasks: [],
      learn: {},
    },
    now: () => Date.parse('2026-11-28T08:00:00'),
    time: { today: () => '2026-11-28', rollMin: () => 240, rollFor: () => 240 },
    tasks: { get: (id) => taskById.get(id) || null },
  };
  const taskById = new Map();
  const context = vm.createContext({ window: { B } });
  run('js/data.js', context);
  run('js/plan.js', context);
  return { B, taskById };
}

function loadTaskApp() {
  const values = new Map();
  const context = vm.createContext({
    window: { B: {} },
    localStorage: {
      getItem: (key) => values.get(key) || null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
    sessionStorage: { getItem: () => null },
    console,
  });
  run('js/data.js', context);
  run('js/state.js', context);
  const B = context.window.B;
  B.store.load();
  run('js/plan.js', context);
  run('js/tasks.js', context);
  B.store.save = () => true;
  return B;
}

function task(overrides = {}) {
  return {
    id: 'task-1', date: '2026-11-29', title: 'Viết báo cáo', est: 30,
    priority: 'i', load: 'light', diff: 'easy', cat: 'Công việc',
    deadline: null, prefTime: null, shiftPref: 'auto', done: false,
    skipped: null, spent: 0, steps: [], ...overrides,
  };
}

test('planner schedules around meals and respects a chosen afternoon shift', () => {
  const { B, taskById } = loadPlan();
  const date = '2026-11-29';
  B.S.tasks = [task(), task({ id: 'task-2', title: 'Ôn bài', shiftPref: 'pm' })];
  B.S.plan.lunchMin = 60;
  B.tasks.get = (id) => taskById.get(id) || B.S.tasks.find((item) => item.id === id) || null;

  const plan = B.plan.build(date);
  const tasks = plan.blocks.filter((block) => block.type === 'task');
  const lunch = plan.blocks.find((block) => block.type === 'meal');

  assert.equal(tasks.length, 2);
  assert.ok(lunch);
  assert.ok(tasks.find((block) => block.taskId === 'task-2').s >= 12 * 60);
  assert.ok(plan.blocks.every((block) => block.e <= plan.endMin));
});

test('planner reports work that cannot fit in the available window', () => {
  const { B } = loadPlan();
  B.S.tasks = [task()];

  const plan = B.plan.build('2026-11-29', { from: 9 * 60, endMin: 9 * 60 + 20 });

  assert.equal(plan.blocks.filter((block) => block.type === 'task').length, 0);
  assert.equal(plan.overflow.length, 1);
  assert.equal(plan.overflow[0].taskId, 'task-1');
});

test('planner helpers normalize legacy tasks and create measurable steps', () => {
  const { B } = loadPlan();
  const legacy = B.plan.norm({ title: 'Trả lời email' });
  const steps = B.plan.makeSteps('Ôn bài', 60, 30);

  assert.equal(legacy.est, 30);
  assert.equal(legacy.cat, 'Công việc');
  assert.ok(steps.length > 1);
  assert.ok(steps.every((step) => step.est > 0 && step.outcome && !step.done));
  assert.equal(B.plan.toMin('09:30'), 570);
  assert.equal(B.plan.fmtMin(570), '09:30');
});

test('planner learns estimate accuracy and suggests meaningful adjustments', () => {
  const { B } = loadPlan();
  const item = task({ cat: 'Công việc', load: 'light', est: 30 });

  assert.equal(B.plan.accuracy([item]), null);
  B.plan.learn(item, 45);
  B.plan.learn(item, 45);
  B.plan.learn(item, 45);

  const suggestion = B.plan.suggestEst('Công việc', 40);
  assert.ok(Math.abs(suggestion.ratio - 1.5) < Number.EPSILON * 2);
  assert.equal(suggestion.est, 60);
  assert.equal(suggestion.n, 3);
  assert.equal(B.plan.suggestEst('missing', 40), null);
  assert.deepEqual({ ...B.plan.accuracy([
    { done: true, actual: 45, est: 30, onTime: true },
    { done: true, actual: 15, est: 30, onTime: false },
    { done: false, actual: 20, est: 20, onTime: false },
  ]) }, { n: 2, est: 60, act: 60, ratio: 1, onTime: 1 });
});

test('plan keeps day state, reservations and scaled work in sync', () => {
  const B = loadTaskApp(), today = B.time.today();
  const { task: deep } = B.tasks.add({ title: 'Đọc tài liệu', date: today, est: 60, priority: 'u', load: 'deep' });
  const { task: light } = B.tasks.add({ title: 'Trả lời email', date: today, est: 30, priority: 'i', load: 'light' });

  const day = B.plan.dayState(today);
  assert.equal(B.plan.dayState(today), day);
  assert.deepEqual(Array.from(B.plan.units(today), (unit) => unit.key), [deep.id, light.id]);
  B.plan.addBusy(today, { title: 'Hẹn', s: 12 * 60, e: 11 * 60 });
  assert.equal(B.plan.dayState(today).busy[0].e, 12 * 60 + 10);
  B.plan.reorder(today, [light.id, deep.id]);
  assert.equal(B.plan.get(today).manual, true);
  B.plan.autoOrder(today);
  B.plan.removeBusy(today, B.plan.dayState(today).busy[0].id);
  assert.equal(B.plan.dayState(today).busy.length, 0);

  const tired = B.plan.propose('tired');
  assert.equal(tired.o.shrink[deep.id], 30);
  assert.ok(tired.changes.some((change) => change.taskId === deep.id && change.action === 'shrink'));
  B.plan.apply(tired);
  assert.ok(B.S.tasks.some((item) => item.parentId === deep.id));
  B.plan.setEst(light.id, 17);
  assert.equal(light.est, 15);
  B.plan.moveTomorrow(light.id, true);
  assert.equal(light.planned, true);
  B.plan.skipToday(light.id, false);
  assert.equal(light.skipped, null);
});

test('noon review collects morning tasks, time spent and relevant insights', () => {
  const { B } = loadPlan();
  const noon = Date.parse('2026-11-28T12:00:00');
  const completed = task({ id: 'done-am', date: '2026-11-28', done: true, doneAt: noon - 60000, actual: 45, est: 30, load: 'deep', priority: 'i' });
  const planned = task({ id: 'left-am', date: '2026-11-28', done: false, createdAt: noon - 120000, shift: 'am', planned: true, spent: 15 });
  B.S.tasks = [completed, planned];
  B.S.dayPlan = { date: '2026-11-28', amIds: [], plan: null, sig: '', order: null, busy: [], energy: 'normal', endMin: null };
  B.time.today = () => '2026-11-28';
  B.tasks.get = (id) => B.S.tasks.find((item) => item.id === id) || null;

  const review = B.plan.noonData();

  assert.deepEqual(review.doneAm.map((item) => item.id), ['done-am']);
  assert.deepEqual(review.planned.map((item) => item.id), ['done-am', 'left-am']);
  assert.deepEqual(review.left.map((item) => item.id), ['left-am']);
  assert.equal(review.minutes, 60);
  assert.equal(review.rate, 0.5);
  assert.equal(review.acc.ratio, 1.5);
  assert.ok(review.insights.some((insight) => insight.includes('150%')));
  assert.ok(review.insights.some((insight) => insight.includes('tập trung sâu')));
});

test('task updates sanitize fields, validate preferences and rescale steps', () => {
  const B = loadTaskApp();
  const { task: added } = B.tasks.add({ title: '  Viết báo cáo  ', est: 60, priority: 'ui', date: B.time.today() });
  const result = B.tasks.update(added.id, {
    title: '  Báo cáo hoàn chỉnh  ', cat: '', notes: '  Ghi chú  ', dod: '',
    load: 'deep', diff: 'hard', deadline: '', prefTime: '10:30', shiftPref: 'pm', est: 120,
  });
  const normalized = B.tasks.get(added.id);

  assert.equal(result.task.title, 'Báo cáo hoàn chỉnh');
  assert.equal(normalized.cat, 'Khác');
  assert.equal(normalized.notes, 'Ghi chú');
  assert.equal(normalized.dodAuto, true);
  assert.equal(normalized.load, 'deep');
  assert.equal(normalized.diff, 'hard');
  assert.equal(normalized.deadline, null);
  assert.equal(normalized.prefTime, '10:30');
  assert.equal(normalized.shiftPref, 'pm');
  assert.equal(normalized.est, normalized.steps.reduce((sum, step) => sum + step.est, 0));
  assert.ok(normalized.steps.length > 1);
});

test('task priority cap and daily summary reflect saved work', () => {
  const B = loadTaskApp();
  const today = B.time.today();
  const tasks = Array.from({ length: 4 }, (_, index) => B.tasks.add({ title: `Việc ${index + 1}`, priority: 'ui', date: today }).task);
  const summary = B.tasks.summary(today);

  assert.deepEqual(tasks.map((item) => item.priority), ['ui', 'ui', 'ui', 'i']);
  assert.equal(B.tasks.stats(today).total, 4);
  assert.equal(B.tasks.list(today).length, 4);
  assert.equal(summary.total, 4);
  assert.equal(summary.pri.ui[1], 3);
});

test('task rollover preserves future work and keeps unfinished work on its own day', () => {
  const B = loadTaskApp(), today = '2026-11-30', yesterday = '2026-11-29';
  B.time.today = () => today;
  const unfinished = task({ id: 'unfinished', date: yesterday, skipped: yesterday, carried: 1 });
  const completed = task({ id: 'completed', date: yesterday, done: true });
  const planned = task({ id: 'planned', date: today, planned: true });
  const future = task({ id: 'future', date: '2026-12-02' });
  B.S.tasks = [unfinished, completed, planned, future];
  B.S.day.date = yesterday;
  B.S.streak.lastDate = yesterday;
  B.S.streak.current = 2;
  let backups = 0;
  B.store.backup = () => { backups++; };
  B.store.saveNow = () => true;

  assert.equal(B.tasks.ensureDay(), true);
  assert.equal(backups, 1);
  assert.deepEqual(Array.from(B.S.tasks, (item) => item.id), ['unfinished', 'planned', 'future']);
  // Việc dở không tự dời: nó ở lại ngày của nó, chờ bạn tick, làm hôm nay hoặc dời sang mai
  assert.equal(unfinished.date, yesterday);
  assert.equal(unfinished.carried, 1);
  assert.equal(unfinished.skipped, null);
  assert.deepEqual(Array.from(B.tasks.leftovers(), (item) => item.id), ['unfinished']);
  assert.equal(planned.date, today);
  assert.equal(B.S.totals.plannedDays, 1);
  assert.equal(B.S.history[yesterday].total, 2);
  assert.equal(B.S.history[yesterday].done, 1);
  assert.equal(B.S.day.date, today);
  assert.equal(B.tasks.ensureDay(), false);

  B.time.today = () => yesterday;
  assert.equal(B.tasks.ensureDay(), true);
  assert.equal(B.S.day.date, yesterday);
});

test('task creation, removal and daily suggestions cover empty and busy days', () => {
  const B = loadTaskApp(), today = B.time.today(), calls = [];
  B.plan.nowMin = () => 13 * 60;
  B.store.save = () => calls.push('save');
  B.emit = (name) => calls.push(name);
  assert.equal(B.tasks.add({ title: '   ' }), null);
  const added = B.tasks.add({ title: '  Việc gấp  ', date: today, priority: 'invalid', load: 'unknown', diff: 'invalid', est: 0 });
  assert.equal(added.task.title, 'Việc gấp');
  assert.equal(added.task.priority, 'i');
  assert.equal(added.task.shift, 'pm');
  assert.equal(added.task.est, 30);
  assert.ok(added.task.dodAuto);
  B.S.focus = { taskId: added.task.id };
  B.tasks.remove('missing');
  B.tasks.remove(added.task.id);
  assert.equal(B.S.focus.taskId, null);
  assert.equal(B.tasks.get(added.task.id), undefined);
  assert.ok(calls.includes('save') && calls.includes('tasks'));

  const empty = B.tasks.suggestions({ total: 0, done: 0, rate: 0, am: [0, 0], pm: [0, 0], focusMin: 0 });
  assert.ok(empty.some((text) => text.includes('chưa có việc nào')));
  assert.ok(empty.some((text) => text.includes('Ngày mai chưa có kế hoạch')));
  B.tasks.add({ title: 'Việc mai', date: B.tasks.tomorrow() });
  const full = B.tasks.suggestions({ total: 8, done: 4, rate: 0.5, focusMin: 0, acc: { n: 3, ratio: 1.5 }, pri: { ui: [0, 2] }, am: [0, 2], pm: [2, 2], stuck: [{ title: 'Việc mắc lại', carried: 3 }] });
  assert.ok(full.length <= 3);
  const shift = B.tasks.suggestions({ total: 3, done: 1, rate: 0.4, focusMin: 20, pri: { ui: [0, 0] }, am: [0, 2], pm: [1, 1] });
  assert.ok(shift.some((text) => text.includes('Ca sáng hụt')));
  const evening = B.tasks.suggestions({ total: 3, done: 1, rate: 0.4, focusMin: 20, pri: { ui: [0, 0] }, am: [2, 2], pm: [0, 2] });
  assert.ok(evening.some((text) => text.includes('Ca chiều tối đuối')));
});

test('task planning can resize, split, move and skip unfinished work', () => {
  const B = loadTaskApp();
  const today = B.time.today();
  const { task: item } = B.tasks.add({ title: 'Viết báo cáo', est: 120, date: today });

  B.plan.setEst(item.id, 60);
  assert.equal(item.est, item.steps.reduce((sum, step) => sum + step.est, 0));
  assert.ok(item.steps.length > 1);
  B.plan.toSteps(item.id);
  const continuation = B.plan.splitTask(item.id, 20, true);
  assert.ok(continuation);
  assert.equal(continuation.parentId, item.id);
  assert.equal(continuation.date, B.tasks.tomorrow());

  B.plan.skipToday(item.id, true);
  assert.equal(item.skipped, today);
  B.plan.skipToday(item.id, false);
  assert.equal(item.skipped, null);
  B.plan.moveTomorrow(item.id, true);
  assert.equal(item.date, B.tasks.tomorrow());
  assert.equal(B.plan.splitTask(item.id, 600), null);
});

test('completing and undoing a task updates rewards, time and counters', () => {
  const B = loadTaskApp();
  const { task: item } = B.tasks.add({ title: 'Đọc tài liệu', est: 30, date: B.time.today() });
  B.addBond = () => {};
  B.care = () => {};
  B.mem = { add: () => {} };
  B.ach = { check: () => [] };
  B.store.saveNow = () => true;
  B.plan.learn = () => {};

  const completed = B.tasks.complete(item, { actual: 20 });
  const undone = B.tasks.uncomplete(item);

  assert.equal(completed.needActual, false);
  assert.equal(item.done, false);
  assert.equal(item.actual, null);
  assert.equal(undone.undone, true);
  assert.equal(B.S.day.rewardCount, 0);
  assert.equal(B.S.totals.tasksDone, 0);
});

test('focus sessions credit early work, cancel safely and finish timed breaks', () => {
  const B = loadTaskApp();
  let now = Date.parse('2026-11-29T09:00:00');
  B.now = () => now;
  B.addBond = () => {};
  B.care = () => {};
  B.mem = { add: () => {} };
  B.ach = { check: () => [] };
  B.store.saveNow = () => true;
  const { task: item } = B.tasks.add({ title: 'Đọc tài liệu', est: 30, date: B.time.today() });

  B.focus.start(10, item.id);
  now += 5 * 60000;
  assert.equal(B.focus.elapsedMin(), 5);
  const finished = B.focus.finishEarly();
  assert.equal(finished.minutes, 5);
  assert.equal(item.spent, 5);
  assert.equal(B.S.sessions.at(-1).done, true);

  B.focus.start(10, item.id);
  now += 2 * 60000;
  B.focus.cancel();
  assert.equal(B.S.focus, null);
  assert.equal(item.spent, 7);

  B.focus.start(1, null, null, 'break');
  now += 60000;
  assert.equal(B.focus.tick().type, 'breakEnd');
  assert.equal(B.focus.remaining(), 0);
});

test('backup parser rejects malformed payloads and accepts valid app exports', () => {
  const B = loadTaskApp();
  const exported = JSON.parse(B.store.exportText());

  assert.throws(() => B.store.parseImport('{'), /JSON hợp lệ/);
  assert.throws(() => B.store.parseImport(JSON.stringify({ app: 'other', state: {} })), /không phải tệp sao lưu/);
  assert.deepEqual(B.store.parseImport(JSON.stringify(exported)), B.S);
});

test('state recovery restores backup and migrates legacy pet data', () => {
  const bornAt = Date.now() - 45 * 86400000;
  const saved = new Map([
    ['hien-nha-bun:v1', '{broken'],
    ['hien-nha-bun:v1:backup', JSON.stringify({ v: 1, bun: { bornAt, stats: { hunger: 50 } }, tasks: [], house: { owned: [] } })],
  ]);
  const context = vm.createContext({
    window: { B: {} }, console,
    localStorage: { getItem: (key) => saved.get(key) || null, setItem: (key, value) => saved.set(key, value) },
    sessionStorage: { getItem: () => null },
    setTimeout: () => 1, clearTimeout() {},
  });
  run('js/state.js', context);
  const B = context.window.B, state = B.store.load();

  assert.equal(B.restoredFromBackup, true);
  assert.equal(B.isFirstRun, false);
  assert.equal(state.v, 2);
  assert.equal(state.bun.frame, state.bun.weight);
  assert.ok(state.bun.frame > 2 && state.bun.frame < 3);
  assert.equal(state.bun.stats.hunger, 50);
  assert.equal(state.habit.hours.length, 24);

  const now = B.now();
  const imported = { ...state, lastTick: now - 5000, lastCareAt: now - 9000, focus: { kind: 'work' } };
  B.store.applyImport(imported);
  assert.equal(B.S, imported);
  assert.equal(imported.focus, null);
  assert.ok(Math.abs(imported.lastTick - B.now()) < 20);
  assert.equal(imported.lastCareAt, imported.lastTick - 4000);
});

test('coin rewards repay debt and refunds cannot create coins', () => {
  const B = loadTaskApp();
  B.S.coins = 2;
  B.S.debt = 5;
  assert.equal(B.earn(7), 7);
  assert.equal(B.S.debt, 0);
  assert.equal(B.S.coins, 4);
  assert.equal(B.spend(5), false);
  assert.equal(B.spend(3), true);
  B.refund(7);
  assert.equal(B.S.coins, 0);
  assert.equal(B.S.debt, 6);
  assert.equal(B.S.day.coinsEarned, 0);
  assert.equal(B.S.totals.coinsEarned, 0);
});

test('Bun state selects moods, traits, memories, rewards and the next generation', () => {
  const B = loadTaskApp();
  const stats = B.S.bun.stats;
  Object.assign(stats, { hunger: 10, thirst: 80, joy: 80, energy: 80 });
  assert.equal(B.mood(), 'needy');
  Object.assign(stats, { hunger: 80, joy: 80 }); B.S.bun.stress = 70;
  assert.equal(B.mood(), 'stressed');
  B.S.bun.stress = 0; stats.joy = 20;
  assert.equal(B.mood(), 'sad');
  stats.joy = 80; stats.hunger = 45;
  assert.equal(B.mood(), 'hungry');
  stats.hunger = 80; stats.energy = 10;
  assert.equal(B.mood(), 'sleepy');
  stats.energy = 80;
  assert.equal(B.mood(), 'happy');
  Object.assign(stats, { hunger: 60, thirst: 60, joy: 50, energy: 60 });
  assert.equal(B.mood(), 'ok');

  const bun = B.S.bun;
  bun.counters.play = 10; bun.counters.pet = 30; bun.counters.treat = 8;
  B.S.habit.hours.fill(0); B.S.habit.hours[6] = 5; B.S.habit.hours[7] = 5; B.S.habit.hours[8] = 5;
  assert.deepEqual([...B.traits()].map((trait) => trait.name), ['Ham chơi', 'Quấn chủ', 'Háu ăn']);
  const memory = B.mem.add({ key: 'first-note', title: 'Một kỷ niệm', text: 'Bun ở bên cửa sổ.' });
  assert.ok(memory.id);
  assert.equal(B.mem.add({ key: 'first-note', title: 'Trùng lặp' }), null);

  B.ACH = [{ id: 'first', name: 'Bắt đầu', desc: 'Một bước nhỏ', check: () => true, reward: { coins: 2, ticket: 1, trophy: 'paw' } }];
  B.TROPHIES = { paw: 'Cúp dấu chân' };
  B.S.achievements = {}; B.S.house.trophies = []; B.S.tickets = 1;
  assert.equal(B.ach.check().length, 1);
  assert.equal(B.S.tickets, 2);
  assert.deepEqual([...B.S.house.trophies], ['paw']);
  assert.equal(B.ach.rewardText(B.ACH[0]), '2 xu · Cúp dấu chân · 1 vé xe về nhà');

  bun.name = 'Mây';
  B.store.saveNow = () => true;
  const fresh = B.gen.next();
  assert.equal(fresh.gen, 2);
  assert.equal(fresh.name, 'Mây');
  assert.equal(B.S.generations[0].name, 'Mây');
});

test('shop purchases check coins and house level before furniture upgrades', () => {
  const B = loadTaskApp();
  B.S.coins = 5000;
  assert.equal(B.shop.buy('missing').ok, false);
  assert.equal(B.shop.buy('bed3').reason, 'level');
  assert.equal(B.shop.buy('plant1').ok, true);
  assert.equal(B.shop.owns('plant1'), true);
  assert.equal(B.shop.placed(B.item('plant1')), true);
  B.shop.use('plant1');
  assert.equal(B.shop.placed(B.item('plant1')), false);
  B.shop.use('plant1');
  assert.equal(B.shop.placed(B.item('plant1')), true);
  assert.equal(B.shop.buy('toy_ball').ok, true);
  assert.equal(B.shop.placed(B.item('toy_ball')), true);
  assert.equal(B.shop.use('toy_ball'), undefined);

  assert.equal(B.shop.upgrade().level.level, 2);
  assert.equal(B.S.house.level, 2);
  assert.equal(B.shop.buy('bed3').ok, true);
  assert.equal(B.shop.placed(B.item('bed3')), true);
  B.S.coins = 0;
  assert.equal(B.shop.buy('plant2').reason, 'coins');
  assert.equal(B.shop.upgrade().reason, 'coins');
  B.rest.set(true, 2);
  assert.equal(B.rest.activeAt(B.now() + 86400000), true);
  assert.equal(B.rest.activeAt(B.now() + 2 * 86400000 + 1), false);
  B.rest.set(false);
  assert.equal(B.rest.activeAt(B.now()), false);
});

test('simulation applies caretaker rest, ends expired rest and ignores clock rollback', () => {
  const B = loadTaskApp(), base = Date.parse('2026-01-01T10:00:00'), ended = [];
  B.S.lastTick = base;
  B.S.lastCareAt = base;
  B.S.bun.away = null;
  B.S.bun.stats.hunger = 20;
  B.S.settings.rest = { on: true, since: base, until: base + 1800000 };
  B.on('restEnded', () => ended.push(true));

  assert.equal(B.sim.advance(base + 3600000), 3600000);
  assert.equal(B.S.settings.rest.on, false);
  assert.deepEqual(ended, [true]);
  assert.equal(B.S.lastCareAt, base + 1800000);
  assert.ok(B.S.restDays['2026-01-01']);
  const hunger = B.S.bun.stats.hunger;
  assert.equal(B.sim.advance(base + 3000000), 0);
  assert.equal(B.S.lastTick, base + 3000000);
  assert.equal(B.S.bun.stats.hunger, hunger);
});

function loadPlanUi({ tasks = [], blocks = [], overflow = [], elements = {} } = {}) {
  const today = '2026-11-28';
  const plan = { summary: ['Ưu tiên việc quan trọng'], blocks, overflow, stats: { work: 30, end: 1020 }, madeAt: 1 };
  const B = {
    util: {
      $: (selector) => elements[selector] || null,
      $$: (selector) => elements[selector] || [],
      clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
      esc: (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])),
      fmtDate: (date) => date,
    },
    S: { plan: { noonAt: '12:00', noonOn: true, cats: [] }, tasks, focus: null, day: { noonDone: false }, bun: { away: false }, seenIntro: true },
    PRI: { i: { short: 'Quan trọng', coins: 22 } },
    RULES: { planBonus: 1.2 },
    icon: (name) => `<i>${name}</i>`,
    time: { today: () => today, rollMin: () => 240, rollFor: () => 240, dayKey: () => today },
    plan: {
      get: () => plan,
      isBlock: (task) => task?.mode === 'block',
      MAX_EST: 960,
      lateBy: () => 30,
      dayState: () => ({ order: ['task-1'] }),
      toMin: (time) => { const [hours, minutes] = time.split(':').map(Number); return hours * 60 + minutes; },
      nowMin: () => 13 * 60,
      fmtMin: (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
      remainingOf: () => 30,
    },
    tasks: { stats: () => ({ rate: 0, total: tasks.length, done: 0 }), fullSlotsLeft: () => 6, leftovers: () => [], leftReward: () => ({ coins: 22, slot: 1 }), get: (id) => tasks.find((item) => item.id === id) || null, preview: () => ({ coins: 22 }) },
  };
  const context = vm.createContext({ window: { B } });
  run('js/planui.js', context);
  return B;
}

function loadPureModule(source, B = { util: { clamp: (value, min, max) => Math.max(min, Math.min(max, value)), esc: String }, S: { photos: [] } }, globals = {}) {
  const context = vm.createContext({ URL, ...globals, window: { B, ...(globals.window || {}) } });
  run(source, context);
  return B;
}

function uiModalDom() {
  const dialogs = [], created = [];
  const document = {
    activeElement: null, contains: () => false,
    createElement: () => {
      const body = { innerHTML: '', handlers: {}, addEventListener(name, handler) { this.handlers[name] = handler; } };
      const element = {
        className: '', innerHTML: '', classList: { add() {} }, querySelector: () => body,
        addEventListener() {}, click() { this.clicked = true; }, remove() {},
      };
      created.push({ body, element });
      return element;
    },
  };
  const modalRoot = { appendChild(element) { dialogs.push(created.find((entry) => entry.element === element)); } };
  const toasts = { items: [], appendChild(element) { this.items.push(element); } };
  return { created, dialogs, document, modalRoot, toasts };
}

test('day renderer shows summary, late notice and today controls', () => {
  const B = loadPlanUi();
  const element = { innerHTML: '' };

  B.planui.renderDay('2026-11-28', element);

  assert.match(element.innerHTML, /Ưu tiên việc quan trọng/);
  assert.match(element.innerHTML, /Lịch đang chậm/);
  assert.match(element.innerHTML, /data-replan/);
  assert.match(element.innerHTML, /data-auto/);
  assert.match(element.innerHTML, /data-noon/);
});

test('day renderer builds task, appointment and overflow rows', () => {
  const item = task({ id: 'task-1', date: '2026-11-28', dod: 'Bản nháp xong', steps: [] });
  const B = loadPlanUi({
    tasks: [item],
    blocks: [
      { type: 'task', key: 'task-1', taskId: item.id, s: 9 * 60, e: 9 * 60 + 30, est: 30, inner: 0, reason: 'Việc quan trọng', fixed: true },
      { type: 'busy', id: 'appointment-1', s: 10 * 60, e: 10 * 60 + 30, title: 'Khám thú y' },
    ],
    overflow: [{ taskId: item.id }],
  });
  const element = { innerHTML: '' };

  B.planui.renderDay('2026-11-28', element);

  assert.match(element.innerHTML, /Bản nháp xong/);
  assert.match(element.innerHTML, /giờ cố định/);
  assert.match(element.innerHTML, /Khám thú y/);
  assert.match(element.innerHTML, /Chưa xếp vừa hôm nay/);
});

test('day renderer distinguishes completed, skipped and overdue work', () => {
  const date = '2026-11-28';
  const late = task({ id: 'late', date, title: 'Việc trễ', deadline: '2026-11-27', carried: 2, spent: 12, shift: 'am' });
  const done = task({ id: 'done', date, title: 'Việc xong', done: true, shift: 'am', actual: null });
  const skipped = task({ id: 'skipped', date, title: 'Việc để sau', skipped: date, shift: 'pm' });
  const B = loadPlanUi({ tasks: [late, done, skipped], blocks: [{ type: 'task', key: 'late', taskId: 'late', s: 540, e: 570, est: 30 }] });
  B.util.parseKey = (value) => new Date(`${value}T00:00:00`);
  B.plan.get().overflow.push({ taskId: 'late' });
  const element = { innerHTML: '' };

  B.planui.renderDay(date, element);

  assert.match(element.innerHTML, /hạn đã qua/);
  assert.match(element.innerHTML, /đã dời 2 lần/);
  assert.match(element.innerHTML, /đã làm 12′/);
  assert.match(element.innerHTML, /Ghi thời gian thực tế/);
  assert.match(element.innerHTML, /Làm lại hôm nay/);
  assert.match(element.innerHTML, /0\/3 việc hôm nay/);
});

test('planning form validates and saves a new task; noon prompt obeys state', () => {
  const B = loadPlanUi();
  let added = null;
  B.CATS = ['Cá nhân', 'Khác'];
  B.DURS = [15, 30, 45, 60, 90];
  B.PRI_ORDER = ['ui', 'i', 'u', 'n'];
  B.PRI = { i: { short: 'Quan trọng' } };
  B.DIFFS = { med: 'Vừa' };
  B.LOADS = { light: 'Việc nhẹ' };
  B.plan.nowMin = () => 13 * 60;
  B.tasks.add = (data) => { added = data; return { task: { steps: [] }, capped: false }; };
  B.ui = { renderTabs: () => {}, toast: () => {}, state: { modals: [] } };
  B.planui.state.form = { id: null, date: '2026-11-28', title: '', est: 30, priority: 'i', cat: null, load: null, diff: 'med', deadline: '', prefTime: '', dod: '', notes: '', split: false, shiftPref: 'pm' };

  B.planui.submitForm();
  assert.equal(added, null);
  assert.equal(B.planui.shouldOpenNoon(), true);

  B.planui.state.form.title = '  Đọc tài liệu  ';
  B.planui.submitForm();

  assert.equal(added.title, 'Đọc tài liệu');
  assert.equal(added.shiftPref, 'pm');
  assert.equal(B.planui.state.form.title, '');
  assert.equal(B.planui.state.focusForm, true);
  B.S.seenIntro = false;
  assert.equal(B.planui.shouldOpenNoon(), false);
  B.S.seenIntro = true;
  const blocked = [
    () => { B.S.plan.noonOn = false; },
    () => { B.S.plan.noonOn = true; B.S.day.noonDone = true; },
    () => { B.S.day.noonDone = false; B.S.bun.away = true; },
    () => { B.S.bun.away = false; B.walk = { state: { on: true } }; },
    () => { B.walk = null; B.plan.nowMin = () => 11 * 60; },
    () => { B.plan.nowMin = () => 20 * 60; },
    () => { B.plan.nowMin = () => 13 * 60; B.S.focus = {}; },
    () => { B.S.focus = null; B.ui.state.modals.push({}); },
  ];
  for (const block of blocked) { block(); assert.equal(B.planui.shouldOpenNoon(), false); }
});

test('planning form renders detailed guidance and refreshes its live hints', () => {
  const durationPills = [{ dataset: { dur: '45' }, classList: { toggle(_name, active) { this.active = active; } } }];
  const elements = {
    '#panel .f-scope': { innerHTML: '' }, '#panel .f-guess': { textContent: '' },
    '#panel textarea[name=dod]': { placeholder: '' }, '#panel .task-form [data-dur]': durationPills,
  };
  const B = loadPlanUi({ elements });
  B.CATS = ['Cá nhân', 'Khác']; B.DURS = [15, 30, 45, 60, 90]; B.PRI_ORDER = ['ui', 'i', 'u', 'n'];
  B.PRI = { ui: { short: 'Gấp' }, i: { short: 'Quan trọng' }, u: { short: 'Bình thường' }, n: { short: 'Thấp' } };
  B.DIFFS = { med: 'Vừa', hard: 'Khó' }; B.LOADS = { deep: 'Việc sâu', light: 'Việc nhẹ' };
  B.plan.guess = () => ({ cat: 'Cá nhân', load: 'deep' });
  B.plan.suggestEst = () => ({ ratio: 1.2, est: 45 });
  B.plan.scope = (title) => `Hoàn thành ${title || 'việc'}`;
  B.planui.state.form = { id: null, date: '2026-11-28', title: '<Kế hoạch>', est: 75, priority: 'ui', cat: null, load: null, diff: 'med', deadline: '', prefTime: '', dod: '', notes: '', more: true, split: true, shiftPref: 'pm' };
  const panel = { innerHTML: '' };

  B.planui.renderDay('2026-11-28', panel);
  assert.match(panel.innerHTML, /&lt;Kế hoạch&gt;/);
  assert.match(panel.innerHTML, /thường mất khoảng 1,2 lần/);
  assert.match(panel.innerHTML, /name="split" checked/);
  assert.match(panel.innerHTML, /data-shiftp="pm"/);

  B.planui.onInput({ target: { dataset: {}, name: 'title', value: 'Ôn thi', closest: () => true } });
  assert.match(elements['#panel .f-scope'].innerHTML, /Ôn thi/);
  assert.match(elements['#panel .f-guess'].textContent, /Việc sâu/);
  assert.match(elements['#panel textarea[name=dod]'].placeholder, /Ôn thi/);
  B.planui.onInput({ target: { dataset: {}, name: 'est', value: '4', closest: () => true, classList: { add() {} } } });
  assert.equal(B.planui.state.form.est, 75);
  B.planui.onInput({ target: { dataset: {}, name: 'est', value: '45', closest: () => true, classList: { add(name) { this[name] = true; } } } });
  assert.equal(B.planui.state.form.est, 45);
  assert.equal(durationPills[0].classList.active, true);
  B.planui.onInput({ target: { dataset: {}, name: 'catNew', value: '  Vườn  ', closest: () => true } });
  assert.equal(B.planui.state.form.cat, 'Vườn');
  B.planui.onInput({ target: { dataset: { actualinput: '' }, name: 'notes', value: 'ignored', closest: () => true } });
  assert.equal(B.planui.state.form.notes, '');

  let renders = 0;
  B.ui = { renderTabs: () => { renders++; } };
  const click = (matched, dataset = {}) => B.planui.onClick({ target: { closest: (selector) => selector === matched ? { dataset } : null } });
  assert.equal(click('[data-add]', { date: '2026-11-29', shift: 'pm' }), true);
  assert.equal(B.planui.state.form.date, '2026-11-29');
  assert.equal(B.planui.state.form.at, 'pm');
  assert.equal(B.planui.state.form.shiftPref, 'pm');
  assert.equal(B.planui.state.focusForm, true);
  assert.equal(click('[data-cancel]'), true);
  assert.equal(B.planui.state.form, null);
  assert.equal(renders, 2);
});

test('planning form controls, inputs and actual-time shortcut update state', () => {
  const B = loadPlanUi();
  let renders = 0, actual = null, prevented = 0;
  B.ui = { renderTabs: () => { renders++; }, toast() {} };
  B.tasks.get = (id) => ({ id });
  B.tasks.setActual = (item, minutes, source) => { actual = { id: item.id, minutes, source }; return { onTime: true }; };
  B.planui.state.form = { id: null, date: '2026-11-28', title: '', est: 30, priority: 'i', cat: null, load: null, diff: 'med', deadline: '', prefTime: '', dod: '', notes: '', split: false, more: false, shiftPref: 'auto' };
  const click = (selector, dataset = {}) => B.planui.onClick({ target: { closest: (match) => match === selector ? { dataset } : null } });

  assert.equal(click('[data-shiftp]', { shiftp: 'am' }), true);
  assert.equal(B.planui.state.form.shiftPref, 'am');
  assert.equal(click('[data-more]'), true);
  assert.equal(B.planui.state.form.more, true);
  B.planui.onInput({ target: { dataset: {}, name: 'split', checked: true, closest: () => true } });
  B.planui.onInput({ target: { dataset: {}, name: 'deadline', value: '2026-12-01', closest: () => true } });
  assert.equal(B.planui.state.form.split, true);
  assert.equal(B.planui.state.form.deadline, '2026-12-01');

  B.planui.onKey({ key: 'Enter', target: { dataset: { actualinput: '' }, value: '25', closest: () => ({ dataset: { id: 'task-1' } }) }, preventDefault: () => { prevented++; } });
  assert.deepEqual(actual, { id: 'task-1', minutes: 25, source: 'user' });
  assert.equal(prevented, 1);
  assert.equal(renders, 2);
});

test('planning form stores custom categories and splits a long new task', () => {
  const B = loadPlanUi(), calls = [], messages = [];
  B.CATS = ['Việc nhà', 'Khác']; B.DURS = [15, 30, 45, 60, 90]; B.PRI_ORDER = ['ui', 'i', 'u', 'n'];
  B.PRI = { i: { short: 'Quan trọng' } }; B.DIFFS = { med: 'Vừa' }; B.LOADS = { light: 'Việc nhẹ' };
  B.S.plan.cats = ['Cũ'];
  B.plan.makeSteps = (_title, _est, step) => [{ title: 'Bước đầu', est: step }];
  B.tasks.add = (data) => { calls.push(data); return { task: { title: data.title, steps: data.steps }, capped: true }; };
  B.ui = { renderTabs() {}, toast: (message) => messages.push(message), state: { modals: [] } };
  B.planui.state.form = { id: null, date: '2026-11-28', title: 'Dọn nhà', est: 60, priority: 'i', cat: 'Góc vườn', load: 'light', diff: 'med', deadline: '', prefTime: '', dod: '', notes: '', split: true, shiftPref: 'pm' };

  B.planui.submitForm();

  assert.deepEqual(calls[0].steps, [{ title: 'Bước đầu', est: 30 }]);
  assert.ok(B.S.plan.cats.includes('Góc vườn'));
  assert.equal(calls[0].shiftPref, 'pm');
  assert.match(messages.join(' '), /Gấp & Quan trọng/);
  assert.match(messages.join(' '), /thành 1 bước nhỏ/);
  assert.equal(B.planui.state.form.shiftPref, 'pm');
});

test('planning task actions update dates, estimates and schedule state', async () => {
  const item = task({ date: '2026-11-28', spent: 5 });
  const B = loadPlanUi({ tasks: [item] });
  const calls = [], renders = { count: 0 };
  B.ui = {
    renderTabs: () => { renders.count++; }, toast: (message) => calls.push(message),
    confirm: async () => false,
  };
  B.store = { save: () => calls.push('save') };
  B.emit = (name) => calls.push(name);
  B.plan = {
    ...B.plan, remainingOf: () => 20, setEst: (...args) => calls.push(['estimate', ...args]),
    skipToday: (...args) => calls.push(['skip', ...args]), moveTomorrow: (id) => calls.push(['tomorrow', id]),
    toSteps: (id) => calls.push(['steps', id]), splitTask: () => null,
  };
  const click = (action) => B.planui.onClick({ target: { closest: (selector) => {
    if (selector === '[data-act]') return { dataset: { act: action } };
    if (selector === '.blk, .task') return { dataset: { id: item.id, key: item.id } };
    return null;
  } } });

  click('menu');
  assert.equal(B.planui.state.menu, item.id);
  click('ask');
  assert.equal(B.planui.state.askActual, item.id);
  click('plus');
  click('minus');
  assert.deepEqual(calls.filter(Array.isArray), [['estimate', item.id, 40], ['estimate', item.id, 10]]);
  click('steps');
  click('half');
  click('skip');
  click('unskip');
  click('tomorrow');
  click('totoday');
  click('edit');
  assert.equal(B.planui.state.form.id, item.id);
  click('del');
  await Promise.resolve();
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'skip' && call[1] === item.id));
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'tomorrow'));
  assert.ok(calls.includes('save') && calls.includes('tasks'));
  assert.ok(renders.count >= 4);
});

test('plan task completion handles steps, rewards, actual time and undo', () => {
  const item = task({ id: 'complete-me', title: 'Viết kế hoạch', steps: [{ id: 'step-1', title: 'Lập dàn ý', done: false }] });
  const B = loadPlanUi({ tasks: [item] }), messages = [], floats = [], spoken = [], toggles = [];
  B.ui = { floatText: (...args) => floats.push(args), toast: (message) => messages.push(message), renderTabs: () => toggles.push('render') };
  B.bun = { sayCat: (name) => spoken.push(name) };
  const stepResults = [{ coins: null }, { coins: 4, bonuses: [], notes: [], task: item, needActual: true, time: null }];
  B.plan.stepToggle = () => stepResults.shift();
  const taskResults = [
    { task: item, coins: 6, bonuses: [{ label: 'Thưởng ca', coins: 3 }], notes: ['Việc vừa thêm đã xong ngay'], time: { onTime: false, actual: 50, est: 30 }, needActual: false },
    { undone: true },
  ];
  B.tasks.toggle = () => taskResults.shift();
  const click = (action, row = { dataset: { id: item.id, key: item.id } }) => B.planui.onClick({ target: { closest: (selector) => {
    if (selector === '[data-act]') return { dataset: { act: action }, getBoundingClientRect: () => ({ left: 10, top: 20, width: 30 }) };
    if (selector === '.blk, .task') return row;
    return null;
  } } });

  click('toggle', { dataset: { id: item.id, step: 'step-1' } });
  assert.deepEqual(spoken, ['taskDone']);
  assert.match(messages[0], /Còn 1 bước/);
  click('toggle', { dataset: { id: item.id, step: 'step-1' } });
  assert.equal(B.planui.state.askActual, item.id);
  assert.equal(floats[0][0], '+4 xu');
  click('toggle');
  assert.ok(messages.some((message) => message.includes('Thưởng ca')));
  assert.ok(messages.some((message) => message.includes('Việc vừa thêm')));
  assert.ok(messages.some((message) => message.includes('mất 50′')));
  item.done = true;
  click('toggle');
  assert.equal(messages.at(-1), 'Đã bỏ đánh dấu, phần thưởng của việc này được thu lại.');
  assert.equal(toggles.length, 3);
  assert.equal(click('toggle', { dataset: { id: 'missing' } }), true);
});

test('focus block completion keeps remaining work and offers the next action', () => {
  const item = task({ id: 'focus-task', spent: 45, est: 30 });
  const modals = [], starts = [], messages = [], calls = [];
  const B = loadPlanUi({ tasks: [item] });
  B.S.plan.focusLen = 50; B.S.plan.breakLen = 10;
  B.ui = {
    modal: (options) => {
      const handlers = {}, modal = { html: options.html || '', body: { addEventListener: (_event, handler) => { handlers.click = handler; } }, render(html) { this.html = html; }, close() { this.closed = true; } };
      modals.push({ modal, handlers }); return modal;
    },
    toast: (message) => messages.push(message),
  };
  B.plan.remainingOf = () => 40;
  B.plan.round5 = (minutes) => Math.ceil(minutes / 5) * 5;
  B.plan.moveTomorrow = (id) => calls.push(['tomorrow', id]);
  B.focus = { start: (...args) => starts.push(args), cancel() {} };
  B.tasks.complete = () => ({ coins: 5, bonuses: [] });
  B.store = { save: () => calls.push('save') };
  B.emit = (event) => calls.push(event);

  B.planui.startBlock(item);
  assert.deepEqual(starts[0], [40, item.id, null]);
  B.S.focus = { kind: 'work' };
  B.planui.startBlock(item);
  assert.match(messages.at(-1), /Đang có một phiên/);
  B.S.focus = null;

  const choose = (action) => modals.at(-1).handlers.click({ target: { closest: (selector) => selector === '[data-tu]' ? { dataset: { tu: action } } : null } });
  B.planui.openTimeUp(item.id);
  assert.match(modals.at(-1).modal.html, /Lâu hơn dự kiến/);
  choose('later');
  assert.equal(item.est, 75);
  assert.ok(calls.includes('save') && calls.includes('tasks'));

  B.planui.openTimeUp(item.id);
  choose('break');
  assert.deepEqual(starts.at(-1), [10, item.id, undefined, 'break']);
  B.planui.openTimeUp(item.id);
  choose('more');
  assert.deepEqual(starts.at(-1), [10, item.id, undefined]);
  B.planui.openTimeUp(item.id);
  choose('tomorrow');
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'tomorrow'));
  B.planui.openTimeUp(item.id);
  choose('done');
  assert.ok(messages.some((message) => message.includes('Hoàn thành')));
  item.done = true;
  B.planui.openTimeUp(item.id);
  assert.equal(modals.length, 5);
});

test('dragging a scheduled block changes its position and clears drag state', () => {
  const item = task({ date: '2026-11-28' }), handlers = {}, moved = [], classes = new Set();
  const source = { dataset: { id: item.id, key: 'task-1' }, classList: { add: (name) => classes.add(name), remove: (...names) => names.forEach((name) => classes.delete(name)) } };
  const row = { dataset: { id: item.id, key: 'task-2' }, classList: { add: (name) => classes.add(name), remove: (...names) => names.forEach((name) => classes.delete(name)) } };
  const previous = { classList: { remove() {} } };
  const B = loadPlanUi({
    tasks: [item], blocks: [{ type: 'task', key: 'task-1' }, { type: 'task', key: 'task-2' }],
    elements: { '.blk.over': [previous], '.blk.dragging, .blk.over': [source, row] },
  });
  const panel = { addEventListener: (name, handler) => { handlers[name] = handler; } };
  B.plan.reorder = (...args) => moved.push(args);
  B.planui.bindDrag(panel);
  const event = (target) => ({ target: { closest: (selector) => selector === '.blk' ? target : null }, preventDefault() {} });

  handlers.dragstart({ ...event(source), dataTransfer: { setData() {} } });
  assert.equal(B.planui.state.drag, 'task-1');
  handlers.dragover(event(row));
  assert.ok(classes.has('over'));
  handlers.drop(event(row));
  assert.deepEqual(moved, [[item.date, ['task-1', 'task-2']]]);
  assert.equal(B.planui.state.drag, null);
  handlers.dragend();
  assert.equal(classes.has('dragging'), false);
});

test('day adjustment previews and applies busy, tired and shorter-day plans', () => {
  const handlers = {}, proposed = [], applied = [], messages = [];
  const fields = { '#bzS': { value: '13:00' }, '#bzE': { value: '14:00' }, '#bzT': { value: 'Khám bệnh' } };
  const B = loadPlanUi({ elements: fields });
  const modal = { html: '', body: { addEventListener: (name, handler) => { handlers[name] = handler; } }, render(html) { this.html = html; }, close() { this.closed = true; } };
  B.S.bun = { away: false };
  B.ui = { modal: () => modal, toast: (message) => messages.push(message) };
  B.bun = { say: (message) => messages.push(message) };
  B.plan = {
    ...B.plan, nowMin: () => 780, fmtMin: (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`,
    toMin: (value) => { const [hours, minutes] = value.split(':').map(Number); return hours * 60 + minutes; },
    propose: (kind, options) => { proposed.push([kind, options]); return { changes: [], plan: { blocks: [], endMin: 1020 } }; },
    apply: (proposal) => applied.push(proposal),
  };

  B.planui.openAdjust();
  const click = (selector, dataset = {}) => handlers.click({ target: { closest: (match) => match === selector ? { dataset } : null } });
  click('[data-kind]', { kind: 'tired' });
  assert.match(modal.html, /Khi mệt/);
  click('[data-kind]', { kind: 'busy' });
  assert.match(modal.html, /Khám bệnh/);
  handlers.change({ target: { id: 'bzS' } });
  click('[data-apply]');
  assert.equal(proposed.at(-1)[0], 'busy');
  assert.equal(applied.length, 1);
  assert.ok(messages.some((message) => message.includes('sắp lại ngày hôm nay')));

  click('[data-kind]', { kind: 'less' });
  assert.match(modal.html, /Còn ít thời gian/);
  click('[data-less]', { less: '60' });
  click('[data-apply]');
  assert.equal(proposed.at(-1)[0], 'less');
  assert.equal(proposed.at(-1)[1].minutes, 60);
  assert.equal(applied.length, 2);
});

test('planner settings clamp values and keep a valid work window', () => {
  const handlers = {};
  const fields = Object.fromEntries(['psS', 'psE', 'psL', 'psLm', 'psD', 'psDm', 'psN', 'psF', 'psB', 'psNo'].map((id) => [id, { value: '', checked: true }]));
  const pattern = { dataset: { pat: '50/10' }, classList: { toggle() {} } };
  const elements = Object.fromEntries(Object.entries(fields).map(([id, field]) => [`#${id}`, field]));
  elements['[data-pat]'] = [pattern];
  const B = loadPlanUi({ elements });
  const modal = { body: { addEventListener: (name, handler) => { handlers[name] = handler; } }, close() {} };
  const saved = { count: 0, events: 0 };
  B.S.plan = { dayStart: '09:00', dayEnd: '10:00', lunchAt: '12:00', lunchMin: 60, dinnerAt: '18:00', dinnerMin: 0, noonAt: '12:00', noonOn: true, focusLen: 50, breakLen: 10, cats: [] };
  B.ui = { modal: () => modal };
  B.store = { save: () => { saved.count++; } };
  B.emit = () => { saved.events++; };

  B.planui.openPlanSettings();
  handlers.click({ target: { closest: (selector) => selector === '[data-pat]' ? pattern : null } });
  assert.equal(fields.psF.value, '50');
  assert.equal(fields.psB.value, '10');
  Object.assign(fields.psS, { value: '09:00' }); Object.assign(fields.psE, { value: '10:00' });
  fields.psLm.value = '500'; fields.psDm.value = '-4'; fields.psF.value = '300'; fields.psB.value = '1'; fields.psNo.checked = false;
  handlers.click({ target: { closest: (selector) => selector === '[data-save]' ? {} : null } });

  assert.equal(B.S.plan.dayEnd, '11:00');
  assert.equal(B.S.plan.lunchAt, '12:00');
  assert.equal(B.S.plan.lunchMin, 180);
  assert.equal(B.S.plan.dinnerMin, 0);
  assert.equal(B.S.plan.focusLen, 120);
  assert.equal(B.S.plan.breakLen, 3);
  assert.equal(B.S.plan.noonOn, false);
  assert.deepEqual(saved, { count: 1, events: 1 });
});

test('noon review shows completed work, remaining steps and applies selected energy', () => {
  const B = loadPlanUi();
  const handlers = {};
  const modal = { html: '', body: { addEventListener: (name, handler) => { handlers[name] = handler; } }, render(html) { this.html = html; }, close() { this.closed = true; } };
  const done = { id: 'done', title: 'Đã xong', actual: 25, est: 30, priority: 'i' };
  const left = Array.from({ length: 7 }, (_, i) => ({ id: `left-${i}`, title: `Còn ${i}`, dod: 'Kết quả', steps: [], priority: 'ui' }));
  const applied = [];
  B.S.plan = { noonAt: '12:00', noonOn: true, cats: [], focusLen: 50, breakLen: 10 };
  B.S.day.noonDone = false;
  B.S.totals = {};
  B.S.bun = { outfit: {}, away: false };
  B.PRI = { i: { short: 'Quan trọng' }, ui: { short: 'Gấp & Quan trọng' } };
  B.art = { avatar: () => '<svg/>' };
  B.plan = {
    ...B.plan,
    dayState: () => ({ energy: 'normal' }),
    noonData: () => ({ doneAm: [done], planned: [done], left, minutes: 35, rate: 0.5, insights: ['Một điều rút ra'] }),
    propose: (_kind, options) => ({ o: options, changes: [], plan: { blocks: [], endMin: 1000 } }),
    mit: () => ({ task: done, block: { s: 720, e: 750 } }),
    nowMin: () => 12 * 60, remainingOf: () => 15, fmtMin: (minute) => `${minute}`,
    apply: (proposal) => applied.push(proposal.o.energy),
  };
  B.ui = { modal: () => modal, toast() {}, state: { modals: [] } };
  B.tasks.noonRitual = () => true;
  B.bun = { cheer: () => { B.cheered = true; } };
  B.planui.openNoon(true);

  assert.match(modal.html, /Sáng nay bạn đã xong 1 việc/);
  assert.match(modal.html, /và 1 việc nữa/);
  assert.match(modal.html, /Một điều rút ra/);
  assert.match(modal.html, /Việc quan trọng nhất/);
  handlers.click({ target: { closest: (selector) => selector === '[data-en]' ? { dataset: { en: 'low' } } : null } });
  assert.match(modal.html, /data-en="low" class="on"/);
  handlers.click({ target: { closest: (selector) => selector === '[data-use]' ? {} : null } });
  assert.deepEqual(applied, ['low']);
  assert.equal(modal.closed, true);
  assert.equal(B.cheered, true);
});

test('noon review handles an empty morning, skipping and already claimed reward', () => {
  const B = loadPlanUi(), handlers = [], modals = [], applied = [];
  B.ui = { modal: () => {
    const item = { body: { addEventListener: (_name, handler) => handlers.push(handler) }, render(html) { this.html = html; }, close() { this.closed = true; } };
    modals.push(item); return item;
  }, toast() {}, state: { modals: [] } };
  B.S.plan = { noonAt: '12:00', noonOn: true, focusLen: 50, breakLen: 10 };
  B.S.day.noonDone = true;
  B.S.bun = { outfit: {}, away: true };
  B.PRI = {};
  B.art = { avatar: () => '<svg/>' };
  B.plan = {
    ...B.plan, dayState: () => ({}), noonData: () => ({ doneAm: [], planned: [], left: [], minutes: 0, rate: 0, insights: [] }),
    propose: (_kind, options) => ({ o: options, changes: [], plan: { blocks: [], endMin: 700 } }),
    mit: () => null, nowMin: () => 13 * 60, remainingOf: () => 0, fmtMin: (minute) => `${minute}`, apply: (proposal) => applied.push(proposal.o.energy),
  };
  B.tasks.noonRitual = () => false;
  B.bun = { cheer: () => { B.cheered = true; } };
  const action = (selector) => ({ target: { closest: (match) => match === selector ? { dataset: { en: 'high' } } : null } });

  B.planui.openNoon(true);
  assert.match(modals[0].html, /Buổi sáng đã qua/);
  assert.match(modals[0].html, /chưa có kế hoạch cụ thể/);
  assert.match(modals[0].html, /Không còn việc nào đang chờ/);
  handlers[0](action('[data-en]'));
  handlers[0](action('[data-skip]'));
  assert.equal(modals[0].closed, true);
  assert.equal(B.cheered, undefined);

  B.S.bun.away = false;
  B.tasks.noonRitual = () => true;
  B.planui.openNoon(true);
  handlers[1](action('[data-use]'));
  assert.deepEqual(applied, ['normal']);
  assert.equal(B.cheered, true);
  assert.doesNotMatch(modals[1].html, /\(\+5 xu\)/);
});

test('YouTube parser accepts supported URL formats and rejects invalid identifiers', () => {
  const B = loadPureModule('js/focusui.js', { util: { $: () => null, esc: String }, icon: () => '', plan: {} });
  const id = 'abcdefghijk';

  assert.deepEqual({ ...B.focusui.parseYT(id) }, { v: id, list: null });
  assert.deepEqual({ ...B.focusui.parseYT(`https://youtu.be/${id}?list=PL1234567890`) }, { v: id, list: 'PL1234567890' });
  assert.deepEqual({ ...B.focusui.parseYT(`youtube.com/shorts/${id}`) }, { v: id, list: null });
  assert.deepEqual({ ...B.focusui.parseYT('youtube.com/playlist?list=PL1234567890') }, { v: null, list: 'PL1234567890' });
  assert.equal(B.focusui.parseYT('https://example.com/watch?v=abcdefghijk'), null);
  assert.equal(B.focusui.parseYT('https://youtube.com/watch?v=short'), null);
});

test('YouTube player starts, saves favorites, handles errors and closes cleanly', async () => {
  const calls = [], messages = [], mini = {
    hidden: true, innerHTML: '', classList: { contains: () => false, toggle() {} },
    querySelector(selector) {
      if (selector === '.mp-video') return this.video;
      return this.controls[selector];
    },
    controls: {
      '.mp-title': { innerHTML: '' }, '[data-mp=toggle]': { innerHTML: '' }, '[data-mp=mute]': { innerHTML: '' },
    },
    video: { outerHTML: '' },
  };
  let playerOptions, resolvePlayerReady;
  const playerReady = new Promise((resolve) => { resolvePlayerReady = resolve; });
  class Player {
    constructor(_id, options) { playerOptions = options; this.destroyed = false; setImmediate(() => { options.events.onReady({ target: this }); resolvePlayerReady(); }); }
    setVolume(value) { calls.push(['volume', value]); }
    playVideo() { calls.push('play'); }
    pauseVideo() { calls.push('pause'); }
    mute() { calls.push('mute'); }
    unMute() { calls.push('unmute'); }
    destroy() { this.destroyed = true; calls.push('destroy'); }
    getVideoData() { return { title: 'Âm thanh của Bun' }; }
  }
  const nowBox = { outerHTML: '' };
  const B = loadPureModule('js/focusui.js', {
    util: { $: (selector) => selector === '#miniPlayer' ? mini : selector === '#tab-focus .yt-now' ? nowBox : null, esc: String },
    icon: (name) => `<i>${name}</i>`,
    S: { music: { last: '', vol: 67, favs: [] } },
    store: { save: () => calls.push('save') },
    ui: { toast: (message) => messages.push(message), renderTabs: () => calls.push('render'), state: { tab: 'focus' } },
    audio: { youtube: (playing) => calls.push(['audio', playing]) },
  }, { window: { YT: { Player } }, location: { protocol: 'https:', origin: 'https://app.example' }, setTimeout: (fn) => setImmediate(fn) });

  assert.equal(B.focusui.play('https://youtu.be/abcdefghijk', 'Bun ngủ'), true);
  await playerReady;
  assert.equal(playerOptions.videoId, 'abcdefghijk');
  assert.equal(playerOptions.playerVars.origin, 'https://app.example');
  assert.ok(calls.includes('play') && calls.includes('save'));
  assert.equal(B.focusui.state.ytReady, true);
  assert.match(nowBox.outerHTML, /Âm thanh của Bun/);

  playerOptions.events.onStateChange({ data: 1 });
  assert.equal(B.focusui.state.playing, true);
  B.focusui.onClick({ target: { closest: (selector) => selector === '[data-mp]' ? { dataset: { mp: 'toggle' } } : null } });
  assert.ok(calls.includes('pause'));
  B.focusui.onClick({ target: { closest: (selector) => selector === '[data-fav]' ? {} : null } });
  assert.equal(B.S.music.favs[0].title, 'Âm thanh của Bun');
  B.focusui.onClick({ target: { closest: (selector) => selector === '[data-fav]' ? {} : null } });
  assert.equal(B.S.music.favs.length, 1);
  playerOptions.events.onError({ data: 100 });
  assert.equal(B.focusui.state.errCode, 100);
  assert.match(mini.video.outerHTML, /Mở trên YouTube/);

  assert.equal(B.focusui.play('not a YouTube URL'), false);
  assert.match(messages.at(-1), /YouTube hợp lệ/);
  B.focusui.onClick({ target: { closest: (selector) => selector === '[data-mp]' ? { dataset: { mp: 'close' } } : null } });
  assert.equal(mini.hidden, true);
  assert.equal(B.focusui.state.cur, null);
});

test('focus ambience starts and fades out its Web Audio nodes', () => {
  const timers = [], calls = [], node = () => ({
    gain: { value: 1, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    frequency: { value: 0 }, connect() {}, disconnect() {}, start() { calls.push('start'); }, stop() { calls.push('stop'); },
  });
  const ctx = {
    state: 'running', currentTime: 1, sampleRate: 8, resume() {},
    createGain: node, createBiquadFilter: node, createOscillator: node,
    createBuffer: (_channels, length) => ({ getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => ({ ...node(), loop: false, buffer: null }),
  };
  const mini = { addEventListener() {} };
  const B = loadPureModule('js/focusui.js', {
    util: { $: (selector) => selector === '#miniPlayer' ? mini : null, esc: String },
    icon: () => '', S: { music: { favs: [], vol: 50, ambVol: 40 } },
    ui: { toast: (message) => calls.push(message), renderTabs() {}, state: { tab: 'home' } },
    audio: { cfg: () => ({ enabled: true }), unlock() {}, ensure: () => ctx, bus: () => node(), noise: () => ({}) },
    store: { save() {} },
  }, { setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {} });
  const toggle = (amb) => B.focusui.onClick({ target: { closest: (selector) => selector === '[data-amb]' ? { dataset: { amb } } : null } });

  toggle('rain');
  assert.ok(B.focusui.state.amb.rain);
  toggle('rain');
  timers.at(-1)();
  assert.ok(calls.includes('stop'));

  toggle('brown');
  assert.ok(B.focusui.state.amb.brown);
  toggle('brown');
  timers.at(-1)();

  toggle('fire');
  assert.ok(B.focusui.state.amb.fire);
  timers.at(-2)();
  toggle('fire');
  timers.at(-1)();
  assert.equal(B.focusui.state.amb.fire, undefined);
});

test('focus panel renders setup, session history and break states', async () => {
  const B = loadTaskApp();
  B.util.$ = () => null;
  loadPureModule('js/art.js', B);
  const clock = { textContent: '' }, ring = { style: { setProperty(name, value) { this[name] = value; } } };
  loadPureModule('js/focusui.js', B, { document: { getElementById: (id) => id === 'fClock' ? clock : id === 'fRing' ? ring : null } });
  let renders = 0;
  B.ui = { renderTabs: () => { renders++; }, toast() {}, state: { tab: 'focus' } };
  B.plan.get = () => ({ blocks: [] });
  B.S.music = { favs: [], last: '', vol: 60, ambVol: 40 };
  B.S.sessions = [];
  const panel = { innerHTML: '' };

  B.focusui.render(panel);
  assert.match(panel.innerHTML, /focus-setup/);
  assert.match(panel.innerHTML, /bắt đầu một phiên tự do/);
  assert.match(panel.innerHTML, /Lịch sử tập trung/);

  const focusTask = B.tasks.add({
    title: 'Hoàn thiện báo cáo', dod: 'Bản nháp hoàn chỉnh',
    steps: [{ id: 'report-step', title: 'Viết phần mở đầu', outcome: 'Mở đầu hoàn chỉnh', est: 25, done: false }],
  }).task;
  const focusStep = focusTask.steps[0];
  B.plan.get = () => ({ blocks: [{ type: 'task', key: `${focusTask.id}:${focusStep.id}`, taskId: focusTask.id, stepId: focusStep.id, est: 25, s: 9 * 60 }] });
  B.focusui.render(panel);
  assert.match(panel.innerHTML, /Hoàn thiện báo cáo/);
  assert.match(panel.innerHTML, /Mục tiêu của phiên/);
  B.S.focus = { kind: 'work', minutes: 25, startAt: B.now(), endAt: B.now() + 60000, taskId: focusTask.id, stepId: focusStep.id };
  B.focusui.render(panel);
  assert.match(panel.innerHTML, /Xong bước này/);
  assert.match(panel.innerHTML, /Mở đầu hoàn chỉnh/);

  B.S.focus = { kind: 'break', minutes: 25, startAt: B.now(), endAt: B.now() + 60000 };
  B.focusui.render(panel);
  assert.match(panel.innerHTML, /Đang nghỉ giữa giờ/);
  assert.match(panel.innerHTML, /data-fx="skipbreak"/);
  assert.equal(clock.textContent, '01:00');
  assert.equal(ring.style['--p'], '96.0');

  const click = (selector, dataset = {}) => B.focusui.onClick({ target: { closest: (match) => match === selector ? { dataset } : null } });
  assert.equal(click('[data-flen]', { flen: '45' }), true);
  assert.equal(B.focusui.state.len, 45);
  assert.equal(click('[data-rhythm]', { rhythm: '25/5' }), true);
  assert.equal(B.S.plan.focusLen, 25);
  assert.equal(B.S.plan.breakLen, 5);
  B.focusui.onInput({ type: 'change', target: { id: 'fLen', value: '999' } });
  assert.equal(B.focusui.state.len, 180);
  B.focusui.onInput({ type: 'change', target: { id: 'fTask', value: 'task-1:step-1' } });
  assert.equal(B.focusui.state.pick, 'task-1:step-1');
  assert.equal(renders, 3);

  const starts = [], resumed = [];
  B.focus.start = (...args) => starts.push(args);
  B.focus.cancel = () => { B.cancelled = true; };
  B.planui = { startBlock: (...args) => resumed.push(args) };
  B.tasks.get = (id) => id === 'task-1' ? { id, done: false } : null;
  assert.equal(click('[data-fx]', { fx: 'start' }), true);
  assert.deepEqual(starts[0], [25, null, null]);
  assert.equal(click('[data-fx]', { fx: 'break' }), true);
  assert.deepEqual(starts[1], [5, null, null, 'break']);
  B.store.saveNow = () => { B.savedNow = true; };
  B.S.focus = { minutes: 25, endAt: 1000, taskId: 'task-1', stepId: 'step-1' };
  click('[data-fx]', { fx: 'plus5' });
  assert.equal(B.S.focus.minutes, 30);
  assert.equal(B.S.focus.endAt, 301000);
  assert.equal(B.savedNow, true);
  click('[data-fx]', { fx: 'skipbreak' });
  assert.equal(B.cancelled, true);
  assert.deepEqual(resumed[0], [{ id: 'task-1', done: false }, 'step-1']);

  let openedSettings = 0, canceled = 0, celebrated = 0;
  B.planui.openPlanSettings = () => { openedSettings++; };
  B.ui.confirm = async () => true;
  B.focus.cancel = () => { canceled++; };
  B.bun = { celebrate: () => { celebrated++; } };
  click('[data-fx]', { fx: 'settings' });
  click('[data-fx]', { fx: 'stop' });
  await Promise.resolve();
  assert.equal(openedSettings, 1);
  assert.equal(canceled, 1);

  B.tasks.get = (id) => id === focusTask.id ? focusTask : null;
  B.tasks.complete = () => ({ coins: 4, bonuses: [] });
  B.S.focus = { taskId: focusTask.id };
  click('[data-fx]', { fx: 'done' });
  assert.equal(celebrated, 1);
});

test('photo placement clamps stored positions and derives frame dimensions', () => {
  const B = loadPureModule('js/photos.js');
  const placed = B.photos.place({ size: 'm', ar: 2, x: 1.5, y: -0.2 }, 800);
  B.S = { photos: [{ id: 'photo-1', ar: 2, x: 0.5, y: 0.5, size: 'm', caption: 'Bun' }] };
  B.photos.urls['photo-1'] = 'blob:photo-1';
  const svg = B.photos.svg({ W: 800 });

  assert.deepEqual({ ...placed }, { cx: 776, cy: 96, w: 90, h: 45 });
  assert.match(svg, /blob:photo-1/);
  assert.match(svg, /<text/);
});

test('photo library handles empty imports, missing photos and capacity limits', async () => {
  const photos = Array.from({ length: 24 }, (_, index) => ({ id: `photo-${index}` }));
  const B = loadPureModule('js/photos.js', { util: { clamp: (n, min, max) => Math.max(min, Math.min(max, n)), esc: String }, S: { photos }, scene: { build: () => {} }, store: { save: () => true } });

  await B.photos.init();
  await assert.rejects(B.photos.add({}), /24 ảnh/);
  await assert.rejects(B.photos.replace('missing', {}), /Không tìm thấy ảnh/);
  await B.photos.importAll([{ id: 'bad', data: 'not-a-data-url' }]);
  B.S.photos = [];
  assert.deepEqual([...(await B.photos.exportAll())], []);
  await B.photos.remove('missing');
  assert.equal(B.S.photos.length, 0);
});

test('photo storage creates image records, exports and clears both IndexedDB stores', async () => {
  const records = new Map(), revoked = [], Blob = require('node:buffer').Blob;
  const names = new Set();
  const database = {
    objectStoreNames: { contains: (name) => names.has(name) },
    createObjectStore(name) { names.add(name); records.set(name, new Map()); },
    transaction(name) {
      const tx = {
        objectStore(store = name) {
          const entries = records.get(store);
          return {
            put: (value, id) => ({ result: (entries.set(id, value), id) }),
            get: (id) => ({ result: entries.get(id) }),
            delete: (id) => ({ result: entries.delete(id) }),
            clear: () => ({ result: entries.clear() }),
          };
        },
      };
      setImmediate(() => tx.oncomplete?.());
      return tx;
    },
  };
  const canvas = {
    getContext: () => ({ drawImage() {} }),
    toBlob: (callback) => callback(new Blob(['image'], { type: 'image/jpeg' })),
  };
  class Image {
    set src(value) { this._src = value; setImmediate(() => { this.width = 2200; this.height = 1000; this.onload(); }); }
  }
  const B = loadPureModule('js/photos.js', {
    util: { clamp: (n, min, max) => Math.max(min, Math.min(max, n)), uid: () => 'photo-1', rand: () => 1, esc: String },
    S: { photos: [] }, time: { today: () => '2026-11-29' }, store: { save() {} }, scene: { build() {} },
  }, {
    window: { indexedDB: { open: () => { const request = { result: database }; setImmediate(() => { request.onupgradeneeded(); request.onsuccess(); }); return request; } } },
    indexedDB: { open: () => { const request = { result: database }; setImmediate(() => { request.onupgradeneeded(); request.onsuccess(); }); return request; } },
    Image, Blob, document: { createElement: () => canvas }, setTimeout, clearTimeout, atob: (value) => Buffer.from(value, 'base64').toString('binary'),
    URL: { createObjectURL: () => 'blob:photo', revokeObjectURL: (url) => revoked.push(url) },
    FileReader: class { readAsDataURL() { this.result = 'data:image/jpeg;base64,aW1n'; this.onload(); } },
  });
  const photo = await B.photos.add({ type: 'image/jpeg' });
  assert.deepEqual({ id: photo.id, ar: photo.ar, date: photo.date }, { id: 'photo-1', ar: 2, date: '2026-11-29' });
  assert.equal(JSON.stringify(await B.photos.exportAll()), JSON.stringify([{ id: 'photo-1', data: 'data:image/jpeg;base64,aW1n' }]));

  await B.photos.replace(photo.id, { type: 'image/png' });
  assert.equal(revoked.length, 3);
  await B.photos.importAll([{ id: 'imported', data: 'data:image/png;base64,aW1n' }]);
  assert.equal((await B.idb.get('photos', 'imported')).type, 'image/png');
  await B.photos.init();
  await B.photos.remove(photo.id);
  await B.photos.clearAll();
  assert.equal(records.get('photos').size, 0);
  assert.equal(records.get('audio').size, 0);
});

test('illustration helpers return SVG for Bun, furniture and room thumbnails', () => {
  const B = loadPureModule('js/data.js', {});
  loadPureModule('js/art.js', B);
  const art = B.art;
  const outputs = [
    art.head({ head: 'cap', face: 'shades', neck: 'bandana_blue' }),
    art.bun({ pose: 'stand', outfit: { head: 'cap', face: 'shades', neck: 'bandana_blue' } }),
    art.portrait({}, 'sit', 'happy'), art.avatar({}), art.thumb({ id: 'bed1', slot: 'bed' }), art.rug('rug1', 120, 50),
    art.plant('plant1'), art.lamp('lamp1'), art.wall('wall1', {}), art.lights(180, 70),
    art.toy('toy_ball'), art.bowl('food', 50), art.trophy('star'), art.treasure('leaf', true),
    ...B.ITEMS.map((item) => art.thumb(item, {})),
    ...B.ITEMS.filter((item) => item.slot === 'body').map((item) => art.bun({ outfit: { body: item.id } })),
    ...Object.keys(B.TROPHIES).map((id) => art.trophy(id)),
    ...B.TREASURES.map(({ id }) => art.treasure(id, true)),
    ...[1, 2, 3, 4, 5].map((level) => art.houseThumb(level)),
  ];

  assert.ok(outputs.every((svg) => typeof svg === 'string' && svg.length > 0), outputs.map((svg) => svg.length));
  assert.ok(outputs.some((svg) => svg.includes('<svg')));
});

test('care and pet helpers keep needs within bounds and refill owned bowls', () => {
  const B = loadTaskApp();
  loadPureModule('js/care.js', B);
  loadPureModule('js/pets.js', B);
  B.S.pets = [{ id: 'pet-1', kind: 'cat', name: 'Mướp', hunger: 40, thirst: 30, joy: 50, bond: 0, items: [], bowlFood: 0, bowlWater: 0 }];
  B.S.coins = 100;
  B.store.save = () => true;
  B.scene = { build: () => {} };

  const [pet] = B.pets.list();
  B.pets.sim(1, false);
  const result = B.pets.refill(pet.id, 'food');

  assert.ok(pet.items.some((owned) => owned.id === 'cat_food' && owned.placed));
  assert.ok(pet.hunger < 40);
  assert.deepEqual({ ...result }, { ok: true, price: 12 });
  assert.equal(pet.bowlFood, 2);
  assert.equal(B.pets.bondName(60), 'Bạn thân');
});

test('pet adoption, personal items and bowls preserve ownership and room state', () => {
  const B = loadTaskApp();
  loadPureModule('js/care.js', B);
  loadPureModule('js/pets.js', B);
  B.S.coins = 2000;
  B.S.house.pos = {};
  B.scene = { layout: () => ({ W: 800 }), build: () => {} };
  B.store.save = () => true;

  const adopted = B.pets.adopt('cat');
  const [pet] = B.pets.list();
  assert.equal(adopted.ok, true);
  assert.equal(pet.kit, true);
  assert.equal(B.pets.adopt('cat').ok, false);
  assert.equal(B.pets.buy(pet.id, 'rab_hay').ok, false);

  const bed = pet.items.find((item) => item.id === 'cat_bed');
  B.S.house.pos[`pi:${bed.uid}`] = { x: 320, y: 500 };
  assert.equal(B.pets.spotOf(pet, 'bed').x, 320);
  assert.equal(B.pets.consume(pet, 'food'), true);
  assert.equal(pet.bowlFood, 0);
  assert.equal(B.pets.consume(pet, 'water'), true);
  assert.equal(pet.bowlWater, 1);

  const upgrade = B.pets.buy(pet.id, 'cat_teepee');
  assert.equal(upgrade.ok, true);
  assert.equal(bed.placed, false);
  const tent = pet.items.find((item) => item.id === 'cat_teepee');
  B.pets.place(pet.id, bed.uid, true);
  assert.equal(bed.placed, true);
  assert.equal(tent.placed, false);
  B.pets.removeItem(pet.id, bed.uid);
  assert.equal(B.S.house.pos[`pi:${bed.uid}`], undefined);
  assert.equal(B.pets.objects({ W: 800 }).some((object) => object.pet === pet), true);
  assert.equal(B.pets.refill(pet.id, 'water').ok, true);
  assert.equal(B.pets.refill('missing', 'food').ok, false);
});

test('nutrition simulation, pantry bundles and recurring health reminders work', () => {
  const B = loadTaskApp();
  loadPureModule('js/care.js', B);
  B.store.save = () => true;
  B.care = () => {};
  B.mem = { add: () => {} };
  B.S.coins = 100;
  const initialFrame = B.S.bun.frame;

  const purchase = B.pantry.buy('kibble', 5);
  const checkup = B.healthcare.add({ kind: 'check', date: B.time.today(), repeat: 3 });
  const completed = B.healthcare.done(checkup.id);
  B.nutri.simStep(24, false);
  B.nutri.logWeight();

  assert.equal(purchase.cost, 54);
  assert.equal(B.pantry.count('kibble'), 5);
  assert.equal(completed.ok, true);
  assert.ok(completed.next);
  assert.ok(B.S.bun.frame > initialFrame);
  assert.equal(B.S.bun.wlog.length, 1);
  assert.equal(B.nutri.condition().id, 'ideal');
});

test('feeding, drinking and walking enforce care limits and apply their rewards', () => {
  const B = loadTaskApp();
  loadPureModule('js/care.js', B);
  B.store.save = () => true;
  B.addBond = () => {};
  B.calm = () => {};
  B.mem = { add: () => {} };
  B.S.coins = 0;
  B.S.bun.stats.hunger = 20;
  B.S.bun.stats.thirst = 20;

  const meal = B.careActions.feed('kibble');
  assert.equal(meal.free, true);
  assert.equal(B.S.bun.stats.hunger, 55);
  assert.equal(B.careActions.feed('kibble').reason, 'coins');
  assert.equal(B.careActions.water().ok, true);
  B.S.bun.away = { at: B.now() };
  assert.equal(B.careActions.canWalk().reason, 'away');
  B.S.bun.away = false;
  B.S.bun.stats.energy = 10;
  assert.equal(B.careActions.canWalk().reason, 'tired');
  B.S.bun.stats.energy = 80;
  const walk = B.careActions.walk({ frac: 0.5, spots: 3 });
  assert.equal(walk.ok, true);
  assert.equal(B.S.day.walks, 1);
  assert.equal(B.careActions.canWalk().recent, true);

  B.S.bun.stats.hunger = 120;
  B.S.bun.stats.thirst = 95;
  assert.equal(B.careActions.feed('kibble').reason, 'full');
  assert.equal(B.careActions.water().reason, 'notThirsty');
  assert.equal(B.careActions.feed('unknown').ok, false);
  B.S.bun.stats.energy = 10;
  assert.equal(B.careActions.play().reason, 'tired');
  B.S.bun.stats.energy = 80; B.S.bun.stats.hunger = 20;
  assert.equal(B.careActions.play().reason, 'hungry');
  const previousPlays = B.S.bun.counters.play;
  B.S.bun.stats.hunger = 60;
  assert.equal(B.careActions.play().ok, true);
  B.careActions.pet();
  assert.equal(B.S.day.petCount, 1);
  assert.equal(B.S.bun.counters.play, previousPlays + 1);
  assert.equal(B.S.bun.counters.pet, 1);
});

test('scene color mixing and seasons stay deterministic; park path stays walkable', () => {
  let now = Date.parse('2026-07-01T12:00:00'), preview = 'rain';
  const B = loadPureModule('js/scene.js', {
    util: { clamp: (value, min, max) => Math.max(min, Math.min(max, value)), dateKey: () => '2026-07-01' },
    S: { house: { level: 1, pos: {} } },
    now: () => now,
    time: { get weatherPreview() { return preview; }, visualHour: () => 12 },
    art: {},
  });
  const walkBun = loadPureModule('js/walk.js', { util: { $: () => null, esc: String }, art: {}, icon: () => '' });

  assert.equal(B.scene.mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(B.scene.weather(), 'rain');
  assert.equal(B.scene.season(), 'summer');
  assert.ok(B.scene.sky(12).beam > 0);
  assert.equal(B.scene.sky(-1).dark, B.scene.sky(23).dark);
  preview = 'cloudy';
  assert.equal(B.scene.weather(), 'cloudy');
  for (const [month, season] of [[2, 'spring'], [5, 'summer'], [9, 'autumn'], [12, 'winter']]) {
    now = Date.parse(`2026-${String(month).padStart(2, '0')}-01T12:00:00`);
    assert.equal(B.scene.season(), season);
  }
  assert.ok(walkBun.walk.pathY(1500) >= 666 && walkBun.walk.pathY(1500) <= 722);
});

test('park walk gates unsafe starts and summarizes the walk on return', () => {
  const timers = [];
  const handlers = {};
  let frame;
  const overlay = { hidden: false, classList: { add() {}, remove() {} } };
  const ground = { innerHTML: '' };
  const body = { classList: { add() {}, remove() {} } };
  let permission = { ok: false, reason: 'tired' }, hour = 23, walkResult;
  const spoken = [], modals = [];
  const nodes = Object.fromEntries(['walkScene', 'world', 'wkGround', 'wkSky', 'wkSkyG', 'wkFar', 'wkMid', 'wkFg', 'wkRain', 'wkActors', 'wkSvg', 'wkBun', 'wkInfo', 'wkProg', 'wkBubble', 'wkPause'].map((id) => [id, {
    hidden: false, innerHTML: '', textContent: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {}, querySelector: () => ({ style: {} }),
    addEventListener: (name, fn) => { handlers[name] = fn; }, appendChild() {},
    getBoundingClientRect: () => ({ width: 1200, height: 800, left: 0, top: 0 }),
  }]));
  nodes.wkSvg.getScreenCTM = () => ({ inverse: () => ({}) });
  nodes.wkSvg.createSVGPoint = () => ({ matrixTransform() { return { x: this.x, y: this.y }; } });
  Object.assign(nodes.walkScene, overlay);
  Object.assign(nodes.wkGround, ground);
  const B = loadPureModule('js/walk.js', {
    util: { clamp: (v, min, max) => Math.max(min, Math.min(max, v)), esc: (s) => String(s).replaceAll('<', '&lt;').replaceAll('>', '&gt;'), $: (selector) => nodes[selector.slice(1)] },
    art: { avatar: () => '<svg/>', bun: () => '<g id="wkBun"/>' }, icon: () => '',
    S: { bun: { stats: { hunger: 70, energy: 70 }, outfit: {} } },
    careActions: {
      canWalk: () => permission,
      walk: (result) => { walkResult = result; return { delta: { joy: 8, energy: -4, stress: -3, thirst: -6 }, recent: false }; },
    },
    bun: { say: (text) => spoken.push(text), state: { pose: 'sleep' }, welcome() {} },
    time: { hour: () => hour, visualHour: () => hour }, now: () => 120000,
    scene: { sky: () => ({ top: '#fff', bot: '#eee', dark: 0 }), weather: () => 'clear', season: () => 'summer', mix: (_a, b) => b },
    ui: { closePopover() {}, modal: (modal) => modals.push(modal), state: { modals: [] } },
  }, {
    document: {
      documentElement: { classList: { contains: () => false } }, body,
      getElementById: (id) => nodes[id], querySelectorAll: () => [],
      createElement: () => nodes.walkScene, addEventListener: (name, fn) => { handlers[`document:${name}`] = fn; },
    },
    window: {}, performance: { now: () => 1000 }, cancelAnimationFrame() {}, requestAnimationFrame: (callback) => { frame = callback; return 1; },
    setTimeout: (fn) => { timers.push(fn); },
  });

  B.walk.start();
  assert.match(spoken.pop(), /mệt quá/);
  permission = { ok: true, recent: false }; hour = 23;
  B.walk.start();
  assert.match(spoken.pop(), /Khuya rồi/);

  hour = 12; B.bun.state.pose = 'stand';
  B.walk.init();
  B.walk.start();
  assert.equal(B.walk.state.on, true);
  assert.equal(overlay.hidden, false);
  assert.match(nodes.wkActors.innerHTML, /wkBun/);

  const click = (action) => {
    const button = { dataset: { wk: action }, innerHTML: '', classList: { toggle() {} } };
    handlers.click({ target: { closest: (selector) => selector === '[data-wk]' ? button : null } });
    return button;
  };
  B.S.bun.stats.energy = 20;
  click('run');
  assert.equal(B.walk.state.mode, 'walk');
  B.S.bun.stats.energy = 70; B.S.bun.stats.hunger = 70;
  click('run');
  assert.equal(B.walk.state.mode, 'run');
  const pause = click('pause');
  assert.equal(B.walk.state.paused, true);
  assert.match(pause.innerHTML, /Đi tiếp/);
  click('pause');
  assert.equal(B.walk.state.paused, false);
  handlers.click({ target: { closest: (selector) => selector === '#wkSvg' ? true : null }, clientX: 600, clientY: 700 });
  assert.equal(B.walk.state.mode, 'walk');
  assert.equal(B.walk.state.target, 600);
  frame(1100);
  assert.ok(B.walk.state.x > 300);

  Object.assign(B.walk.state, { x: 552, dir: 1, last: 1100, mode: 'walk', target: null, visited: {} });
  frame(1200);
  assert.equal(B.walk.state.mode, 'stop');
  assert.ok(B.walk.state.spots.includes('Khóm hoa ven đường'));
  Object.assign(B.walk.state, { x: 3930, dir: 1, last: 1200, mode: 'walk', target: null, visited: {} });
  frame(1300);
  assert.equal(B.walk.state.mode, 'stop');
  assert.ok(B.walk.state.spots.includes('Quả bóng lăn'));

  Object.assign(B.walk.state, { on: true, x: 2500, dist: 2200, startAt: 60000, spots: ['Khóm <hoa>'] });
  B.walk.finish('home');
  assert.equal(B.walk.state.on, false);
  assert.deepEqual({ ...walkResult }, { frac: (2500 - 300) / (5200 - 420 - 300), spots: 1 });
  assert.match(modals[0].html, /Khóm &lt;hoa&gt;/);
  assert.match(modals[0].html, /Bun hơi khát/);
  assert.equal(timers.length, 2);
  timers[1]();
  assert.equal(nodes.walkScene.hidden, true);
  assert.equal(nodes.wkGround.innerHTML, '');
});

test('room scene builds responsive layout and updates weather lighting', () => {
  const attributes = {};
  const node = (id) => ({
    id, innerHTML: '', style: {}, dataset: {}, children: [], classList: { toggle() {} },
    setAttribute: (key, value) => { attributes[`${id}.${key}`] = value; },
    appendChild(child) { this.children.push(child); }, append(child) { this.children.push(child); },
    getBoundingClientRect: () => id === 'scene' ? { width: 1200, height: 800, left: 0, top: 0 } : { width: 0, height: 0 },
  });
  const ids = ['scene', 'svgBg', 'svgActors', 'svgMul', 'svgGlow', 'sorted', 'bun', 'bowlFood', 'bowlWater', 'jarStars', 'skyTop', 'skyBot', 'sun', 'moon', 'stars', 'overcast', 'rain', 'clouds', 'amb', 'cuts', 'halos', 'beam', 'patch', 'beamC1', 'beamC2'];
  const nodes = Object.fromEntries(ids.map((id) => [id, node(id)]));
  let hour = 12, weather = 'cloudy', now = Date.parse('2026-07-01T12:00:00');
  const B = loadPureModule('js/scene.js', {
    util: { clamp: (v, min, max) => Math.max(min, Math.min(max, v)), dateKey: () => '2026-07-01', $: () => null, $$: () => [] },
    S: {
      house: { level: 4, pos: { bed: { x: 5000, y: 900 } }, placed: { curtain: 'cur0', bed: 'bed1', lamp: 'lamp1', lights: true, rug: 'rug1', plant: 'plant1' }, stored: [], owned: [], trophies: [] },
      bun: { outfit: {}, stats: { hunger: 70, thirst: 20 } }, day: { morningDone: true, eveningDone: true }, generations: [],
    },
    time: { visualHour: () => hour, today: () => '2026-07-01', get weatherPreview() { return weather; }, preview: null }, now: () => now,
    tasks: { stats: () => ({ done: 1 }) }, emit() {}, rest: { activeAt: () => false },
    art: {
      CURTAIN: { cur0: { a: '#fff', b: '#ddd' } }, rug: () => '<svg/>', bed: () => ({ back: '', front: '' }),
      lamp: () => '', plant: () => '', bun: () => '', lights: () => '', bowl: (_kind, level) => `bowl-${level}`, starPts: () => '',
    },
  }, { document: { getElementById: (id) => nodes[id] }, window: { matchMedia: () => ({ matches: false }) } });

  B.scene.build();
  assert.ok(B.scene.layout().W >= 940);
  assert.equal(B.scene.layout().bed.cx, B.scene.layout().W - 40);
  assert.equal(B.scene.layout().bed.cy, 790);
  assert.equal(nodes.bowlFood.innerHTML, 'bowl-2');
  assert.equal(nodes.bowlWater.innerHTML, 'bowl-0');
  assert.equal(B.scene.light().wx, 'cloudy');
  assert.equal(attributes['overcast.opacity'], 0.22);
  assert.equal(attributes['beam.opacity'], '0.057');

  hour = 20; weather = 'rain'; now = Date.parse('2026-07-01T20:00:00');
  const dark = B.scene.updateLight();
  assert.equal(dark.lightsOff, true);
  assert.equal(dark.fireOn, true);
  assert.equal(nodes.rain.style.display, '');
  assert.match(nodes.cuts.innerHTML, /flick/);
  assert.match(nodes.cuts.innerHTML, /r="110"/);
  assert.deepEqual({ ...B.scene.spots().bed }, { x: B.scene.layout().W - 40, y: 790 });
});

test('friend illustrations render every species and escape unknown kinds safely', () => {
  const B = loadPureModule('js/friends.js', {
    util: { clamp: (value, min, max) => Math.max(min, Math.min(max, value)) },
    S: { pets: [{ id: 'cat-1', kind: 'cat' }, { id: 'rabbit-1', kind: 'rabbit' }, { id: 'hedgehog-1', kind: 'hedgehog' }] },
  }, { performance: { now: () => 0 }, document: {} });

  assert.match(B.friends.svg(), /id="fr-cat-1"/);
  for (const kind of ['cat', 'rabbit', 'hedgehog']) {
    assert.match(B.friends.thumb(kind), /<svg/);
    assert.ok(B.friends.art(kind).length > 0);
  }
  assert.equal(B.friends.art('unknown'), '');
});

test('pet friend binding keeps actors in bounds and petting restores sleepy friends', () => {
  const pet = { id: 'cat-1', kind: 'cat', name: 'Mướp' };
  const fx = { inserted: [], insertAdjacentHTML(_where, html) { this.inserted.push(html); }, lastElementChild: { remove() {} } };
  const classes = new Set();
  const events = {}, frames = [], timers = [];
  let toy = null, consumed = 0;
  const el = {
    isConnected: true, dataset: {}, classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
    querySelector: () => ({ style: {} }), setAttribute() {},
  };
  const counts = { bond: 0, care: 0, save: 0, sort: 0, sound: [] };
  const B = loadPureModule('js/friends.js', {
    util: { clamp: (v, min, max) => Math.max(min, Math.min(max, v)), esc: String, rand: (min) => min, pick: (items) => items[0] },
    S: { pets: [pet], bun: { away: false } },
    scene: { layout: () => ({ floor: { x1: 50, x2: 900, y1: 600, y2: 760 } }), sortAll: () => { counts.sort++; } },
    pets: {
      bond: () => { counts.bond++; }, spotOf: () => ({ x: 300, y: 700 }),
      objects: () => toy ? [toy] : [], consume: () => { consumed++; },
    }, care: () => { counts.care++; }, store: { save: () => { counts.save++; } },
    friendDef: () => ({ sound: 'mew' }), audio: { play: (name) => counts.sound.push(name) }, on() {},
    time: { hour: () => 12 }, bun: { state: { x: 400, y: 700, pose: 'stand' } }, mem: { add() {} },
  }, {
    document: { documentElement: { classList: { contains: () => false } }, getElementById: () => el },
    performance: { now: () => 1000 }, requestAnimationFrame: (fn) => { frames.push(fn); return 1; }, setTimeout: (fn) => { timers.push(fn); return timers.length; },
  });
  B.on = (name, fn) => { events[name] = fn; };
  B.scene.spots = () => ({ rug: { x: 500, y: 700 }, bed: { x: 600, y: 700 }, fire: { x: 800, y: 700 } });
  B.scene.layout = () => ({ floor: { x1: 50, x2: 900, y1: 600, y2: 760 }, win: { cx: 500, w: 180, bot: 500 }, lvl: 1 });
  B.scene.light = () => ({ fireOn: false });
  B.scene.sortAll = () => { counts.sort++; };
  B.pets.spotOf = (_pet, what) => what === 'bed' ? null : ({ x: 300, y: 700 });
  B.pets.objects = () => toy ? [toy] : [];
  B.pets.consume = () => { consumed++; };
  B.friendDef = () => ({ sound: 'Mướp chào bạn' });
  el.querySelector = (selector) => selector === '.f-fx' ? fx : { style: {} };
  B.friends.init();
  assert.deepEqual([...B.friends.list().map((actor) => actor.id)], ['cat-1']);
  assert.ok(el.dataset.y >= 600 && el.dataset.y <= 760);
  const actor = B.friends.list()[0]; actor.pose = 'sleep'; el.dataset.pose = 'sleep';
  B.friends.pet('cat-1');
  assert.equal(el.dataset.pose, 'up');
  assert.equal(counts.bond, 1);
  assert.equal(counts.care, 1);
  assert.equal(counts.save, 1);
  assert.deepEqual(counts.sound, ['cat']);
  assert.equal(fx.inserted.length, 2);
  assert.equal(B.friends.nearest().id, 'cat-1');
  B.friends.greeted('cat-1');
  assert.equal(counts.bond, 2);
  B.friends.goEat('cat-1', 'food');
  const actorAfterMeal = B.friends.list()[0];
  actorAfterMeal.x = actorAfterMeal.target.x;
  actorAfterMeal.y = actorAfterMeal.target.y;
  frames.at(-1)(1200);
  timers.at(-1)();
  assert.equal(consumed, 1);

  toy = { pet, x: 700, y: 700, it: { role: 'toy' } };
  B.friends.playOwn('cat-1');
  actorAfterMeal.x = actorAfterMeal.target.x;
  actorAfterMeal.y = actorAfterMeal.target.y;
  frames.at(-1)(1400);
  assert.ok(classes.has('hop'));
  events.bunPlay();
  assert.equal(actorAfterMeal.fast, true);
  actorAfterMeal.sill = true;
  assert.equal(B.friends.nearest(), null);
  actorAfterMeal.sill = false;
  B.friends.pet('missing');
  B.friends.greeted('missing');
});

test('room inspector identifies Bun items, bowls and pet-owned equipment', () => {
  const pet = { id: 'cat-1', name: 'Mướp', items: [{ uid: 'item-1', id: 'cat_food' }] };
  const items = { bed1: { id: 'bed1', name: 'Nệm' }, toy_ball: { id: 'toy_ball', name: 'Bóng' } };
  const B = loadPureModule('js/room.js', {
    util: { $: () => null, $$: () => [], esc: String },
    S: { house: { placed: { bed: 'bed1' }, stored: ['toy_ball'] }, pets: [pet], bun: { outfit: {} } },
    item: (id) => items[id], ITEMS: [],
    pets: { list: () => [pet], item: (id) => ({ id, name: 'Bát ăn', role: 'food' }), thumb: () => '<svg/>' },
    shop: { owns: () => false }, art: { thumb: () => '<svg/>' }, icon: () => '',
  });

  assert.equal(B.room.info('bed').name, 'Nệm');
  assert.equal(B.room.info('bowlFood').type, 'bowl');
  assert.equal(B.room.info('toy_ball').type, 'toy');
  assert.equal(B.room.info('pi:item-1').store, false);
  assert.equal(B.room.info('missing'), null);
  assert.deepEqual([...B.room.stored()].map((entry) => entry.ref), ['toy:toy_ball', 'pet:cat-1:item-1']);
});

test('room editing flips and resizes furniture, then restores the room', () => {
  const builds = { scene: 0, save: 0, nudge: 0 };
  const inventory = { html: '', body: { addEventListener(_name, handler) { this.click = handler; } }, render(html) { this.html = html; } };
  const actor = {
    dataset: { obj: 'bed' },
    transform: 'translate(120,220) scale(1)',
    getAttribute: () => actor.transform,
    setAttribute: (_name, value) => { actor.transform = value; },
    getBoundingClientRect: () => ({ left: 100, top: 200, right: 200, bottom: 300 }),
    classList: { add() {}, remove() {} },
  };
  const element = () => ({ hidden: false, innerHTML: '', style: {}, events: {}, offsetWidth: 180, offsetHeight: 90, appendChild() {}, addEventListener(type, fn) { this.events[type] = fn; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) });
  const elements = Object.fromEntries(['roomEdit', 'reSel', 'reTools', 'world', 'svgActors', 'btnRoom'].map((id) => [id, element()]));
  const item = { id: 'bed1', name: 'Nệm', slot: 'bed' };
  const B = loadPureModule('js/room.js', {
    util: { $: (selector) => elements[selector.slice(1)], $$: () => [actor], esc: String, clamp: (v, min, max) => Math.max(min, Math.min(max, v)) },
    S: { house: { placed: { bed: 'bed1' }, pos: { bed: { x: 120, y: 220, s: 1, f: 0 } }, stored: [], owned: ['bed1'] }, bun: { outfit: {} } },
    item: () => item, ITEMS: [item], pets: { list: () => [] }, shop: { owns: () => true }, art: { thumb: () => '<svg/>' }, icon: () => '',
    store: { save: () => { builds.save++; } },
    ui: { closePopover() {}, toast() {}, state: {}, openShop() {}, modal: () => inventory }, on() {},
    scene: { build: () => { builds.scene++; }, fromScreen: (x, y) => ({ x, y }), layout: () => ({ W: 800 }) }, bun: { nudge: () => { builds.nudge++; } },
  }, { document: { body: { classList: { add() {}, remove() {} } }, createElement: element, addEventListener() {} } });
  B.room.init();
  B.room.enter();
  B.room.select('bed');
  const click = (action) => elements.world.events.click({ target: { closest: () => ({ dataset: { re: action } }) } });
  click('flip');
  assert.equal(B.S.house.pos.bed.f, 1);
  click('bigger');
  assert.equal(B.S.house.pos.bed.s, 1.1);
  const dragEvent = (x, y) => ({ target: { closest: (selector) => selector === '[data-obj]' ? actor : null }, button: 0, pointerId: 1, clientX: x, clientY: y, preventDefault() {} });
  elements.svgActors.events.pointerdown(dragEvent(125, 227));
  elements.svgActors.events.pointermove(dragEvent(400, 600));
  elements.svgActors.events.pointerup(dragEvent(400, 600));
  assert.deepEqual({ ...B.S.house.pos.bed }, { x: 395, y: 593, s: 1.1, f: 1 });
  B.room.select('bed');
  click('store');
  assert.equal(B.S.house.placed.bed, null);
  click('inv');
  assert.match(inventory.html, /data-ref="slot:bed1"/);
  inventory.body.click({ target: { closest: (selector) => selector === '[data-inv]' ? { dataset: { inv: 'put', ref: 'slot:bed1' } } : null } });
  assert.equal(B.S.house.placed.bed, 'bed1');
  click('done');
  assert.equal(B.room.state.on, false);
  assert.equal(builds.save, 5);
  assert.equal(builds.scene, 6);
  assert.equal(builds.nudge, 1);
});

test('audio settings migrate ambience level and expose channel controls', () => {
  const B = loadPureModule('js/audio.js', {
    util: { $: () => null, esc: String }, S: { music: { ambVol: 25 } }, icon: () => '',
  }, { document: {} });
  const config = B.audio.cfg();

  assert.equal(config.migrated, true);
  assert.equal(B.audio.level('ambience'), 0.25);
  assert.equal(B.audio.level('music'), 0.45);
  assert.equal(B.audio.tracks()[0].id, 'builtin:rain');
  B.audio.youtube(true);
  assert.equal(B.audio.state.ytPlaying, true);
});

test('audio engine generates pet sounds and follows indoor and outdoor scenes', () => {
  const timers = [], started = [];
  const node = () => ({
    gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} },
    frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 0 },
    connect() {}, start() { started.push('start'); }, stop() { started.push('stop'); },
  });
  class AudioContext {
    constructor() { this.state = 'running'; this.currentTime = 1; this.sampleRate = 8; this.destination = {}; }
    createGain() { return node(); }
    createBuffer() { return { getChannelData: () => new Float32Array(16) }; }
    createBufferSource() { return { ...node(), buffer: null, loop: false }; }
    createBiquadFilter() { return { ...node(), type: '' }; }
    createOscillator() { return { ...node(), type: '' }; }
  }
  const B = loadPureModule('js/audio.js', {
    util: { $: () => null, esc: String },
    S: { audio: { enabled: true, idle: false, tracks: [], favs: ['builtin:rain'], trackId: 'user:track', ch: {} } },
    icon: () => '', scene: { weather: () => 'rain', light: () => ({ fireOn: true }) },
  }, { window: { AudioContext }, document: { hidden: false }, setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {}, performance: { now: () => 1000 } });

  assert.equal(B.audio.ensure().state, 'running');
  assert.equal(B.audio.play('bark'), true);
  assert.equal(B.audio.play('bark'), false);
  assert.equal(B.audio.play('unknown'), false);
  assert.ok(started.includes('start'));

  B.audio.setScene('outdoor');
  assert.ok(timers.length > 0);
  B.audio.setScene('home');
  assert.ok(B.audio.state.amb.fire);
  assert.ok(B.audio.state.amb.rain);
  B.audio.setScene('home');
  B.S.audio.ch.animals.on = false;
  assert.equal(B.audio.play('whine'), false);
});

test('audio library previews tracks, cycles favorites and removes imported music', async () => {
  const handlers = {}, timers = [], files = new Map(), saved = [], removed = [];
  const modal = { body: { addEventListener: (name, handler) => { handlers[name] = handler; } }, render(html) { this.html = html; } };
  class Audio {
    constructor(src = '') { this.src = src; this.dataset = {}; this.paused = true; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const B = loadPureModule('js/audio.js', {
    util: { $: (selector) => selector === '#auFile' ? { click() { this.clicked = true; } } : null, esc: String, uid: () => 'one', },
    S: { audio: { enabled: true, tracks: [], favs: ['builtin:rain'], trackId: 'builtin:rain', ch: {} } },
    icon: () => '', store: { save: () => saved.push('save') },
    now: () => 123,
    idb: { put: async (_store, id, blob) => files.set(id, blob), get: async (_store, id) => files.get(id), del: async (_store, id) => removed.push(id) },
    scene: { weather: () => 'clear', light: () => ({ fireOn: false }) },
    ui: { modal: () => modal, confirm: async () => true, toast: () => {} },
  }, { Audio, setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {} });
  const click = (action, id) => handlers.click({ target: { closest: () => ({ dataset: { au: action, id } }) } });
  const flush = () => new Promise((resolve) => setImmediate(resolve));

  B.audio.open();
  click('prev', 'builtin:rain');
  await flush();
  assert.equal(B.audio.state.previewId, 'builtin:rain');
  click('stopprev', 'builtin:rain');
  assert.equal(B.audio.state.preview, null);
  click('fav', 'builtin:rain');
  assert.deepEqual(B.audio.cfg().favs, []);
  click('fav', 'builtin:rain');
  click('play');
  await flush();
  assert.equal(B.audio.musicPlaying(), true);
  click('pause');
  assert.equal(B.audio.musicPlaying(), false);

  await B.audio.importFiles([{ name: 'Bun.mp3', type: 'audio/mpeg', size: 12 }]);
  click('use', 'user:one');
  await flush();
  assert.equal(B.audio.cfg().trackId, 'user:one');
  click('del', 'user:one');
  await flush();
  assert.deepEqual(removed, ['user:one']);
  assert.equal(B.audio.cfg().tracks.length, 0);
  assert.ok(timers.length > 0);
  assert.ok(saved.length > 0);
});

test('audio library validates imports and removes custom tracks from storage', async () => {
  const saved = [];
  const deleted = [];
  const B = loadPureModule('js/audio.js', {
    util: { $: () => null, esc: String, uid: () => 'track-1' },
    S: { audio: { enabled: false, tracks: [], favs: ['user:track-1'], trackId: 'user:track-1', ch: {} } },
    icon: () => '', idb: { put: async (...args) => saved.push(args), del: async (...args) => deleted.push(args) },
    store: { save() {} }, now: () => 123,
  }, { document: {} });

  await assert.rejects(B.audio.importFiles([{ name: 'notes.txt', type: 'text/plain', size: 12 }]), /không phải tệp âm thanh/);
  await assert.rejects(B.audio.importFiles([{ name: 'long.mp3', type: 'audio/mpeg', size: 61 * 1048576 }]), /lớn hơn 60 MB/);
  await B.audio.importFiles([{ name: 'mưa nhẹ.MP3', type: '', size: 1024 }]);
  assert.deepEqual(saved.map(([store, key]) => [store, key]), [['audio', 'user:track-1']]);
  assert.equal(B.audio.tracks().find((track) => track.id === 'user:track-1').name, 'mưa nhẹ');

  await B.audio.removeTrack('user:track-1');
  assert.equal(B.audio.cfg().trackId, 'builtin:rain');
  assert.deepEqual(B.audio.cfg().favs, []);
  assert.deepEqual(deleted, [['audio', 'user:track-1']]);
});

test('audio settings modal toggles channels, levels and idle behavior', () => {
  const handlers = {};
  const modal = { closed: false, body: { addEventListener: (name, handler) => { handlers[name] = handler; } }, render(html) { this.html = html; } };
  const messages = [];
  const B = loadPureModule('js/audio.js', {
    util: { $: () => null, esc: String }, S: { audio: { enabled: false, idle: true, tracks: [], favs: [], ch: {} } }, icon: (name) => `<i>${name}</i>`,
    store: { save() {} }, ui: { modal: () => modal, toast: (message) => messages.push(message) },
  }, { document: {} });

  B.audio.open();
  assert.match(modal.html, /Âm thanh đang tắt/);
  const click = (action, channel) => handlers.click({ target: { closest: (selector) => selector === '[data-au]' ? { dataset: { au: action, ch: channel } } : null } });
  click('toggle', 'ambience');
  assert.equal(B.audio.cfg().ch.ambience.on, false);
  assert.match(modal.html, /data-au="test" data-ch="ambience"/);
  handlers.input({ target: { dataset: { vol: 'ambience' }, value: '23', parentElement: { querySelector: () => ({ textContent: '' }) } } });
  assert.equal(B.audio.cfg().ch.ambience.vol, 23);
  handlers.change({ target: { id: 'auIdle', checked: false, dataset: {} } });
  assert.equal(B.audio.cfg().idle, false);
  click('test', 'ambience');
  assert.match(messages.at(-1), /Âm thanh môi trường tự đổi theo cảnh/);
});

test('life menu, shop cards and weight chip show current pet care state', () => {
  const popover = { hidden: true, dataset: {}, innerHTML: '' };
  const weightChip = { innerHTML: '', classList: { toggle: (name, active) => { weightChip.warning = [name, active]; } } };
  const B = loadPureModule('js/worldui.js', {
    util: { $: (selector) => selector === '#popover' ? popover : weightChip, $$: () => [], esc: String, clamp: (n, min, max) => Math.max(min, Math.min(max, n)) },
    S: { coins: 2, day: { freeMeal: false, freeWater: false }, bun: { weight: 1.25 }, pets: [] },
    FOODS: [{ id: 'kibble', kind: 'food', name: 'Hạt', desc: 'Thức ăn', hunger: 35, q: 0.8 }, { id: 'water', kind: 'drink', name: 'Nước', desc: 'Nước sạch', thirst: 50 }],
    FRIENDS: [{ kind: 'cat', name: 'Mướp', price: 20, trait: 'Kiêu kỳ', desc: 'Mèo' }],
    pantry: { count: () => 0, price: (_id, n) => n * 10 },
    pets: { list: () => [], bondName: () => 'Mới gặp' },
    friends: { thumb: () => '<svg/>' },
    nutri: { condition: () => ({ id: 'ideal', label: 'Cân đối' }) },
    bun: {}, icon: (name) => `<i>${name}</i>`,
  });

  B.worldui.menu('food');
  assert.match(popover.innerHTML, /data-food="kibble"/);
  assert.match(B.worldui.shopTab('pantry'), /Dinh dưỡng thấp/);
  assert.match(B.worldui.shopTab('friends'), /Mướp/);
  B.worldui.renderChip();
  assert.match(weightChip.innerHTML, /1,25 kg/);
  assert.deepEqual(weightChip.warning, ['warn', false]);
});

test('care menus handle feeding outcomes and shop purchases', () => {
  const popover = { hidden: true, dataset: {}, innerHTML: '' }, weightChip = { innerHTML: '', classList: { toggle() {} } };
  const messages = [], feeds = [
    { ok: false, reason: 'full' }, { ok: false, reason: 'notThirsty' }, { ok: false, reason: 'coins', need: 8 },
    { ok: true, drink: false, free: true, overfed: true },
  ];
  const B = loadPureModule('js/worldui.js', {
    util: { $: (selector) => selector === '#popover' ? popover : weightChip, $$: () => [], esc: String, clamp: (n, min, max) => Math.max(min, Math.min(max, n)) },
    S: { coins: 0, day: { freeMeal: false, freeWater: false }, bun: { name: 'Bun', weight: 1.4, stats: { hunger: 20 } }, pets: [] },
    FOODS: [{ id: 'kibble', kind: 'food', name: 'Hạt', desc: 'Thức ăn', price: 12 }], FRIENDS: [],
    pantry: { count: () => 0, price: () => 50, buy: () => ({ ok: true, cost: 45 }) },
    careActions: { feed: () => feeds.shift() },
    bun: { say: (text) => messages.push(text), sayCat: (text) => messages.push(text), feedAnim: (kind) => messages.push(kind) },
    scene: { updateBowls: () => messages.push('bowls') }, nutri: { condition: () => ({ id: 'ideal', label: 'Cân đối' }) },
    ui: { toast: (text) => messages.push(text) }, icon: () => '', food: () => ({ name: 'Hạt' }),
  });

  B.worldui.menu('food');
  assert.equal(popover.hidden, false);
  assert.match(popover.innerHTML, /data-food="kibble"/);
  B.worldui.menu('food');
  assert.equal(popover.hidden, true);
  B.worldui.menu('play');
  assert.match(popover.innerHTML, /data-do="walk"/);
  B.worldui.feed('kibble');
  B.worldui.feed('water');
  B.worldui.feed('kibble');
  B.worldui.feed('kibble');
  assert.ok(messages.some((message) => message.includes('no căng')));
  assert.ok(messages.some((message) => message.includes('8 xu')));
  assert.ok(messages.includes('bowls') && messages.includes('food'));
  assert.ok(messages.some((message) => message.includes('quá no')));

  let draws = 0;
  assert.equal(B.worldui.shopClick({ target: { closest: (selector) => selector === '[data-buyfood]' ? { dataset: { buyfood: 'kibble', n: '5' } } : null } }, () => { draws++; }), true);
  assert.equal(draws, 1);
  assert.ok(messages.some((message) => message.includes('45 xu')));
});

test('health journal renders body, care, form and spending tabs', () => {
  const handlers = {};
  const modal = { html: '', render(html) { this.html = html; }, body: { addEventListener: (type, handler) => { handlers[type] = handler; } } };
  const messages = [], removed = [], added = [];
  let formValues = { kind: 'vaccine', name: '', date: '2026-12-01', repeat: '12', cost: '60', note: '' }, focusCount = 0;
  const outcomes = [{ ok: false, need: 5 }, { ok: true, next: { date: '2026-12-29' } }];
  const B = loadPureModule('js/worldui.js', {
    util: { $: () => null, $$: () => [], esc: String, clamp: (n, min, max) => Math.max(min, Math.min(max, n)), fmtDate: (date) => date, fmtDateTime: () => 'hôm nay', addDays: (date) => date },
    S: { bun: { name: 'Bun', weight: 1.5, bcs: 4.5, diet: 1, stress: 0, wlog: [{ w: 1 }, { w: 1.5 }] }, day: { walks: 1, treats: 0 }, ledger: [] },
    HEALTH_KINDS: { vaccine: { label: 'Tiêm phòng', cost: 60, icon: 'shield' } },
    VACCINE_NAMES: ['Vắc-xin lõi'],
    healthcare: { list: () => [], done: () => outcomes.shift(), add: (item) => added.push(item), remove: (id) => removed.push(id), due: () => [] },
    nutri: { condition: () => ({ id: 'ideal', label: 'Cân đối', tip: 'Ổn' }), health: () => 100 },
    time: { today: () => '2026-11-29' }, now: () => Date.parse('2026-11-29T12:00:00'), icon: () => '',
    bun: { say: (text) => messages.push(text) }, ui: { modal: () => modal, toast: (text) => messages.push(text), state: { modals: [] } },
  }, { FormData: class { get(key) { return formValues[key]; } } });

  B.worldui.openHealth('body');
  assert.match(modal.html, /Cân nặng theo ngày/);
  handlers.click({ target: { closest: (selector) => selector === '[data-htab]' ? { dataset: { htab: 'care' } } : null } });
  assert.match(modal.html, /Sổ tiêm|Chưa có lịch nào/);
  handlers.click({ target: { closest: (selector) => selector === '[data-hadd]' ? {} : null } });
  assert.match(modal.html, /data-hform/);
  const form = { matches: () => true, querySelector: () => ({ focus: () => { focusCount++; } }) };
  handlers.submit({ target: form, preventDefault() {} });
  assert.equal(focusCount, 1);
  formValues = { ...formValues, name: 'Vắc-xin dại' };
  handlers.submit({ target: form, preventDefault() {} });
  assert.equal(added[0].name, 'Vắc-xin dại');
  assert.equal(added[0].repeat, '12');
  handlers.click({ target: { closest: (selector) => selector === '[data-hdone]' ? { dataset: { hdone: 'care-1' } } : null } });
  assert.ok(messages.some((message) => message.includes('5 xu')));
  handlers.click({ target: { closest: (selector) => selector === '[data-hdone]' ? { dataset: { hdone: 'care-1' } } : null } });
  assert.ok(messages.some((message) => message.includes('2026-12-29')));
  handlers.click({ target: { closest: (selector) => selector === '[data-hdel]' ? { dataset: { hdel: 'care-1' } } : null } });
  assert.deepEqual(removed, ['care-1']);
  handlers.click({ target: { closest: (selector) => selector === '[data-htab]' ? { dataset: { htab: 'spend' } } : null } });
  assert.match(modal.html, /Chưa có khoản chi nào/);
});

test('photo wall adds, edits, moves and removes a local photo', async () => {
  const handlers = {}, calls = [], frame = { style: {}, dataset: { ph: 'photo-1' }, parentElement: { getBoundingClientRect: () => ({ left: 10, top: 20, width: 500, height: 290 }) }, classList: { toggle() {} }, setPointerCapture() {} };
  const fileInput = { click: () => calls.push('choose-file'), files: [], value: '' };
  const modal = { html: '', body: { addEventListener: (name, handler) => { handlers[name] = handler; } }, render(html) { this.html = html; } };
  const photo = { id: 'photo-1', x: 0.5, y: 0.5, size: 'm', caption: '', date: '2026-11-29', ar: 1, rot: 0 };
  const B = loadPureModule('js/worldui.js', {
    util: { $: (selector) => selector === '#phFile' ? fileInput : null, $$: () => [frame], esc: String, clamp: (n, min, max) => Math.max(min, Math.min(max, n)) },
    S: { bun: { weight: 1, name: 'Bun' }, photos: [] },
    scene: { layout: () => ({ W: 800, win: { x1: 50, w: 100, top: 100 }, door: { x: 650, w: 90, top: 80 }, shelf: { cx: 400, y: 200 }, desk: { x: 250 } }) },
    photos: {
      MAX: 24, urls: {}, place: () => ({ w: 90 }),
      add: async () => { B.S.photos.push(photo); return photo; },
      remove: (id) => { B.S.photos = B.S.photos.filter((item) => item.id !== id); calls.push(['remove', id]); },
    },
    mem: { add: (memory) => calls.push(memory) }, store: { save: () => calls.push('save') },
    ui: { modal: () => modal, toast: (message) => calls.push(message) }, icon: () => '',
  });

  B.worldui.openPhotos();
  assert.match(modal.html, /Bức tường còn trống/);
  const click = (selector, element = {}) => handlers.click({ target: { closest: (match) => match === selector ? element : null } });
  click('[data-padd]');
  assert.ok(calls.includes('choose-file'));
  fileInput.files = [{ name: 'bun.png' }];
  handlers.change({ target: { id: 'phFile', files: fileInput.files, value: '' } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(modal.html, /data-psize="m"/);
  assert.ok(calls.some((call) => call && call.key === 'first_photo'));

  handlers.pointerdown({ target: { closest: (selector) => selector === '.ph' ? frame : null }, pointerId: 2, preventDefault() {} });
  handlers.pointermove({ clientX: 300, clientY: 150 });
  handlers.pointerup();
  assert.equal(photo.x, 0.58);
  assert.equal(photo.y, 0.4483);
  click('[data-psize]', { dataset: { psize: 'l' } });
  assert.equal(photo.size, 'l');
  handlers.change({ target: { id: 'phCap', value: '  Bun ở hiên  ' } });
  handlers.change({ target: { id: 'phDate', value: '2026-11-28' } });
  assert.equal(photo.caption, 'Bun ở hiên');
  assert.equal(photo.date, '2026-11-28');
  click('[data-prep]');
  click('[data-pdel]');
  assert.deepEqual(calls.filter(Array.isArray), [['remove', 'photo-1']]);
  assert.equal(B.S.photos.length, 0);
});

test('world status refreshes weight, health badge and one-time care reminder', () => {
  const nodes = {}, events = {}, timers = [], messages = [], calls = [];
  for (const id of ['#btnHealth', '#btnPhotos', '#weightChip', '#popover']) nodes[id] = { innerHTML: '', hidden: false, classList: { toggle(name, value) { this[name] = value; } }, addEventListener(name, handler) { this[name] = handler; } };
  const B = loadPureModule('js/worldui.js', {
    util: { $: (selector) => nodes[selector], $$: () => [], esc: String, fmtDate: String },
    S: { bun: { weight: 1.35 }, seenIntro: true }, icon: (name) => `<i>${name}</i>`,
    nutri: { logWeight: () => calls.push('weight'), condition: () => ({ id: 'needs-care', label: 'Theo dõi' }) },
    healthcare: { due: () => [{ name: 'Mũi nhắc lại', date: '2026-12-01', overdue: true }] },
    ui: { state: { modals: [] }, toast: (message) => messages.push(message) },
    photos: { init: () => calls.push('photos') }, pets: { onMenu: () => calls.push('pet-menu') },
    on: (name, handler) => { events[name] = handler; },
  }, { setTimeout: (handler) => { timers.push(handler); } });

  B.worldui.init();
  assert.equal(nodes['#btnHealth'].innerHTML, '<i>shield</i>');
  assert.equal(nodes['#weightChip'].innerHTML, '<i>scale</i><span>1,35 kg · Theo dõi</span>');
  assert.equal(nodes['#btnHealth'].classList['has-badge'], true);
  assert.ok(calls.includes('photos'));
  timers[0]();
  timers[0]();
  assert.equal(calls.filter((call) => call === 'weight').length, 2);
  assert.equal(messages.filter((message) => message.includes('Mũi nhắc lại')).length, 1);
  B.S.bun.weight = 1.75;
  events.change();
  assert.match(nodes['#weightChip'].innerHTML, /1,75 kg/);
});

test('shop covers food details, rename, adoption and insufficient funds', () => {
  const messages = [], renamed = [], adopted = [], draws = [];
  const B = loadPureModule('js/worldui.js', {
    util: { $: () => null, $$: () => [], esc: (value) => String(value).replaceAll('&', '&amp;'), clamp: (n, min, max) => Math.max(min, Math.min(max, n)) },
    S: { coins: 0, day: { freeMeal: true, freeWater: true }, bun: { weight: 1 }, pets: [{ kind: 'cat', id: 'cat-1', name: 'Mướp', bond: 3 }] },
    FOODS: [
      { id: 'meal', kind: 'food', name: 'Bữa', desc: 'No', price: 4, hunger: 25, thirst: 10, joy: 5, q: 1.2 },
      { id: 'snack', kind: 'food', name: 'Bánh', desc: 'Ngon', price: 2, treat: true, q: 0.95 },
      { id: 'water', kind: 'drink', name: 'Nước', desc: 'Mát', price: 1, thirst: 20 },
    ],
    FRIENDS: [{ kind: 'cat', name: 'Mướp', price: 10, trait: 'Hiền', desc: 'Bạn mèo' }, { kind: 'bird', name: 'Chim', price: 12, trait: 'Vui', desc: 'Bạn chim' }],
    pantry: { count: () => 0, price: (_id, count) => count * 3, buy: () => ({ ok: false, need: 7 }) },
    pets: { list: () => [], bondName: () => 'Thân quen', rename: (...args) => renamed.push(args), adopt: (kind) => { adopted.push(kind); return { ok: false, need: 9 }; } },
    friends: { thumb: () => '<svg/>' },
    ui: { toast: (message) => messages.push(message) },
    food: () => ({ name: 'Bánh' }), friendDef: (kind) => B.FRIENDS.find((friend) => friend.kind === kind),
    icon: () => '',
  });

  const pantry = B.worldui.shopTab('pantry');
  assert.match(pantry, /No \+25 · Khát \+10 · Vui \+5 · Dinh dưỡng cao/);
  assert.match(pantry, /Đồ uống/);
  assert.match(pantry, /Ăn vặt/);
  const friends = B.worldui.shopTab('friends');
  assert.match(friends, /data-petname="cat-1"/);
  assert.match(friends, /data-adopt="bird"/);
  assert.equal(B.worldui.shopChange({ target: { dataset: { petname: 'cat-1' }, value: '  Mướp mới  ' } }), true);
  assert.deepEqual(renamed, [['cat-1', '  Mướp mới  ']]);
  assert.equal(B.worldui.shopChange({ target: { dataset: {}, value: 'x' } }), false);

  const click = (selector, dataset) => B.worldui.shopClick({ target: { closest: (match) => match === selector ? { dataset } : null } }, () => draws.push('draw'));
  assert.equal(click('[data-buyfood]', { buyfood: 'snack', n: '5' }), true);
  assert.equal(click('[data-adopt]', { adopt: 'bird' }), true);
  assert.deepEqual(adopted, ['bird']);
  assert.equal(B.worldui.shopClick({ target: { closest: () => null } }, () => {}), false);
  assert.equal(draws.length, 1);
  assert.equal(messages.length, 2);
  assert.match(messages[0], /Còn thiếu 7 xu/);
  assert.match(messages[1], /Còn thiếu 9 xu/);
});

test('health journal validates vaccines and handles cancellation while Bun is away', () => {
  const handlers = {}, messages = [], added = [], removed = [];
  const modal = { html: '', render(html) { this.html = html; }, body: { addEventListener(type, handler) { handlers[type] = handler; } } };
  let formValues = { kind: 'vaccine', name: '   ', date: '2026-12-01', repeat: '0', cost: '', note: '' }, focus = 0;
  const B = loadPureModule('js/worldui.js', {
    util: { $: () => null, $$: () => [], esc: String, clamp: (n, min, max) => Math.max(min, Math.min(max, n)), fmtDate: String, fmtDateTime: String },
    S: { bun: { name: 'Bun', weight: 1.3, bcs: 4, diet: 0.95, stress: 40, away: true, wlog: [{ w: 1 }] }, day: { walks: 0, treats: 1 }, ledger: [] },
    HEALTH_KINDS: { vaccine: { label: 'Tiêm phòng', cost: 60, icon: 'shield' }, groom: { label: 'Chải lông', cost: 0, icon: 'brush' } }, VACCINE_NAMES: ['Vắc-xin lõi'],
    healthcare: { list: () => [{ id: 'done-1', kind: 'groom', name: 'Cắt móng', date: '2026-11-20', status: 'done', doneAt: 1, cost: 0 }, { id: 'plan-1', kind: 'vaccine', name: 'Tiêm nhắc', date: '2026-11-20', status: 'planned', overdue: true, repeat: 12, note: 'Phòng khám', cost: 60 }], done: () => ({ ok: true }), add: (item) => added.push(item), remove: (id) => removed.push(id), due: () => [] },
    nutri: { condition: () => ({ label: 'Cân đối', tip: 'Ổn' }), health: () => 90 },
    time: { today: () => '2026-11-29' }, now: () => 0, icon: () => '', bun: { say: () => messages.push('say') },
    ui: { modal: () => modal, toast: (message) => messages.push(message), state: { modals: [] } },
  }, { FormData: class { get(key) { return formValues[key]; } } });

  B.worldui.openHealth('body');
  handlers.click({ target: { closest: (selector) => selector === '[data-htab]' ? { dataset: { htab: 'care' } } : null } });
  assert.match(modal.html, /đã quá ngày/);
  assert.match(modal.html, /nhắc lại sau 12 tháng/);
  assert.match(modal.html, /Phòng khám/);
  assert.match(modal.html, /Đã làm/);
  handlers.click({ target: { closest: (selector) => selector === '[data-hadd]' ? {} : null } });
  const form = { matches: () => true, querySelector: () => ({ focus() { focus++; } }) };
  handlers.submit({ target: form, preventDefault() {} });
  assert.equal(focus, 1);
  handlers.click({ target: { closest: (selector) => selector === '[data-hcancel]' ? {} : null } });
  assert.doesNotMatch(modal.html, /data-hform/);
  handlers.click({ target: { closest: (selector) => selector === '[data-hdone]' ? { dataset: { hdone: 'plan-1' } } : null } });
  assert.ok(messages.includes('Đã ghi vào sổ sức khỏe.'));
  assert.equal(messages.includes('say'), false);
  handlers.click({ target: { closest: (selector) => selector === '[data-hdel]' ? { dataset: { hdel: 'plan-1' } } : null } });
  assert.deepEqual(removed, ['plan-1']);
});

test('HUD and action buttons reflect Bun stats and active focus state', () => {
  const coinClasses = [];
  const nodes = Object.fromEntries(['#btnProfile', '#stats', '#chipCoins', '#chipStreak', '#skyChip', '#actions', '#btnShop', '#btnJournal', '#btnSettings'].map((id) => [id, { innerHTML: '', classList: { add: (...args) => coinClasses.push(['add', ...args]), remove: (...args) => coinClasses.push(['remove', ...args]) }, getBoundingClientRect() {} }]));
  let hour = 8, weather = 'clear', preview = null, resting = false;
  const B = loadPureModule('js/ui.js', {
    util: { $: (selector) => nodes[selector], $$: () => [], esc: String }, art: { avatar: () => '<svg/>' },
    S: { bun: { name: 'Bun', gen: 2, outfit: {}, bondXp: 10, stats: { hunger: 20, thirst: 80, joy: 75, energy: 60 } }, coins: 42, focus: { kind: 'work' } },
    bond: () => ({ name: 'Thân quen' }), tasks: { liveStreak: () => 3 }, icon: (name) => `<i>${name}</i>`,
    now: () => Date.now(), time: { visualHour: () => hour, weatherPreview: null, preview: null }, scene: { weather: () => weather }, rest: { activeAt: () => resting },
  });

  B.ui.renderHud();
  B.ui.renderActions();
  assert.match(nodes['#btnProfile'].innerHTML, /Bun/);
  assert.match(nodes['#stats'].innerHTML, /low/);
  assert.match(nodes['#chipCoins'].innerHTML, /42/);
  assert.match(nodes['#skyChip'].innerHTML, /Buổi sáng/);
  assert.match(nodes['#actions'].innerHTML, /data-act="focus"/);
  assert.match(nodes['#actions'].innerHTML, /act on/);

  B.S.coins++;
  nodes['#chipCoins'].getBoundingClientRect = () => {};
  B.ui.renderHud();
  assert.deepEqual(coinClasses, [['remove', 'bump'], ['add', 'bump']]);
  for (const [at, sky] of [[4, 'Đêm khuya'], [6, 'Sáng sớm'], [12, 'Buổi trưa'], [15, 'Buổi chiều'], [18, 'Hoàng hôn'], [20, 'Buổi tối'], [23, 'Đêm']]) {
    hour = at;
    B.ui.renderHud();
    assert.match(nodes['#skyChip'].innerHTML, new RegExp(sky));
  }
  hour = 8; weather = 'rain'; preview = true; resting = true;
  B.time.preview = preview;
  B.ui.renderHud();
  assert.match(nodes['#skyChip'].innerHTML, /Xem thử: Buổi sáng, trời mưa · bà đang trông Bun/);
  weather = 'cloudy';
  B.ui.renderHud();
  assert.match(nodes['#skyChip'].innerHTML, /nhiều mây/);
});

test('journey tab renders weekly progress, achievements, history and focus time', () => {
  const today = '2026-11-29';
  const journey = { innerHTML: '' };
  const nodes = { '#panelHead': { innerHTML: '' }, '#tab-journey': journey };
  const dates = (key, offset) => {
    const date = new Date(`${key}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const B = loadPureModule('js/ui.js', {
    util: {
      $: (selector) => nodes[selector], $$: () => [], esc: (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])),
      addDays: dates, parseKey: (key) => new Date(`${key}T00:00:00`), fmtDate: (key) => key,
    },
    art: { avatar: () => '<svg/>' }, icon: (name) => `<i>${name}</i>`, GREET_BY_HOUR: () => 'Chào buổi sáng',
    S: {
      bun: { name: 'Bun', gen: 2, outfit: {}, bondXp: 10, stats: { hunger: 60, thirst: 60, joy: 60, energy: 60 } },
      coins: 42, focus: null, restDays: { [dates(today, -1)]: true },
      streak: { best: 5 }, totals: { tasksDone: 3, focusMin: 95 }, achievements: { first: true },
      history: {
        [dates(today, -1)]: { rest: true, total: 0, done: 0, coins: 0, items: [] },
        [dates(today, -2)]: { rest: false, total: 2, done: 1, coins: 5, items: [{ t: '<task>', d: true }] },
      },
    },
    bond: () => ({ name: 'Thân quen' }), tasks: {
      liveStreak: () => 2,
      summary: () => ({ total: 2, done: 2 }),
    },
    planui: { state: { form: null, menu: null } },
    time: { visualHour: () => 8, hour: () => 8, today: () => today, preview: null },
    scene: { weather: () => 'clear' }, rest: { activeAt: () => false },
    ACH: [
      { id: 'first', name: 'Bắt đầu', desc: 'Hoàn thành việc đầu tiên.' },
      { id: 'locked', name: 'Kiên trì', desc: 'Quay lại mỗi ngày.' },
    ],
    ach: { rewardText: () => '10 xu' },
  });

  B.ui.setTab('journey');
  assert.match(journey.innerHTML, /75%/);
  assert.match(journey.innerHTML, /--v:100/);
  assert.match(journey.innerHTML, /1 giờ 35′/);
  assert.match(journey.innerHTML, /ngày nghỉ/);
  assert.match(journey.innerHTML, /Thưởng: 10 xu/);
  assert.match(journey.innerHTML, /Lịch sử/);
  assert.match(journey.innerHTML, /l3/);

  B.ui.state.histOpen = dates(today, -2);
  B.ui.setTab('journey');
  assert.match(journey.innerHTML, /&lt;task&gt;/);
  assert.match(journey.innerHTML, /5 xu/);

  B.S.history = {};
  B.S.totals.focusMin = 30;
  B.ui.setTab('journey');
  assert.match(journey.innerHTML, /Lịch sử sẽ xuất hiện sau ngày đầu tiên/);
  assert.match(journey.innerHTML, /30 phút/);
});

test('modal restores focus on close and prevents backdrop dismissal when locked', () => {
  const wrappers = [];
  const timers = [];
  const previous = { focusCount: 0, focus() { this.focusCount++; } };
  const document = {
    activeElement: previous,
    contains: () => true,
    createElement: () => {
      const body = { innerHTML: '', addEventListener() {} };
      const events = {};
      const wrapper = {
        className: '', innerHTML: '', removed: false,
        classList: { add() {} },
        querySelector: (selector) => selector === '.modal-body' ? body : null,
        addEventListener: (name, handler) => { events[name] = handler; },
        remove() { this.removed = true; },
      };
      wrappers.push({ wrapper, body, events });
      return wrapper;
    },
  };
  const root = { appendChild() {} };
  const B = loadPureModule('js/ui.js', {
    util: { $: () => root, $$: () => [], esc: String }, art: {}, icon: (name) => `<i>${name}</i>`,
  }, { document, setTimeout: (fn) => { timers.push(fn); } });

  const dialog = B.ui.modal({ title: 'Tiêu đề', html: 'Nội dung' });
  assert.match(wrappers[0].wrapper.innerHTML, /aria-label="Tiêu đề"/);
  assert.match(wrappers[0].wrapper.innerHTML, /data-close/);
  assert.equal(wrappers[0].body.innerHTML, 'Nội dung');
  wrappers[0].events.click({ target: wrappers[0].wrapper });
  assert.equal(dialog.closed, true);
  assert.equal(B.ui.state.modals.length, 0);
  timers.forEach((timer) => timer());
  assert.equal(wrappers[0].wrapper.removed, true);
  assert.equal(previous.focusCount, 1);

  const locked = B.ui.modal({ locked: true, label: 'Bị khóa' });
  assert.doesNotMatch(wrappers[1].wrapper.innerHTML, /data-close/);
  wrappers[1].events.click({ target: wrappers[1].wrapper });
  assert.equal(locked.closed, false);
  assert.equal(B.ui.state.modals.length, 1);
});

test('settings update care mode, rest, previews and motion preference', () => {
  const handlers = {}, wrappers = [], calls = [], nodes = {};
  const fields = {
    '#restDays': { value: '3' }, '#hourLbl': { textContent: '' }, '#importFile': { click() { calls.push('import'); } },
  };
  for (const selector of ['#btnProfile', '#stats', '#chipCoins', '#chipStreak', '#skyChip']) {
    nodes[selector] = { innerHTML: '', classList: { add() {}, remove() {} }, getBoundingClientRect() {} };
  }
  const toasts = { appendChild() {} }, modalRoot = { appendChild() {} };
  const document = {
    activeElement: null, contains: () => false,
    createElement: () => {
      const body = { innerHTML: '', addEventListener: (name, handler) => { handlers[name] = handler; } };
      const wrapper = {
        className: '', innerHTML: '', classList: { add() {} }, querySelector: () => body,
        addEventListener() {}, remove() {},
      };
      wrappers.push({ wrapper, body });
      return wrapper;
    },
  };
  let resting = false;
  const B = loadPureModule('js/ui.js', {
    util: { $: (selector) => nodes[selector] || fields[selector] || (selector === '#modalRoot' ? modalRoot : selector === '#toasts' ? toasts : null), $$: () => [], esc: String, fmtDateTime: String },
    art: { avatar: () => '<svg/>' },
    S: { settings: { difficulty: 'normal', rest: { on: false, until: null }, reduceMotion: false }, lastCareAt: -1e9, bun: { name: 'Bun', gen: 1, outfit: {}, bondXp: 0, stats: { hunger: 80, thirst: 80, joy: 80, energy: 80 } }, coins: 10 },
    DIFF: { easy: { label: 'Nhẹ nhàng', desc: 'Chậm rãi', limitH: 48 }, normal: { label: 'Vừa phải', desc: 'Cân bằng', limitH: 24 } },
    bond: () => ({ name: 'Thân quen' }), tasks: { liveStreak: () => 0 }, icon: (name) => `<i>${name}</i>`,
    time: { preview: null, weatherPreview: null, hour: () => 9, visualHour: () => 9, today: () => '2026-11-29' },
    scene: { weather: () => 'clear', updateLight: () => calls.push('light'), build: () => calls.push('build') },
    rest: { activeAt: () => resting, set: (value, days) => { resting = value; calls.push(['rest', value, days]); } },
    now: () => 1000, store: { save: () => calls.push('save') }, emit: () => calls.push('change'),
    bun: { sayCat: () => calls.push('say') }, applyMotion: () => calls.push('motion'),
  }, { document, setTimeout() {} });

  B.ui.openSettings();
  const body = wrappers[0].body;
  assert.match(body.innerHTML, /Sao lưu dữ liệu/);
  const click = (selector, dataset = {}) => handlers.click({ target: { closest: (match) => match === selector ? { dataset } : null } });
  click('[data-diff]', { diff: 'easy' });
  assert.equal(B.S.settings.difficulty, 'easy');
  assert.equal(B.S.lastCareAt, 1000 - 24 * 3600000);
  click('[data-rest]', { rest: 'on' });
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'rest' && call[1] && call[2] === 3));
  click('[data-rest]', { rest: 'off' });
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'rest' && !call[1]));
  click('[data-import]');
  assert.ok(calls.includes('import'));

  handlers.input({ target: { id: 'hourPrev', value: '16.5' } });
  assert.equal(B.time.preview, 16.5);
  assert.match(fields['#hourLbl'].textContent, /16:30/);
  handlers.change({ target: { id: 'wxPrev', value: 'rain' } });
  assert.equal(B.time.weatherPreview, 'rain');
  handlers.change({ target: { id: 'reduceMotion', checked: true } });
  assert.equal(B.S.settings.reduceMotion, true);
  click('[data-realtime]');
  assert.equal(B.time.preview, null);
  assert.equal(B.time.weatherPreview, null);
  assert.ok(calls.includes('light') && calls.includes('motion') && calls.includes('build'));
});

test('morning ritual and welcome intro record actions and preserve task context', () => {
  const dom = uiModalDom(), calls = [];
  const items = Array.from({ length: 5 }, (_, index) => ({ title: `Việc ${index + 1}` }));
  const B = loadPureModule('js/ui.js', {
    util: {
      $: (selector) => selector === '#modalRoot' ? dom.modalRoot : selector === '#toasts' ? dom.toasts : null, $$: () => [], esc: String,
      addDays: (_key, days) => `2026-11-${String(29 + days).padStart(2, '0')}`,
      fmtDate: String, parseKey: (key) => new Date(`${key}T00:00:00`),
    },
    art: { avatar: () => '<svg/>' }, icon: (name) => `<i>${name}</i>`,
    S: { bun: { name: 'Bun', outfit: {} }, day: { morningDone: false }, history: { '2026-11-28': { total: 2, done: 1 } } },
    time: { today: () => '2026-11-29' }, tasks: { list: () => items, morningRitual: () => { calls.push('morning'); return true; } },
    scene: { updateLight: () => calls.push('light') }, bun: { morning: () => calls.push('greet'), sayCat: (...args) => calls.push(args) },
    mem: { add: (memory) => calls.push(memory) }, store: { save: () => calls.push('save') },
  }, { document: dom.document, setTimeout() {} });

  B.ui.openMorning();
  assert.match(dom.dialogs[0].body.innerHTML, /Hôm qua bạn xong 1\/2 việc/);
  assert.match(dom.dialogs[0].body.innerHTML, /và 1 việc nữa/);
  dom.dialogs[0].body.handlers.click({ target: { closest: (selector) => selector === '[data-open]' ? {} : null } });
  assert.ok(calls.includes('morning') && calls.includes('light') && calls.includes('greet'));

  B.ui.openIntro();
  assert.match(dom.dialogs[1].body.innerHTML, /Đây là Bun/);
  dom.dialogs[1].body.handlers.click({ target: { closest: (selector) => selector === '[data-go]' ? {} : null } });
  assert.equal(B.S.seenIntro, true);
  assert.ok(calls.includes('save'));
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'day' && call[1] === 4500));
  assert.ok(calls.some((call) => call && call.key === 'first_day'));
});

test('daily summary and surprise rewards respond to available actions', () => {
  const dom = uiModalDom(), calls = [];
  let now = 20_000_000;
  const B = loadPureModule('js/ui.js', {
    util: {
      $: (selector) => selector === '#modalRoot' ? dom.modalRoot : selector === '#toasts' ? dom.toasts : null,
      $$: () => [], esc: String, pick: (items) => items[0], rand: () => 8,
    },
    icon: (name) => `<i>${name}</i>`, S: { day: { eveningDone: false }, bun: { away: false, state: { pose: 'sit', busy: false } }, focus: null, lastSurprise: 0, treasures: [] },
    tasks: {
      summary: () => ({ rate: 0.75, done: 3, total: 4, am: [1, 2], pm: [2, 2], coins: 8 }),
      suggestions: () => ['Bắt đầu bằng một việc nhỏ.'], eveningRitual: () => { calls.push('evening'); return true; },
    },
    time: { hour: () => 20, today: () => '2026-11-29' },
    scene: { updateLight: () => calls.push('light') }, bun: { state: { pose: 'sit', busy: false }, goodnight: () => calls.push('goodnight'), gift: () => calls.push('gift') },
    TREASURES: [{ id: 'shell', name: 'Vỏ sò', text: 'Một món quà nhỏ.' }],
    mem: { add: (memory) => calls.push(memory) }, store: { save: () => calls.push('save') }, emit: () => calls.push('change'),
    ach: { check: () => calls.push('achievement') }, earn: (coins) => calls.push(['coins', coins]),
    now: () => now,
  }, { document: dom.document, setTimeout() {}, Math: Object.assign(Object.create(Math), { random: () => 0.2 }) });

  B.ui.openSummary();
  assert.match(dom.dialogs[0].body.innerHTML, /--p:75/);
  assert.match(dom.dialogs[0].body.innerHTML, /Tắt đèn, chúc Bun ngủ ngon/);
  dom.dialogs[0].body.handlers.click({ target: { closest: (selector) => selector === '[data-night]' ? {} : null } });
  assert.ok(calls.includes('evening') && calls.includes('light') && calls.includes('goodnight'));

  assert.equal(B.ui.surprise(), true);
  assert.deepEqual(B.S.treasures, ['shell']);
  assert.ok(calls.some((call) => call && call.title === 'Kho báu: Vỏ sò'));
  now += 4 * 3600000 + 1;
  assert.equal(B.ui.surprise(), true);
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'coins' && call[1] === 8));
  assert.equal(B.ui.state.modals.length, 0);
  assert.equal(B.ui.surprise(), false);
});

test('journal tabs reveal memories, treasures and past Bun generations', () => {
  const dom = uiModalDom(), B = loadPureModule('js/ui.js', {
    util: { $: (selector) => selector === '#modalRoot' ? dom.modalRoot : null, $$: () => [], esc: String, fmtDateTime: String },
    art: { treasure: (id, found) => `<svg data-treasure="${id}" data-found="${found}"></svg>`, avatar: () => '<svg/>' },
    icon: (name) => `<i>${name}</i>`,
    S: {
      bun: { gen: 2, name: 'Bun', outfit: {} }, treasures: ['shell'],
      memories: [{ gen: 2, icon: 'paw', title: 'Ngày vui', text: 'Bun chơi ngoài hiên.', at: 1 }],
      generations: [{ name: 'Mây', gen: 1, outfit: {}, bornAt: 1, endedAt: 2, days: 3, tasks: 4, bond: 'Thân quen', traits: [{ name: 'Dịu dàng' }], highlights: ['Ngày đầu tiên'] }],
    },
    TREASURES: [{ id: 'shell', name: 'Vỏ sò', text: 'Một món quà nhỏ.' }, { id: 'leaf', name: 'Chiếc lá', text: 'Kỷ niệm trong vườn.' }],
    traits: () => [{ name: 'Hiền lành' }], gen: { daysTogether: () => 8 },
  }, { document: dom.document, setTimeout() {} });

  B.ui.openJournal();
  const body = dom.dialogs[0].body;
  assert.match(body.innerHTML, /Ngày vui/);
  body.handlers.click({ target: { closest: (selector) => selector === '[data-jtab]' ? { dataset: { jtab: 'tre' } } : null } });
  assert.match(body.innerHTML, /1\/2/);
  assert.match(body.innerHTML, /Chưa tìm thấy/);
  body.handlers.click({ target: { closest: (selector) => selector === '[data-jtab]' ? { dataset: { jtab: 'gen' } } : null } });
  assert.match(body.innerHTML, /Bun đời thứ 2/);
  assert.match(body.innerHTML, /Mây đời thứ 1/);
  assert.match(body.innerHTML, /Ngày đầu tiên/);
});

test('Bun profile updates a trimmed name and shows care and companion details', () => {
  const dom = uiModalDom(), calls = [], input = { value: '  Bun mới  ', addEventListener: (name, handler) => { input[name] = handler; } };
  const B = loadPureModule('js/ui.js', {
    util: { $: (selector) => selector === '#modalRoot' ? dom.modalRoot : selector === '#bunName' ? input : null, $$: () => [], esc: String, fmtAway: () => '1 giờ' },
    art: { portrait: () => '<svg/>' }, icon: (name) => `<i>${name}</i>`,
    S: { bun: { name: 'Bun', gen: 2, outfit: {}, bondXp: 20, stats: { hunger: 70, thirst: 60, joy: 80, energy: 90 }, counters: { tasks: 4, focusMin: 50, pet: 3, play: 2, feed: 6 }, weight: 1.25 },
      settings: { difficulty: 'normal' }, pets: [{ name: 'Mướp', bond: 10 }], tickets: 2, lastCareAt: 0 },
    DIFF: { normal: { limitH: 24 } }, bond: () => ({ name: 'Thân thiết', pct: 0.8 }), mood: () => 'happy',
    rest: { activeAt: () => false }, pets: { bondName: () => 'Bạn nhỏ' }, traits: () => [{ name: 'Tinh nghịch', desc: 'Thích chơi' }],
    gen: { daysTogether: () => 12 }, nutri: { condition: () => ({ label: 'Khỏe mạnh' }), health: () => 90 },
    now: () => 3600000, store: { save: () => calls.push('save') }, emit: () => calls.push('change'),
  }, { document: dom.document, setTimeout() {} });

  B.ui.openProfile();
  const html = dom.dialogs[0].body.innerHTML;
  assert.match(html, /Thân thiết/);
  assert.match(html, /Mướp: Bạn nhỏ/);
  assert.match(html, /1,25 kg/);
  input.change();
  assert.equal(B.S.bun.name, 'Bun mới');
  assert.deepEqual(calls, ['save', 'change']);
});

test('backup import validates, asks before replacing data, then reloads', async () => {
  const dom = uiModalDom(), calls = [];
  const B = loadPureModule('js/ui.js', {
    util: { $: (selector) => selector === '#modalRoot' ? dom.modalRoot : selector === '#toasts' ? dom.toasts : null, $$: () => [], esc: String },
    icon: (name) => `<i>${name}</i>`, ui: undefined,
    store: {
      parseImport: (text) => { if (text === 'invalid') throw new Error('Tệp không hợp lệ.'); return { tasks: [1], coins: 8, bun: { gen: 2 } }; },
      applyImport: (data) => { calls.push(['apply', data.coins]); return true; },
    },
    photos: { importAll: async (photos) => calls.push(['photos', photos]) },
  }, { document: dom.document, setTimeout() {}, location: { reload: () => calls.push('reload') } });
  await B.ui.importFromText('invalid');
  assert.match(dom.toasts.items[0].innerHTML, /Tệp không hợp lệ/);
  const pending = B.ui.importFromText(JSON.stringify({ photos: [{ id: 'p1', data: 'data:image/png;base64,AA==' }] }));
  assert.match(dom.dialogs[0].body.innerHTML, /1 việc đang mở, 8 xu, Bun đời thứ 2, 1 ảnh/);
  dom.dialogs[0].body.handlers.click({ target: { closest: (selector) => selector === '[data-yes]' ? {} : null } });
  await pending;
  assert.equal(JSON.stringify(calls), JSON.stringify([['apply', 8], ['photos', [{ id: 'p1', data: 'data:image/png;base64,AA==' }]], 'reload']));
});

test('settings export a dated backup with attached photos', async () => {
  const dom = uiModalDom(), calls = [];
  class TestBlob { constructor(parts, options) { this.parts = parts; this.type = options.type; } }
  const B = loadPureModule('js/ui.js', {
    util: { $: (selector) => selector === '#modalRoot' ? dom.modalRoot : selector === '#toasts' ? dom.toasts : null, $$: () => [], esc: String, fmtDateTime: String },
    icon: () => '', S: { settings: { difficulty: 'normal', rest: {}, reduceMotion: false }, bun: { name: 'Bun' }, tickets: 0 },
    DIFF: { normal: { label: 'Vừa phải', desc: 'Cân bằng' } }, time: { preview: null, weatherPreview: null, hour: () => 9, today: () => '2026-11-29' },
    now: () => 0, rest: { activeAt: () => false }, store: { saveNow: () => calls.push('save'), exportText: (photos) => { calls.push(['serialize', photos.length]); return '{"backup":true}'; } },
    photos: { exportAll: async () => [{ id: 'p1' }] },
  }, {
    document: Object.assign(dom.document, { body: { appendChild() {} } }), setTimeout() {}, Blob: TestBlob,
    URL: { createObjectURL: () => 'blob:backup', revokeObjectURL: () => calls.push('revoke') },
  });

  B.ui.openSettings();
  await dom.dialogs[0].body.handlers.click({ target: { closest: (selector) => selector === '[data-export]' ? {} : null } });
  const link = dom.created[1].element;
  assert.equal(link.href, 'blob:backup');
  assert.equal(link.download, 'hien-nha-bun-2026-11-29.json');
  assert.equal(link.clicked, true);
  assert.deepEqual(calls, ['save', ['serialize', 1]]);
  assert.match(dom.toasts.items[0].innerHTML, /kèm 1 ảnh/);
});

test('UI initialization wires navigation, pet actions and delegated events', () => {
  const calls = [], documentHandlers = {}, nodes = {};
  const makeNode = () => ({
    handlers: {}, innerHTML: '', hidden: false, classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(name, handler) { this.handlers[name] = handler; }, setAttribute() {}, getBoundingClientRect() {},
  });
  for (const selector of ['#btnProfile', '#stats', '#chipCoins', '#chipStreak', '#skyChip', '#actions', '#btnShop', '#btnJournal', '#btnSettings', '#panel', '#panelHead', '#tab-today', '#tab-tomorrow', '#tab-focus', '#tab-journey', '#focusBar', '#popover', '#svgActors', '#notice', '#importFile']) nodes[selector] = makeNode();
  nodes['#popover'].hidden = true;
  const B = loadPureModule('js/ui.js', {
    util: { $: (selector) => nodes[selector] || null, $$: () => [], esc: String, fmtDate: String },
    art: { avatar: () => '<svg/>' }, icon: (name) => `<i>${name}</i>`, GREET_BY_HOUR: () => 'Chào bạn',
    S: { bun: { name: 'Bun', gen: 1, outfit: {}, bondXp: 0, stats: { hunger: 70, thirst: 60, joy: 80, energy: 90 } }, coins: 5, focus: null, settings: {}, day: { morningDone: true } },
    bond: () => ({ name: 'Thân quen' }), tasks: { liveStreak: () => 1, morningRitual: () => false },
    time: { visualHour: () => 9, hour: () => 9, today: () => '2026-11-29', preview: null },
    scene: { weather: () => 'clear', updateJar: () => calls.push('jar') }, rest: { activeAt: () => false }, now: () => 0,
    planui: { state: { form: null, menu: null }, bindDrag: (panel) => calls.push(['drag', panel]), renderDay: (_date, panel) => { panel.innerHTML = 'today'; }, onClick() {}, onInput() {}, onKey() {}, submitForm() {} },
    worldui: { menu: (kind) => calls.push(['menu', kind]), feed: (kind) => calls.push(['feed', kind]) },
    bun: { pet: () => calls.push('pet'), call() {} },
    on: (name, handler) => { documentHandlers[name] = handler; },
  }, { document: { title: '', addEventListener: (name, handler) => { documentHandlers[`document:${name}`] = handler; } } });

  B.ui.init();
  assert.equal(nodes['#tab-today'].innerHTML, 'today');
  assert.equal(calls.some((call) => Array.isArray(call) && call[0] === 'drag'), true);
  const event = (selector, element) => ({ target: { closest: (match) => match === selector ? element : null } });
  nodes['#actions'].handlers.click(event('[data-act]', { dataset: { act: 'pet' } }));
  nodes['#actions'].handlers.click(event('[data-act]', { dataset: { act: 'feed' } }));
  nodes['#popover'].handlers.click(event('[data-food]', { dataset: { food: 'kibble' } }));
  nodes['#svgActors'].handlers.click(event('.friend', null));
  nodes['#notice'].handlers.click();
  assert.equal(nodes['#notice'].hidden, true);
  assert.ok(calls.includes('pet'));
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'menu' && call[1] === 'food'));
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'feed' && call[1] === 'kibble'));
  assert.equal(typeof documentHandlers['document:keydown'], 'function');
  assert.equal(typeof documentHandlers.tasks, 'function');
});

test('application boot initializes modules, ticks state and binds core events', () => {
  const listeners = {}, intervals = [], calls = [], classes = [], timers = [];
  const scene = { getBoundingClientRect: () => ({ width: 1000, height: 700 }) };
  const callbacks = {};
  let now = 2000, focusResult = null, reducedMotion = false;
  const B = {
    util: { clamp: (v, min, max) => Math.max(min, Math.min(max, v)), esc: String, fmtAway: () => '1 giờ' },
    S: { lastSeen: 1000, bun: { stats: { hunger: 70, thirst: 80 }, away: false }, focus: null, settings: { reduceMotion: false }, day: { morningDone: true } },
    now: () => now, isFirstRun: false, restoredFromBackup: false, WEAR_SLOTS: ['head'],
    store: { load() { calls.push('load'); }, saveNow() { calls.push('saveNow'); }, save() { calls.push('save'); } },
    sim: { advance: () => calls.push('advance') }, tasks: { ensureDay() { calls.push('ensureDay'); }, get: () => null },
    focus: { tick: () => { calls.push('focus.tick'); return focusResult; } }, plan: { rebuild() { calls.push('rebuild'); } },
    bun: { init() { calls.push('bun.init'); }, welcome: (...args) => calls.push(['welcome', ...args]), refresh() { calls.push('refresh'); }, celebrate() { calls.push('celebrate'); }, cheer: (kind, target) => calls.push(['cheer', kind, target]), focusStart() { calls.push('focusStart'); }, focusEnd: (done) => calls.push(['focusEnd', done]), sayCat: () => calls.push('sayCat') },
    ui: {
      init() { calls.push('ui.init'); }, renderHud() { calls.push('hud'); }, renderFocus() { calls.push('renderFocus'); }, renderActions() { calls.push('renderActions'); }, renderTabs() { calls.push('renderTabs'); }, renderAll() { calls.push('renderAll'); },
      openIntro() { calls.push('intro'); }, openAway() { calls.push('away'); }, openMorning() { calls.push('morning'); }, setTab: (tab) => calls.push(['tab', tab]), toast: (message) => calls.push(['toast', message]), notice: (title, message) => calls.push(['notice', title, message]), surprise() { calls.push('surprise'); }, confirm: async () => true, state: { tab: 'home' },
    },
    scene: { build() { calls.push('scene.build'); }, updateLight() {}, updateBowls() {}, updateJar() {}, layout() {}, spots: () => ({ bed: { x: 300, y: 700 }, rug: { x: 100, y: 700 }, front: { x: 200, y: 700 } }) },
    time: { hour: () => 13 }, rest: { activeAt: () => false }, planui: { shouldOpenNoon: () => true, openNoon: () => calls.push('noon'), openTimeUp: (...args) => calls.push(['timeUp', ...args]) },
    worldui: { init() { calls.push('world.init'); }, tick() { calls.push('world.tick'); } }, focusui: { init() { calls.push('focusui.init'); } },
    on: (name, fn) => { callbacks[name] = fn; }, emit() {},
  };
  const context = vm.createContext({
    window: { B, matchMedia: () => ({ matches: reducedMotion }), addEventListener: (name, fn) => { listeners[`window:${name}`] = fn; } },
    document: {
      readyState: 'loading', hidden: false,
      body: { classList: { toggle: (name, value) => classes.push([name, value]) } },
      documentElement: { classList: { toggle: (name, value) => classes.push([name, value]) } },
      addEventListener: (name, fn) => { listeners[name] = fn; }, getElementById: () => scene,
    },
    setTimeout: (fn, ms) => { callbacks[`timeout:${ms}`] = fn; timers.push({ fn, ms }); return timers.length; },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; },
  });

  run('js/main.js', context);
  B.applyMotion();
  listeners.DOMContentLoaded();
  assert.ok(calls.indexOf('load') < calls.indexOf('advance'));
  assert.ok(calls.includes('bun.init') && calls.includes('ui.init'));
  assert.equal(B.S.lastSeen, 2000);
  intervals.find((timer) => timer.ms === 20000).fn();
  assert.ok(calls.includes('hud') && calls.includes('refresh') && calls.includes('save') && calls.includes('noon') && calls.includes('world.tick'));
  callbacks.taskDone({ taskId: 'task-1' });
  assert.ok(calls.includes('celebrate'));
  callbacks.house({ bought: false, level: 0, item: { slot: 'bed' } });
  callbacks.house({ bought: true, item: { slot: 'bed' } });
  callbacks.house({ bought: true, item: { slot: 'head' } });
  callbacks.house({ level: 2 });
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'cheer' && call[1] === 'newWear'));
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'cheer' && call[1] === 'newHome'));
  callbacks.focus({ type: 'start', kind: 'work' });
  callbacks.focus({ type: 'start', kind: 'break' });
  callbacks.focus({ type: 'cancel', kind: 'work' });
  callbacks.focus({ type: 'cancel', kind: 'break' });
  callbacks.focus({ type: 'breakEnd' });
  callbacks.focus({ type: 'done', minutes: 5, timeUp: true, taskId: 'task-1', stepId: 'step-1' });
  callbacks.newDay();
  callbacks['timeout:600']();
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'timeUp'));
  assert.ok(calls.includes('focusStart'));
  assert.ok(classes.some(([name, value]) => name === 'reduce-motion' && value === false));
  reducedMotion = true;
  B.applyMotion();
  assert.ok(classes.some(([name, value]) => name === 'reduce-motion' && value === true));

  B.S.focus = {};
  intervals.find((timer) => timer.ms === 1000).fn();
  assert.ok(calls.includes('renderFocus'));
  B.S.focus = null;
  context.document.hidden = true; now += 1000; listeners.visibilitychange();
  context.document.hidden = false; now += 40 * 60000; listeners.visibilitychange();
  assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'notice'));
  listeners['window:pagehide']();
});

test('Bun binds to the room, speaks, responds to petting and settles for the night', () => {
  const timers = [], sounds = [], events = {};
  let animationFrame;
  let hour = 23;
  const classes = new Set();
  const flip = { style: {} }, inner = { style: { setProperty() {} }, classList: { add() {}, remove() {} }, getBoundingClientRect() {} };
  const fx = { innerHTML: '', inserted: [], firstElementChild: { setAttribute() {} }, lastElementChild: { remove() {} }, insertAdjacentHTML(_where, html) { this.inserted.push(html); } };
  const bun = {
    dataset: {}, style: {}, classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), toggle: (name, on) => on ? classes.add(name) : classes.delete(name) },
    querySelector: (selector) => ({ '.bun-flip': flip, '.bun-inner': inner, '.bun-fx': fx }[selector]), setAttribute() {}, isConnected: true,
  };
  const bubble = { textContent: '', style: {}, offsetWidth: 100, offsetHeight: 30, parentElement: { clientWidth: 400 }, classList: { add() {}, remove() {}, contains: () => false } };
  const actors = { addEventListener: (name, fn) => { events[name] = fn; } };
  const B = loadPureModule('js/bun.js', {
    util: { clamp: (v, min, max) => Math.max(min, Math.min(max, v)), rand: (min, max) => (min + max) / 2, pick: (items) => items[0], esc: String },
    art: { starPts: () => '' },
    S: { bun: { away: false, asleep: false, stats: { hunger: 80, thirst: 80, energy: 80, joy: 80 }, counters: { pet: 30, play: 10 }, outfit: {} }, house: { owned: [] }, day: { eveningDone: false, habitSaid: false }, habit: { hours: [] } },
    scene: {
      layout: () => ({ floor: { x1: 100, x2: 900, y1: 600, y2: 760 }, win: { x1: 100, x2: 200, top: 100, bot: 200 }, door: { x: 400, w: 100, top: 400 }, lvl: 1 }), placeBun() {}, fromScreen: (x, y) => ({ x, y }),
      toScreen: () => ({ x: 200, y: 120 }), spots: () => ({ bed: { x: 300, y: 700 }, front: { x: 800, y: 700 }, food: { x: 400, y: 700 }, water: { x: 500, y: 700 }, door: { x: 450, y: 700 }, rug: { x: 600, y: 700 }, window: { x: 150, y: 700 }, desk: { x: 700, y: 700 } }),
      weather: () => 'clear', light: () => ({ fireOn: false }),
    },
    mood: () => 'happy', time: { hour: () => hour }, careActions: { pet: () => { B.petted = true; } },
    friends: { pet: (id) => { events.friendId = id; }, nearest: () => null }, pets: { openMenu: (id) => { events.menuId = id; } },
    audio: { play: (name) => sounds.push(name) }, LINES: { pet: ['Gâu!'], goodnight: ['Ngủ ngon nha.'], taskDone: ['Giỏi lắm!'], taskBig: ['Đỉnh quá!'], allDone: ['Xong hết rồi!'], morning: ['Chào buổi sáng!'], focusStart: ['Bắt đầu nhé!'], focusEnd: ['Tập trung tốt lắm!'] },
    on: (name, fn) => { events[name] = fn; }, emit() {},
  }, {
    document: { documentElement: { classList: { contains: () => false } }, getElementById: (id) => ({ bun, bubble, svgActors: actors }[id]) },
    Math: Object.assign(Object.create(Math), { random: () => 0.99 }),
    performance: { now: () => 1000 }, requestAnimationFrame: (fn) => { animationFrame = fn; return 1; }, setInterval: () => 1,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
  });

  B.bun.init();
  B.bun.say('Xin chào');
  assert.equal(bubble.textContent, 'Xin chào');
  B.bun.pet();
  assert.equal(B.petted, true);
  assert.equal(bun.dataset.mouth, 'open');
  assert.ok(sounds.includes('happy'));
  assert.ok(fx.inserted.some((html) => html.includes('fx-heart')));
  B.bun.goodnight();
  assert.equal(bubble.textContent, 'Ngủ ngon nha.');
  assert.equal(B.bun.state.busy, false);
  assert.ok(timers.length > 0);

  B.bun.call();
  assert.equal(B.bun.state.target.x, 800);
  B.bun.state.x = 790;
  animationFrame(1100);
  assert.equal(B.bun.state.target, null);
  assert.ok(sounds.includes('bark'));
  B.bun.feedAnim('water');
  assert.equal(B.bun.state.target.x, 500);
  B.bun.state.x = 490;
  animationFrame(1200);
  assert.equal(B.bun.state.pose, 'eat');
  assert.ok(sounds.includes('drink'));
  B.bun.celebrate({ task: { priority: 'ui' } });
  assert.equal(bubble.textContent, 'Đỉnh quá!');
  assert.ok(fx.inserted.some((html) => html.includes('fx-spark')));
  assert.equal(B.bun.welcome(0), 'asleep');
  assert.equal(B.bun.state.pose, 'sleep');
  B.bun.morning();
  B.bun.focusStart();
  B.bun.focusEnd(true);
  assert.equal(B.bun.state.pose, 'stand');
  assert.equal(B.bun.gift(), true);
  B.bun.state.x = 790;
  animationFrame(1300);
  assert.equal(B.bun.state.target, null);
  B.bun.cheer('hello', { x: 300, y: 700 });
  B.bun.state.x = 310;
  animationFrame(1400);
  assert.equal(B.bun.state.target, null);
  B.bun.focusEnd(false);
  B.bun.nudge();
  B.bun.goodnight();

  const clickScene = (x, y, closest = () => null) => events.click({ target: { closest }, clientX: x, clientY: y });
  clickScene(0, 0, (selector) => selector === '#bun' ? true : null);
  assert.ok(sounds.includes('happy'));
  clickScene(150, 150);
  assert.equal(B.bun.state.target.x, 150);
  clickScene(450, 450);
  assert.equal(B.bun.state.target.x, 450);
  clickScene(500, 620);
  assert.equal(B.bun.state.target.x, 500);
  clickScene(0, 0, (selector) => selector === '.friend' ? { dataset: { id: 'friend-1' } } : null);
  assert.equal(events.friendId, 'friend-1');
  assert.equal(events.menuId, 'friend-1');
  B.room = { state: { on: true } };
  const blockedTarget = B.bun.state.target;
  clickScene(350, 700);
  assert.equal(B.bun.state.target, blockedTarget);

  B.room.state.on = false;
  B.bun.state.target = null;
  hour = 12;
  const direction = B.bun.state.dir;
  B.bun.nudge();
  animationFrame(2000);
  assert.equal(B.bun.state.busy, true);
  assert.notEqual(B.bun.state.dir, direction);
  B.bun.goodnight();
  B.S.habit.hours = Array(24).fill(0); B.S.habit.hours[12] = 3; B.S.habit.hours[8] = 3;
  B.bun.nudge();
  animationFrame(2200);
  assert.equal(B.S.day.habitSaid, true);
  assert.equal(B.bun.state.target.x, 700);
});

test('day boundary follows the chosen working day, also past midnight', () => {
  const B = loadTaskApp();
  B.now = () => Date.parse('2026-11-30T05:00:00');
  assert.equal(B.time.rollFor('08:00', '22:00'), 240);
  assert.equal(B.time.today(), '2026-11-30');

  // Ngày 10:00 tới 02:00: ranh giới lùi tới 06:00, nên 5 giờ sáng vẫn là hôm trước
  B.S.plan.dayStart = '10:00'; B.S.plan.dayEnd = '02:00';
  assert.equal(B.time.rollMin(), 360);
  assert.equal(B.time.today(), '2026-11-29');
  assert.equal(B.plan.nowMin(), 29 * 60);
  assert.equal(B.plan.endOf(B.S.plan), 26 * 60);
  assert.equal(B.plan.dayMin('01:30'), 25 * 60 + 30);

  // Vừa đổi giờ giữa ngày: ranh giới cũ giữ tới hết ngày đang dở
  B.S.plan.rollKeep = { min: 240, until: '2026-11-30' };
  assert.equal(B.time.today(), '2026-11-30');
  B.now = () => Date.parse('2026-12-01T05:00:00');
  assert.equal(B.time.today(), '2026-11-30');
});

test('unfinished work from an earlier day can be ticked late, taken today or kept', () => {
  const B = loadTaskApp(), yesterday = '2026-11-29', today = '2026-11-30';
  B.now = () => Date.parse('2026-11-30T09:00:00');
  const late = task({ id: 'late', date: yesterday, title: 'Chạy Uber', priority: 'i' });
  const other = task({ id: 'other', date: yesterday, title: 'Đọc sách' });
  B.S.tasks = [late, other];
  B.S.day.date = yesterday;
  B.S.history['2026-11-28'] = { total: 2, done: 2, items: [] };
  B.S.streak = { current: 3, best: 3, lastDate: '2026-11-28' };
  B.store.backup = () => {}; B.store.saveNow = () => true;

  assert.equal(B.tasks.ensureDay(), true);
  assert.equal(B.S.streak.current, 0);
  assert.deepEqual(Array.from(B.tasks.leftovers(), (item) => item.id), ['late', 'other']);
  assert.equal(B.tasks.toggle('late'), null);

  B.ach.check = () => {}; // xu thành tựu lần đầu không thuộc phép thử này
  const coins = B.S.coins, todayCoins = B.S.day.coinsEarned, res = B.tasks.completeLeft(late);
  assert.equal(res.late, true);
  assert.equal(late.done, true);
  assert.equal(late.date, yesterday);
  assert.equal(B.S.coins, coins + res.coins);
  assert.equal(B.S.day.coinsEarned, todayCoins);
  assert.equal(B.S.history[yesterday].done, 1);
  assert.equal(B.S.history[yesterday].coins, res.coins);
  assert.equal(B.S.history[yesterday].items.find((item) => item.t === 'Chạy Uber').d, 1);
  assert.equal(B.S.streak.current, 2);
  assert.equal(B.S.streak.lastDate, yesterday);
  assert.equal(B.tasks.completeLeft(late), null);

  B.tasks.takeToday(other);
  assert.equal(other.date, today);
  assert.equal(other.carried, 1);
  assert.equal(B.tasks.leftovers().length, 0);
});

test('a continuous block stays whole, skips inner breaks and absorbs meals', () => {
  const { B, taskById } = loadPlan();
  B.S.plan.lunchMin = 60;
  B.S.tasks = [task({ id: 'drive', title: 'Chạy Uber', est: 360, mode: 'block', prefTime: '10:00' })];
  B.tasks.get = (id) => taskById.get(id) || B.S.tasks.find((item) => item.id === id) || null;

  const fixed = B.plan.build('2026-11-29').blocks;
  const drive = fixed.find((block) => block.type === 'task');
  assert.deepEqual([drive.s, drive.e, drive.inner], [10 * 60, 16 * 60, 0]);
  assert.equal(fixed.some((block) => block.type === 'meal'), false);

  B.S.tasks[0].prefTime = null;
  const free = B.plan.build('2026-11-29').blocks.find((block) => block.type === 'task');
  assert.deepEqual([free.s, free.e], [9 * 60, 15 * 60]);
});

test('tasks can switch between a continuous block and small steps', () => {
  const B = loadTaskApp();
  const { task: drive } = B.tasks.add({ title: 'Chạy Uber', est: 600, mode: 'block' });
  assert.equal(drive.mode, 'block');
  assert.equal(drive.est, 600);
  assert.equal(drive.steps.length, 0);

  B.tasks.update(drive.id, { mode: 'split' });
  assert.equal(drive.mode, null);
  assert.ok(drive.steps.length > 1);

  B.tasks.update(drive.id, { mode: 'block', est: 900 });
  assert.equal(drive.mode, 'block');
  assert.equal(drive.steps.length, 0);
  assert.equal(drive.est, 900);
});
