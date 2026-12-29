import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  SendWeekSummariesJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { CORE_EDUCATION_ANCHOR } from '../worlds';

// Недельные сводки на боевой сборке бота (мир `core-education`): студент
// занимается в среду, в понедельник в 9:00 задание `sendWeekSummaries` → «Итог
// недели» ему и ментору. Граница: счёт — `StudyWeekDqs`, окно, повторы и сбои —
// тест Job, тексты — снимки примеров.

const HOUR = 60 * 60_000;

/** Якорь мира — среда, 9:00 школы; через пять суток — понедельник, 9:00. */
const MONDAY = CORE_EDUCATION_ANCHOR.getTime() + 5 * 24 * HOUR;

const summariesOf = (person: SchoolPerson) =>
  person
    .lines()
    .map((line) => line.text)
    .filter((text) => text.startsWith('📊 Итог недели\n'));

describe('E2E: недельные сводки', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('study-week-summary-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  const runAt = async (at: number) => {
    world.core.setNow(at);
    expectOk(
      await world.core.app.runJob(StreamModuleDef, SendWeekSummariesJobDef),
    );
    await world.settled();
  };

  test('шаг в среду → в понедельник сводки студенту и ментору, по одной и после повтора', async () => {
    const andrey = world.person('andrey');
    await andrey.say('/start');
    await andrey.press('🎓 Моя учёба');
    await andrey.press('▶️ Начать занятие');
    await andrey.press('✅ Выполнено');

    await runAt(MONDAY);
    await runAt(MONDAY + HOUR);

    expect(summariesOf(andrey)).toEqual([
      expect.stringContaining('- за эту неделю: 1\n'),
    ]);
    expect(summariesOf(world.person('dev'))).toEqual([
      expect.stringContaining('- Андрей — 1 шаг за 1 день'),
    ]);
  });
});
