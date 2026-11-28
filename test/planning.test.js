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
    time: { today: () => '2026-11-28' },
    tasks: { get: (id) => taskById.get(id) || null },
  };
  const taskById = new Map();
  const context = vm.createContext({ window: { B } });
  run('js/data.js', context);
  run('js/plan.js', context);
  return { B, taskById };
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

function loadPlanUi({ tasks = [], blocks = [], overflow = [] } = {}) {
  const today = '2026-11-28';
  const plan = { summary: ['Ưu tiên việc quan trọng'], blocks, overflow, stats: { work: 30, end: 1020 }, madeAt: 1 };
  const B = {
    util: {
      $: () => null,
      $$: () => [],
      esc: (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])),
      fmtDate: (date) => date,
    },
    S: { plan: { noonAt: '12:00' }, tasks, focus: null },
    PRI: { i: { short: 'Quan trọng', coins: 22 } },
    RULES: { planBonus: 1.2 },
    icon: (name) => `<i>${name}</i>`,
    time: { today: () => today },
    plan: {
      get: () => plan,
      lateBy: () => 30,
      dayState: () => ({ order: ['task-1'] }),
      toMin: (time) => { const [hours, minutes] = time.split(':').map(Number); return hours * 60 + minutes; },
      nowMin: () => 13 * 60,
      fmtMin: (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
      remainingOf: () => 30,
    },
    tasks: { stats: () => ({ rate: 0, total: tasks.length, done: 0 }), fullSlotsLeft: () => 6, get: (id) => tasks.find((item) => item.id === id) || null, preview: () => ({ coins: 22 }) },
  };
  const context = vm.createContext({ window: { B } });
  run('js/planui.js', context);
  return B;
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
