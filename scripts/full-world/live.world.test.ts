import { expect, test } from 'bun:test';
import { CORE_EDUCATION_WORLD } from '../../runners/bot/tests/worlds';
import { LIVE_STAFF, LIVE_WORLD } from './live.world';

/** Версия 1–8 и вариант RFC 9562: так проверяет `open-users`. */
const UUID =
  /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

test('те же люди, но с uuid, которые примет open-users', () => {
  const people = (LIVE_WORLD.persons ?? []).map((it) => it.uuid);

  expect(people).toHaveLength(CORE_EDUCATION_WORLD.persons?.length ?? 0);
  expect(new Set(people).size).toBe(people.length);
  for (const it of people) expect(it).toMatch(UUID);
});

test('ментор и организатор школы — люди этого мира', () => {
  const people = new Set((LIVE_WORLD.persons ?? []).map((it) => it.uuid));

  expect(LIVE_STAFF.mentors.length).toBeGreaterThan(0);
  expect(LIVE_STAFF.organizers.length).toBeGreaterThan(0);
  for (const it of [...LIVE_STAFF.mentors, ...LIVE_STAFF.organizers]) {
    expect(people).toContain(it);
  }
});

test('набор со стартом в прошлом перенесён вперёд', () => {
  const dates = (LIVE_WORLD.streams ?? [])
    .filter((it) => it.status === 'enrollment')
    .map((it) => String(it.startedAt));

  expect(dates).not.toBeEmpty();
  for (const it of dates) expect(it).toStartWith('T+');
});
