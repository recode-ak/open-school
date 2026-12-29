import { beforeEach, describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { PolisStudy } from './polis-study';
import { StudyDiff } from './study-diff';
import {
  ANNA_CARD,
  ANNA_GOAL,
  BORIS_CARD,
  BORIS_GOAL,
  BORIS_SHOP,
  CALLS,
  MENTOR,
  POLIS,
  PolisGoalsFake,
} from './study-past.test-kit';
import { StudyPastWriter } from './writer';

// Сверка — последнее, что видят до ссылок: каждое расхождение она обязана
// назвать, по id и без имён людей.

let polis: PolisGoalsFake;
const diff = async () =>
  new StudyDiff(CALLS, await new PolisStudy(polis.call).seen(CALLS));
const goal = (id: string) => {
  const found = polis.goals.find(({ projectId }) => projectId === id);
  if (!found) throw new Error('цели нет');
  return found;
};

beforeEach(async () => {
  polis = new PolisGoalsFake();
  await new StudyPastWriter(polis.call, async () => {}).write(CALLS);
});

describe('StudyDiff', () => {
  it('записано всё как в файле — расхождений нет', async () => {
    const it = await diff();
    expect(it.wrong()).toEqual([]);
    expect(it.missing()).toEqual([]);
  });

  it('polis пуст — не хватает всего, а ошибок нет', async () => {
    polis = new PolisGoalsFake();
    const it = await diff();
    expect(it.missing()).toHaveLength(7);
    expect(it.wrong()).toEqual([]);
  });

  it.each([
    ['имя', () => (goal(ANNA_GOAL).name = 'Иное')],
    ['результат', () => (goal(ANNA_GOAL).result = 'Иное')],
    ['руководитель', () => (goal(ANNA_CARD).managerId = testUuid('иной'))],
    ['день', () => (goal(BORIS_GOAL).day = '2026-06-02')],
    ['день', () => (goal(BORIS_SHOP).day = '2026-06-02')],
    ['ход', () => (goal(BORIS_SHOP).step = 'submitted')],
    ['ход', () => (goal(BORIS_CARD).step = 'next')],
    ['ход', () => (goal(ANNA_CARD).step = 'accepted')],
    ['закрытие', () => delete goal(ANNA_GOAL).closed],
    [
      'закрытие',
      () =>
        (goal(BORIS_GOAL).closed = { outcome: 'stopped', day: '2026-06-09' }),
    ],
    ['внешняя цель', () => (goal(ANNA_CARD).goalId = BORIS_GOAL)],
  ])('другое в цели: %s', async (field, spoil) => {
    spoil();
    const wrong = (await diff()).wrong();
    expect(wrong).toHaveLength(1);
    expect(wrong[0]).toContain(`${field} —`);
    expect(wrong[0]).not.toContain('Анна');
  });

  it.each([
    ['текст', { text: 'Иной' }],
    ['начало', { from: '2026-06-05' }],
    ['конец', { to: '2026-06-05' }],
    ['исход', { outcome: 'cancelled' }],
    ['студент', { personId: MENTOR }],
  ])('другое в уроке: %s', async (field, change) => {
    Object.assign(polis.tasks[0] ?? {}, change);
    expect((await diff()).wrong()).toEqual([
      expect.stringContaining(`${field} —`),
    ]);
  });

  it('день начала открытого урока — с которого он ждёт', async () => {
    Object.assign(polis.tasks.at(-1) ?? {}, { since: 5 });
    expect((await diff()).wrong()).toEqual([expect.stringContaining('начало')]);
  });

  it('лишнее в целях учёбы — ошибка, чужое в полисе — нет', async () => {
    const own = goal(ANNA_GOAL);
    const alien = { ...own, projectId: testUuid('чужая'), name: 'Лицо' };
    polis.goals.push(alien);
    polis.goals.push({
      ...own,
      projectId: testUuid('в чужой'),
      goalId: alien.projectId,
    });
    expect((await diff()).wrong()).toEqual([]);

    polis.goals.push({
      ...own,
      projectId: testUuid('лишняя'),
      goalId: ANNA_GOAL,
    });
    polis.tasks.push({
      goalId: ANNA_CARD,
      polisId: POLIS,
      kind: 'study.lesson',
      key: 'лишний',
      text: 'Урок',
      personId: MENTOR,
    });
    expect((await diff()).wrong()).toHaveLength(2);
  });

  it('текущий проект не начат — недописанное, повтор начнёт', async () => {
    goal(BORIS_SHOP).step = 'next';
    const it = await diff();
    expect(it.missing()).toEqual([`${BORIS_SHOP}: не начата`]);
    expect(it.wrong()).toEqual([]);
  });

  it('не начат, и вызова на это в файле нет — ошибка', async () => {
    goal(BORIS_SHOP).step = 'next';
    const calls = CALLS.filter(({ uc }) => uc !== 'startGoal');
    const seen = await new PolisStudy(polis.call).seen(calls);
    const it = new StudyDiff(calls, seen);
    expect(it.missing()).toEqual([]);
    expect(it.wrong()).toEqual([expect.stringContaining('ход —')]);
  });

  it('уроки записаны, а цель нет — недописанное, не ошибка', async () => {
    polis.goals.splice(polis.goals.indexOf(goal(ANNA_CARD)), 1);
    const it = await diff();
    expect(it.missing()).toEqual([ANNA_CARD]);
    expect(it.wrong()).toEqual([]);
  });
});
