import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  SendDaySummariesJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import { expectOk } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { CORE_EDUCATION_ANCHOR } from '../worlds';

// Вечерние сводки на боевой сборке бота (мир `core-education`): студент
// занимается, в 22:00 задание `sendDaySummaries` → «Итог дня» ему и ментору; сводка пришла посреди занятия — кнопка шага выше неё жива.
// Граница: счёт — `StudyDayDqs`, окно, повторы и сбои — тест Job, тексты —
// снимки примеров.

const MINUTE = 60_000;

const STUDY = '🎓 Моя учёба';
const START = '▶️ Начать занятие';
const COMPLETE = '✅ Выполнено';
const SECOND_STEP_BODY = 'Язык JavaScript имеет динамическую типизацию';
const LESSON_DONE = 'Урок «Переменные и типы» пройден';

const HEAD = '📊 Итог дня\n';

/** 22:00 по школе в день якоря мира. */
const zone = LocalZone.of(TEST_SCHOOL.timeZone);
const ten = zone.parseLocal(
  `${zone.dayOf(CORE_EDUCATION_ANCHOR.getTime())}T22:00`,
);
if (ten === undefined) throw new Error('в дне якоря мира нет 22:00');
const EVENING: number = ten;

const summariesOf = (person: SchoolPerson) =>
  person.lines().filter((line) => line.text.startsWith(HEAD));

describe('E2E: вечерние сводки', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('study-day-summary-e2e', {
      at: EVENING - 10 * MINUTE,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  const runAt = async (at: number) => {
    world.core.setNow(at);
    expectOk(
      await world.core.app.runJob(StreamModuleDef, SendDaySummariesJobDef),
    );
    await world.settled();
  };

  test('шаг до 22:00 → сводки студенту и ментору, по одной и после повтора; следующий шаг закрывается кнопкой выше сводки', async () => {
    const andrey = world.person('andrey');
    const mentor = world.person('dev');
    await andrey.say('/start');
    await andrey.press(STUDY);
    await andrey.press(START);
    await andrey.press(COMPLETE);
    expect(andrey.last().text).toContain(SECOND_STEP_BODY);

    await runAt(EVENING);
    await runAt(EVENING + 10 * MINUTE);

    const [toStudent, ...moreToStudent] = summariesOf(andrey);
    expect(toStudent?.text).toContain('Шагов:\n- сегодня: 1');
    expect(moreToStudent).toEqual([]);
    const [toMentor, ...moreToMentor] = summariesOf(mentor);
    expect(toMentor?.text).toContain('Андрей — 1 шаг\nПроект 1/');
    expect(moreToMentor).toEqual([]);

    await andrey.pressIn(SECOND_STEP_BODY, COMPLETE);

    expect(andrey.last().text).toContain(LESSON_DONE);
  });
});
