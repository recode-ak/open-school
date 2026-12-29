import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type { SchoolWorld } from '../helpers/open-school-world.types';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from '../worlds';

// Курсы на боевой сборке бота:
// - П: «📖 Курсы» меню — каталог из хранилища курсов правит меню на месте;
// - С (ссылка снаружи): `/link` и `/start <код>` между двумя людьми —
//   файловое хранилище ссылок, экран с данными открывшего; deep link
//   `/start courses` — каталог без кода.
// Граница: тексты — снимки, двери каталога — код экрана; транзит пакета
// (разбор кода, неизвестный код, коллизия, отказ внутри беседы) — `dmg-ui`.

const CANDIDATE_UUID = '22222222-2222-2222-2222-222222222222';

const COURSE_JS = 'fafafafa-baba-4aba-8aba-babababababa'; // «Основы программирования»
const COURSE_TITLE = 'Основы программирования';

const CATALOG_MARK = 'Курс 1/';
const LINK_PREFIX = 'start=';
const WISH_AT = Date.UTC(2026, 8, 20, 12, 0, 0);

/** Мир желаний: Кандидат выразил желание пройти курс. */
const WISHES_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'courses-wishes',
  description: 'core-education с желанием Кандидата',
  wishes: [
    {
      uuid: 'aa000001-0000-4000-8000-000000000001',
      userId: CANDIDATE_UUID,
      target: { kind: 'course', courseId: COURSE_JS },
      status: 'expressed',
      createdAt: WISH_AT,
      updatedAt: WISH_AT,
      version: 0,
    },
  ],
};

/** Код ссылки из текста заметки `/link`: Telegram мог экранировать знаки. */
function linkCodeOf(text: string): string {
  const raw = text.split(LINK_PREFIX)[1] ?? '';
  return raw.replaceAll('\\', '').split(/\s/)[0] ?? '';
}

describe('каталог курсов', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('courses-catalog');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«📖 Курсы» меню беседы: каталог правит меню на месте', async () => {
    const guest = world.person('guest');
    await guest.say('/start');
    const menu = guest.last();

    await guest.press('📖 Курсы');

    expect(guest.last().message_id).toBe(menu.message_id);
    expect(guest.last().text).toContain(CATALOG_MARK);
  });
});

describe('ссылки на экраны', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('courses-links', {
      world: WISHES_WORLD,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Экран желания курса «Основы программирования» у Кандидата, у которого желание выражено: из каталога. */
  async function openCandidateWish() {
    const candidate = world.person('candidate');
    await candidate.say('/start');
    await candidate.press('📖 Курсы');
    await candidate.press('🎯 Моё желание');
    return candidate;
  }

  test('/link на экране беседы — ссылка; /start <код> у другого человека — тот же экран с его данными', async () => {
    const candidate = await openCandidateWish();
    const wishButtons = candidate
      .last()
      .keyboard.flat()
      .map((b) => b.text);

    await candidate.say('/link');
    const code = linkCodeOf(candidate.last().text);
    expect(code).toHaveLength(22);
    const guest = world.person('guest');
    await guest.say(`/start ${code}`);

    expect(guest.last().text).toContain(COURSE_TITLE);
    const guestButtons = guest
      .last()
      .keyboard.flat()
      .map((b) => b.text);
    // Чужой экран желания — со своими кнопками гостя, не владельца.
    expect(guestButtons).not.toEqual(wishButtons);
    expect(guestButtons.some((b) => !wishButtons.includes(b))).toBe(true);
  });

  test('/start courses — ссылка на каталог без кода: каталог беседы', async () => {
    const guest = world.person('guest');

    await guest.say('/start courses');

    expect(guest.last().text).toContain(CATALOG_MARK);
  });
});
