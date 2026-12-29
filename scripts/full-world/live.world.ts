import {
  CORE_EDUCATION_WORLD,
  type WorldDefinition,
} from '../../runners/bot/tests/worlds';
import type { SchoolStaff } from './full-world.types';

/**
 * Мир живого прогона — `core-education`, каким его примут настоящие сервисы.
 * Сам он не правится: его id лежат в капсулах данных, а просроченный старт
 * набора нужен тестам догона.
 */
export const LIVE_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  persons: CORE_EDUCATION_WORLD.persons?.map((it) => ({
    ...it,
    uuid: it.uuid && standard(it.uuid),
  })),
  // Набор со стартом в прошлом сразу дал бы ментору дело, которого кейс не ждёт
  streams: CORE_EDUCATION_WORLD.streams?.map((it) =>
    it.status === 'enrollment' && it.startedAt?.startsWith('T-')
      ? { ...it, startedAt: it.startedAt.replace('T-', 'T+') }
      : it,
  ),
};

/** Dev-бот без списков взял бы `TEST_SCHOOL`, а там прежние id. */
export const LIVE_STAFF: SchoolStaff = {
  mentors: people(LIVE_WORLD.mentors),
  organizers: people(LIVE_WORLD.organizers),
};

/** `open-users` принимает uuid только с версией и вариантом по RFC. */
function standard(uuid: string): string {
  if (/^.{14}[1-8].{4}[89ab]/.test(uuid)) return uuid;
  return `${uuid.slice(0, 14)}4${uuid.slice(15, 19)}8${uuid.slice(20)}`;
}

function people(keys: readonly string[] = []): string[] {
  return keys.flatMap(
    (key) => LIVE_WORLD.persons?.find((it) => it.key === key)?.uuid ?? [],
  );
}
