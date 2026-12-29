import { beforeEach, describe, expect, it } from 'bun:test';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { PolisGoals } from './polis-goals.fixture';

// Договор polis о вложенных целях (его решение 281): по нему заглушка отвечает
// тестам учёбы, пока сервис их не умеет. Настоящий сервис — в тестах сборки.

const polisId = testUuid(1);
const [OUTER, INNER, OTHER] = [testUuid(2), testUuid(3), testUuid(4)];
const LESSON = {
  kind: 'study.lesson',
  key: 'урок',
  text: 'Урок «Шапка»',
  refs: {},
  personIds: [testUuid(9)],
  polisId,
  goalId: INNER,
};

let polis: PolisGoals;
const create = (projectId: string, name: string) =>
  polis.create({ projectId, polisId, name, result: 'Готово' });
const add = (projectId: string, name: string, goalId = OUTER) =>
  polis.add({ projectId, goalId, name, result: 'Готово' });

beforeEach(() => {
  polis = new PolisGoals();
  expectOk(create(OUTER, 'Айгерим — учёба'));
  expectOk(add(INNER, 'Лендинг'));
});

describe('PolisGoals', () => {
  it('занятый id отвечает раньше занятого имени', () => {
    expectErr(create(OUTER, 'Айгерим — учёба'), 'PROJECT_ID_TAKEN');
    expectErr(create(OTHER, 'айгерим —  учёба'), 'PROJECT_NAME_TAKEN');
  });

  it('имя сверяется среди соседних целей', () => {
    expectOk(create(OTHER, 'Лендинг'));
    expectErr(add(testUuid(5), 'Лендинг'), 'PROJECT_NAME_TAKEN');
    expectOk(add(testUuid(5), 'Лендинг', OTHER));
  });

  it('id вложенной занят, что бы ни стало с внешней', () => {
    expectOk(polis.stop({ projectId: OUTER, reason: 'Ушёл' }));

    expectErr(add(INNER, 'Лендинг'), 'PROJECT_ID_TAKEN');
    expectErr(add(OTHER, 'Магазин'), 'PROJECT_CLOSED');
  });

  it('вложенную берут в работу один раз; у верхней хода нет', () => {
    const start = (projectId: string) => polis.start({ projectId });
    expect(polis.goals()[1]).toBe('  Лендинг: next');

    expectOk(start(INNER));

    expect(polis.goals()[1]).toBe('  Лендинг: open');
    expectErr(start(INNER), 'PROJECT_GOAL_WRONG_STATE');
    expectErr(start(OUTER), 'PROJECT_NOT_NESTED');
    expectOk(polis.complete({ projectId: INNER }));
    expectErr(start(INNER), 'PROJECT_CLOSED');
  });

  it('внешнюю с открытой вложенной не выполнить; остановка идёт вглубь', () => {
    expect(polis.complete({ projectId: OUTER })).toMatchObject({
      error: {
        code: 'PROJECT_INSIDE_OPEN',
        payload: { projects: [{ projectId: INNER }] },
      },
    });

    expectOk(polis.stop({ projectId: OUTER, reason: 'Ушёл' }));
    expect(polis.goals()).toEqual([
      'Айгерим — учёба: stopped — Ушёл',
      '  Лендинг: stopped — Ушёл',
    ]);
  });

  it('открытая задача внутри держит обе цели', () => {
    expectOk(polis.open(LESSON));

    expectErr(
      polis.stop({ projectId: OUTER, reason: 'Ушёл' }),
      'PROJECT_INSIDE_OPEN',
    );
    expectErr(polis.complete({ projectId: INNER }), 'PROJECT_INSIDE_OPEN');

    expect(expectOk(polis.close(LESSON))).toEqual({ closed: true });
    expect(expectOk(polis.close(LESSON))).toEqual({ closed: false });
    expectOk(polis.complete({ projectId: INNER, words: 'Готово' }));
  });

  it('повтор закрытия — «закрыт» с тем, чем закрыт', () => {
    expectOk(polis.complete({ projectId: INNER }));

    expect(polis.stop({ projectId: INNER, reason: 'Ушёл' })).toMatchObject({
      error: { code: 'PROJECT_CLOSED', payload: { state: 'completed' } },
    });
  });

  it('в закрытой цели задачу не открыть', () => {
    expectOk(polis.complete({ projectId: INNER }));

    expectErr(polis.open(LESSON), 'PROJECT_CLOSED');
  });

  it('сверка открывает недостающее и закрывает лишнее своего вида', () => {
    expectOk(polis.open(LESSON));
    expectOk(polis.open({ ...LESSON, kind: 'stream.outcomeDue' }));
    const { kind, ...row } = LESSON;

    const synced = polis.sync({ kind, items: [{ ...row, key: 'другой' }] });

    expect(expectOk(synced)).toEqual({ opened: 1, closed: 1, refused: [] });
    expect(polis.tasks(kind).map(({ key }) => key)).toEqual(['другой']);
    expect(polis.tasks()).toHaveLength(2);
  });

  it('строка сверки в закрытой цели — отказ с кодом, остальные записаны', () => {
    const { kind, ...row } = LESSON;
    const shut = testUuid(77);
    expectOk(
      polis.create({
        projectId: shut,
        polisId: row.polisId,
        name: 'Б',
        result: 'б',
      }),
    );
    expectOk(polis.stop({ projectId: shut, reason: 'ушёл' }));

    const synced = polis.sync({
      kind,
      items: [
        { ...row, key: 'мимо', goalId: shut },
        { ...row, key: 'в списке' },
      ],
    });

    expect(expectOk(synced)).toEqual({
      opened: 1,
      closed: 0,
      refused: [{ key: 'мимо', code: 'PROJECT_CLOSED' }],
    });
  });
});
