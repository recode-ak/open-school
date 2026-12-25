import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { DATA_FILES, U7_SCHOOL_ID } from '@o-scl/assembly';
import {
  GroupParticipantId,
  GroupParticipantJsonRepo,
} from '@o-scl/assembly/testing';
import { buildWorldState } from './builder';
import { CORE_EDUCATION_WORLD } from './core-education';
import { materializeWorld } from './materializer';
import { ORGANIZER_TASKS_WORLD } from './organizer-tasks';
import { getWorld } from './registry';
import type { WorldDefinition } from './types';
import { checkWorld } from './world-check';

// Мир `organizer-tasks` для ручной проверки сверки задач организаторов: к
// `core-education` добавлены два человека — Алия с ждущей заявкой и Аскар без
// основания в группе студентов. Вошедшего без основания в dev-боте не сделать
// (нужна настоящая группа Telegram), поэтому записи участников лежат в мире.

const TEST_CACHE_DIR = path.join('/tmp', 'u7-test-organizer-tasks-cache');
const TEST_TARGET_DIR = path.join('/tmp', 'u7-test-organizer-tasks-target');
const GROUP_PARTICIPANTS = DATA_FILES['group-participant'];

const personUuid = (def: WorldDefinition, key: string): string => {
  const state = buildWorldState(def);
  const name = def.persons?.find((p) => p.key === key)?.name;
  const user = state.users.find((u) => u.name === name);
  if (!user) throw new Error(`Нет человека ${key}`);
  return user.uuid;
};

describe('Мир organizer-tasks: проверка и реестр', () => {
  it('зарегистрирован под именем organizer-tasks и проходит world:check', () => {
    expect(getWorld('organizer-tasks')).toBe(ORGANIZER_TASKS_WORLD);
    const result = checkWorld(ORGANIZER_TASKS_WORLD, { logger: () => {} });
    expect(result.violations).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('расширяет core-education: те же организаторы, ни одного участника там нет', () => {
    expect(ORGANIZER_TASKS_WORLD.organizers).toEqual(
      CORE_EDUCATION_WORLD.organizers,
    );
    expect(buildWorldState(CORE_EDUCATION_WORLD).groupParticipants).toEqual([]);
  });

  it('участник без основания, у которого есть запись студента, — отказ', () => {
    const stream = CORE_EDUCATION_WORLD.streams?.[0];
    if (!stream) throw new Error('В core-education нет потока');
    const bad: WorldDefinition = {
      ...ORGANIZER_TASKS_WORLD,
      students: [
        ...(ORGANIZER_TASKS_WORLD.students ?? []),
        {
          key: 'student-askar',
          personKey: 'askar',
          streamKey: stream.key,
          enrolledAt: 'T-1d',
          status: 'enrolled',
        },
      ],
    };

    const result = checkWorld(bad, { logger: () => {} });

    expect(result.valid).toBe(false);
    expect(result.violations.map((v) => v.code)).toContain(
      'OUTSIDER_HAS_STUDENT_RECORD',
    );
  });

  it('участник без основания с ролью школы — отказ', () => {
    const bad: WorldDefinition = {
      ...ORGANIZER_TASKS_WORLD,
      mentors: [...(ORGANIZER_TASKS_WORLD.mentors ?? []), 'askar'],
    };

    const result = checkWorld(bad, { logger: () => {} });

    expect(result.valid).toBe(false);
    expect(result.violations.map((v) => v.code)).toContain(
      'OUTSIDER_HAS_SCHOOL_ROLE',
    );
  });

  it.each([{ moderator: true }, { author: true }] as const)(
    'участник без основания — модератор или автор (%o) — отказ',
    (flag) => {
      const bad: WorldDefinition = {
        ...ORGANIZER_TASKS_WORLD,
        persons: (ORGANIZER_TASKS_WORLD.persons ?? []).map((p) =>
          p.key === 'askar' ? { ...p, ...flag } : p,
        ),
      };

      const result = checkWorld(bad, { logger: () => {} });

      expect(result.violations.map((v) => v.code)).toContain(
        'OUTSIDER_HAS_SCHOOL_ROLE',
      );
    },
  );

  it('запись участника о человеке, которого нет в мире, — отказ', () => {
    const bad: WorldDefinition = {
      ...ORGANIZER_TASKS_WORLD,
      groupParticipants: [
        ...(ORGANIZER_TASKS_WORLD.groupParticipants ?? []),
        { key: 'ghost', personKey: 'ghost', outsider: { since: 'T-1d' } },
      ],
    };

    const result = checkWorld(bad, { logger: () => {} });

    expect(result.violations.map((v) => v.code)).toContain(
      'GROUP_PARTICIPANT_USER_NOT_FOUND',
    );
  });
});

describe('Мир organizer-tasks: посев', () => {
  beforeEach(async () => {
    await rm(TEST_CACHE_DIR, { force: true, recursive: true });
    await rm(TEST_TARGET_DIR, { force: true, recursive: true });
  });

  afterEach(async () => {
    await rm(TEST_CACHE_DIR, { force: true, recursive: true });
    await rm(TEST_TARGET_DIR, { force: true, recursive: true });
  });

  it('пишет две записи участников с id по GroupParticipantId, репозиторий их читает', async () => {
    await materializeWorld('organizer-tasks', {
      cacheDir: TEST_CACHE_DIR,
      targetDir: TEST_TARGET_DIR,
    });
    const file = path.join(TEST_TARGET_DIR, GROUP_PARTICIPANTS);
    const rows = JSON.parse(await readFile(file, 'utf-8')) as {
      uuid: string;
    }[];
    const aliyaId = personUuid(ORGANIZER_TASKS_WORLD, 'aliya');
    const askarId = personUuid(ORGANIZER_TASKS_WORLD, 'askar');
    const idOf = (userId: string) =>
      GroupParticipantId.of(U7_SCHOOL_ID, userId);

    expect(rows.map((r) => r.uuid).sort()).toEqual(
      [idOf(aliyaId), idOf(askarId)].sort(),
    );

    const repo = new GroupParticipantJsonRepo(file);
    const aliya = await repo.findById(idOf(aliyaId));
    expect(aliya?.isJoinPending()).toBe(true);
    expect(aliya?.personId()).toBe(aliyaId);
    expect(aliya?.joinRequest()?.requestedAt).toBeNumber();

    const outsiders = await repo.findOutsiders();
    expect(outsiders.map((o) => o.uuid)).toEqual([idOf(askarId)]);
    expect(outsiders[0]?.isOutsider()).toBe(true);
  });

  it('давность задач: заявка Алии подана позже, чем Аскар вошёл без основания', async () => {
    const state = buildWorldState(ORGANIZER_TASKS_WORLD);
    const day = 24 * 60 * 60 * 1000;
    const request = state.groupParticipants.find((p) => p.request);
    const outsider = state.groupParticipants.find((p) => p.outsider);
    const anchor = ORGANIZER_TASKS_WORLD.anchorDate?.getTime() ?? 0;

    expect(request?.request?.status).toBe('pending');
    expect(request?.request?.requestedAt).toBe(anchor - 3 * day);
    expect(outsider?.outsider?.since).toBe(anchor - 9 * day);
  });

  it('core-education после посева — без streams/group-participants.json', async () => {
    await materializeWorld('core-education', {
      cacheDir: TEST_CACHE_DIR,
      targetDir: TEST_TARGET_DIR,
    });

    expect(existsSync(path.join(TEST_TARGET_DIR, GROUP_PARTICIPANTS))).toBe(
      false,
    );
  });
});
