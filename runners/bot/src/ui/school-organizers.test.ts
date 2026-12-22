import { afterEach, describe, expect, mock, test } from 'bun:test';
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
      roles: ['GUEST'],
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
    });

    expect(await organizers.peers()).toEqual([]);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });
});
