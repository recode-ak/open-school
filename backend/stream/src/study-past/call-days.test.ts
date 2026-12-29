import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { CallDays } from './call-days';
import type { StudyPastCall } from './study-past.types';

const TOP = testUuid('цель студента');
const CARD = testUuid('визитка');
const SHOP = testUuid('магазин');
const [HEADER, CART] = ['запись:шапка', 'запись:корзина'];

type ImportInput = Extract<StudyPastCall, { uc: 'importGoal' }>['input'];

const place = {
  polisId: testUuid('полис'),
  managerId: testUuid('ментор'),
  personId: testUuid('студент'),
  name: 'Цель',
  result: 'Готово',
  kind: 'study.lesson',
};
const closed = (day: string) => ({
  outcome: 'completed' as const,
  day,
  words: 'Принято',
});
const lesson = (key: string, from: string, to: string) => ({
  key,
  text: 'Урок',
  from,
  to,
  outcome: 'done' as const,
});

const top = (extra: Partial<ImportInput> = {}): StudyPastCall => ({
  uc: 'importGoal',
  input: {
    ...place,
    projectId: TOP,
    day: '2026-06-01',
    lessons: [],
    ...extra,
  },
});
const card = (extra: Partial<ImportInput> = {}): StudyPastCall => ({
  uc: 'importGoal',
  input: {
    ...place,
    projectId: CARD,
    goalId: TOP,
    day: '2026-06-01',
    lessons: [lesson(HEADER, '2026-06-01', '2026-06-03')],
    closed: closed('2026-06-03'),
    ...extra,
  },
});
const shop = (day: string): StudyPastCall => ({
  uc: 'addGoal',
  input: {
    projectId: SHOP,
    managerId: place.managerId,
    name: 'Магазин',
    result: 'Готово',
    goalId: TOP,
    happened: { day, imported: true },
  },
});
const cart = (since: string, goalId = SHOP): StudyPastCall => ({
  uc: 'openAppTask',
  input: {
    key: CART,
    text: 'Урок',
    personIds: [place.personId],
    polisId: place.polisId,
    goalId,
    since: Date.parse(`${since}T10:00:00Z`),
    kind: place.kind,
    refs: {},
  },
});

const problems = (...calls: StudyPastCall[]) =>
  new CallDays(calls, '2026-06-10').problems();

describe('CallDays', () => {
  it('дни по порядку — помех нет, в один день — тоже', () => {
    expect(
      problems(top(), card(), shop('2026-06-03'), cart('2026-06-03')),
    ).toEqual([]);
    const day = '2026-06-10';
    const lessons = [lesson(HEADER, day, day)];
    expect(
      problems(
        top({ day, closed: closed(day) }),
        card({ day, lessons, closed: closed(day) }),
      ),
    ).toEqual([]);
  });

  it('идущий урок вернувшегося ждёт с прежней выдачи — не помеха', () => {
    expect(
      problems(
        top({ day: '2026-06-05' }),
        shop('2026-06-05'),
        cart('2026-06-04'),
      ),
    ).toEqual([]);
  });

  const cases: [string, StudyPastCall[], string][] = [
    [
      'урок кончился раньше, чем начался',
      [top(), card({ lessons: [lesson(HEADER, '2026-06-03', '2026-06-02')] })],
      `${CARD}: урок ${HEADER} кончился раньше, чем начался`,
    ],
    [
      'урок начат раньше цели',
      [top(), card({ day: '2026-06-02' })],
      `${CARD}: урок ${HEADER} начат раньше цели`,
    ],
    [
      'цель закрыта раньше последнего урока',
      [top(), card({ closed: closed('2026-06-02') })],
      `${CARD}: закрыта раньше, чем кончилась учёба`,
    ],
    [
      'цель закрыта раньше, чем начата',
      [top({ closed: closed('2026-05-31') })],
      `${TOP}: закрыта раньше, чем кончилась учёба`,
    ],
    [
      'проект начат раньше цели студента',
      [top({ day: '2026-06-02' }), card()],
      `${CARD}: начата раньше внешней цели`,
    ],
    [
      'начатый без уроков проект раньше цели студента',
      [top(), shop('2026-05-31')],
      `${SHOP}: начата раньше внешней цели`,
    ],
    [
      'проект закрыт позже цели студента',
      [top({ closed: closed('2026-06-02') }), card()],
      `${CARD}: закрыта позже внешней цели`,
    ],
    [
      'открытый урок начат после закрытия цели',
      [top(), card(), cart('2026-06-04', CARD)],
      `${CARD}: закрыта раньше, чем кончилась учёба`,
    ],
    [
      'день открытого урока ещё не наступил',
      [top(), shop('2026-06-03'), cart('2026-06-11')],
      `${SHOP}: день ещё не наступил — 2026-06-11`,
    ],
    [
      'день ещё не наступил',
      [top(), shop('2026-06-11')],
      `${SHOP}: день ещё не наступил — 2026-06-11`,
    ],
  ];
  for (const [name, calls, problem] of cases) {
    it(name, () => expect(problems(...calls)).toContain(problem));
  }
});
