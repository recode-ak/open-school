import { afterEach, describe, expect, mock, test } from 'bun:test';
import { ok } from 'dmg-core';
import { MemoryLogger, testUuid } from 'dmg-core/testing';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from '../../tests/worlds';
import { SchoolOrganizers } from './school-organizers';
import type { SchoolOrganizersSpec } from './school-organizers.types';
import { TelegramPeople } from './telegram-people';

// Организаторы школы как адресаты Telegram: список uuid из сборки (query
// `listSchoolOrganizers` от системы) → id личных чатов строками. Выбор, кому
// из них писать, — у сторожа группы (`student-group-guard.test.ts`).

const CHANNEL = 'dmg-ui-dialog';
const ORGANIZER_TG = 1030;
const MENTOR_TG = 1004;
/** Организатор школы без профиля: ключ без записи среди людей мира. */
const GHOST_ORGANIZER = 'ghost-organizer';

/** Мир `core-education` и организаторы по ключам людей мира. */
const worldOf = (organizers: readonly string[]): WorldDefinition => ({
  ...CORE_EDUCATION_WORLD,
  name: 'core-education-school-organizers',
  organizers: [...organizers],
  persons: [
    ...(CORE_EDUCATION_WORLD.persons ?? []),
    {
      key: 'organizer',
      name: 'Организатор',
      telegramId: ORGANIZER_TG,
      registeredAt: 'T-90d',
    },
  ],
});

describe('SchoolOrganizers', () => {
  let app: TestApp | undefined;

  afterEach(async () => {
    await app?.cleanup();
    app = undefined;
  });

  const organizersOf = async (keys: readonly string[]) => {
    app = await createTestApp('school-organizers', worldOf(keys));
    return new SchoolOrganizers({
      api: app.apiApp,
      people: new TelegramPeople({
        api: app.apiApp,
        callers: app.callers,
        channel: CHANNEL,
      }),
      channel: CHANNEL,
      logger: new MemoryLogger(),
    });
  };

  test('организаторы с профилем — id их личных чатов строками, в порядке списка сборки', async () => {
    const organizers = await organizersOf(['organizer', 'dev']);

    expect(await organizers.peers()).toEqual([
      String(ORGANIZER_TG),
      String(MENTOR_TG),
    ]);
  });

  test('организатор без профиля пропущен, остальные остались', async () => {
    const organizers = await organizersOf([GHOST_ORGANIZER, 'organizer']);

    expect(await organizers.peers()).toEqual([String(ORGANIZER_TG)]);
  });

  test('организаторов нет — пусто', async () => {
    const organizers = await organizersOf([]);

    expect(await organizers.peers()).toEqual([]);
  });

  test('номер организатора не прочитан — он пропущен с error без данных, остальные остались', async () => {
    const [silent, known] = [testUuid(1), testUuid(2)];
    const logger = new MemoryLogger();
    const organizers = new SchoolOrganizers({
      api: {
        dispatch: async () =>
          ok([{ userId: silent }, { userId: known }]) as never,
      },
      people: {
        peerOf: async (uuid) => {
          if (uuid === silent) throw new TypeError(`чтение ${uuid} недоступно`);
          return String(ORGANIZER_TG);
        },
      },
      channel: CHANNEL,
      logger,
    });

    expect(await organizers.peers()).toEqual([String(ORGANIZER_TG)]);
    expect(logger.records.map((r) => r.level)).toEqual(['error']);
    expect(JSON.stringify(logger.records)).not.toContain(silent);
  });

  test('запрос списка отклонён — пусто, без броска', async () => {
    const dispatch = mock<SchoolOrganizersSpec['api']['dispatch']>(
      async () =>
        ({
          ok: false,
          error: { code: 'FORBIDDEN', kind: 'forbidden', label: 'нет' },
        }) as never,
    );
    const organizers = new SchoolOrganizers({
      api: { dispatch },
      people: { peerOf: async () => String(ORGANIZER_TG) },
      channel: CHANNEL,
      logger: new MemoryLogger(),
    });

    expect(await organizers.peers()).toEqual([]);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });
});
