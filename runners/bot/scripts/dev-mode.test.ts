import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MemoryLogger, TempDir } from 'dmg-core/testing';
import { TestUpdates } from 'dmg-ui/tg-bot/testing';
import { DevMode } from './dev-mode';

// Что школа добавляет к `DevPersonas` и `DevClock` пакета: люди мира из
// `world.json`, хранение сдвига часов и приветствие. Подмена, формы `/clock`
// и перенаправление — тесты пакета; на боевой сборке — `dev-persona.e2e`.

const DEV = 999_111;
const DAY = 24 * 60 * 60_000;
const HOUR = 60 * 60_000;
/** 08.12.2026 15:30:20 в Уральске (UTC+5). */
const SYSTEM_NOW = Date.UTC(2026, 11, 8, 10, 30, 20);

const updates = new TestUpdates();

describe('DevMode', () => {
  let tmp: TempDir;
  let worldFile: string;
  /** Моменты до перевода и сдвиг, уже лежащий в файле, когда позвали колбэк. */
  let shifts: { before: number; saved: unknown }[];
  /** Догон заданий продукта после записи о вызове. */
  let catchUp: () => Promise<void>;

  beforeEach(() => {
    tmp = TempDir.create('dev-mode-');
    worldFile = path.join(tmp.path, 'world.json');
    writeFileSync(
      worldFile,
      JSON.stringify({ name: 'core-education', hash: 'h' }),
    );
    shifts = [];
    catchUp = async () => {};
  });
  afterEach(() => tmp.dispose());

  const world = () => JSON.parse(readFileSync(worldFile, 'utf-8'));
  /** Запуск бота: каждый вызов — новый процесс над тем же каталогом. */
  const start = () =>
    new DevMode({
      dev: DEV,
      dbDir: tmp.path,
      zone: 'Asia/Oral',
      logger: new MemoryLogger(),
      onShift: (before) => {
        shifts.push({ before, saved: world().clockOffsetMs });
        return catchUp();
      },
      now: () => SYSTEM_NOW,
    });
  const say = (mode: DevMode, text: string) =>
    mode.receive(updates.text(DEV, text));

  test('сдвиг переживает перезапуск, переводы до и после него складываются', async () => {
    const first = start();
    await say(first, '/clock +1d');
    await say(first, '/clock +3h');
    expect(world()).toEqual({
      name: 'core-education',
      hash: 'h',
      clockOffsetMs: DAY + 3 * HOUR,
    });

    const second = start();
    expect(second.clock?.()).toBe(SYSTEM_NOW + DAY + 3 * HOUR);
    await say(second, '/clock +2d');

    expect(world().clockOffsetMs).toBe(3 * DAY + 3 * HOUR);
    const third = start();
    expect(third.clock?.()).toBe(SYSTEM_NOW + 3 * DAY + 3 * HOUR);
    const status = await say(third, '/clock');
    expect(status.kind === 'reply' && status.reply.text).toContain(
      'сдвиг +3 д 3 ч',
    );
  });

  test('колбэк сдвига — после записи сдвига, с моментом до перевода', async () => {
    const mode = start();
    await say(mode, '/clock +1d');
    await say(mode, '/clock +3h');

    expect(shifts).toEqual([
      { before: SYSTEM_NOW, saved: DAY },
      { before: SYSTEM_NOW + DAY, saved: DAY + 3 * HOUR },
    ]);
  });

  test('догон заданий сорвался — ответ говорит об этом, сдвиг сохранён', async () => {
    catchUp = async () => {
      throw new Error('сбой догона');
    };

    const reply = await say(start(), '/clock +1d');

    const text = reply.kind === 'reply' ? reply.reply.text : '';
    expect(text).toContain('Колбэк сдвига не удался');
    expect(world().clockOffsetMs).toBe(DAY);
  });

  test('без world.json часов нет: /clock — обычный текст, файл не появляется', async () => {
    tmp.dispose();
    const mode = start();
    const command = updates.text(DEV, '/clock +1d');

    expect(mode.clock).toBeUndefined();
    expect(mode.clockText()).toBeUndefined();
    expect(await mode.receive(command)).toEqual({
      kind: 'update',
      update: command,
    });
    expect(existsSync(worldFile)).toBe(false);
    // Персоны — мира по умолчанию
    expect(mode.greeting()).toContain('/persona andrey — Андрей');
  });

  test('персоны — люди мира из world.json, без бот-админа', async () => {
    writeFileSync(worldFile, JSON.stringify({ name: 'organizer-tasks' }));
    const reply = await say(start(), '/persona');

    const text = reply.kind === 'reply' ? reply.reply.text : '';
    expect(text).toContain('aliya — Алия Студентова');
    expect(text).toContain('marina — Марина');
    expect(text).not.toContain('botAdmin');
  });

  test('список /persona — с ролями людей мира, без роли — только имя', async () => {
    const reply = await say(start(), '/persona');

    const lines = reply.kind === 'reply' ? reply.reply.text.split('\n') : [];
    expect(lines).toContainEqual(
      expect.stringMatching(
        /^\d+\. dev — Алексей \(ментор Потока 2 и автор курсов\)$/,
      ),
    );
    expect(lines).toContainEqual(
      expect.stringMatching(/^\d+\. author — Автор курсов$/),
    );
  });

  test('мир из world.json не зарегистрирован — отказ старта с его именем', () => {
    writeFileSync(worldFile, JSON.stringify({ name: 'нет-такого' }));
    expect(start).toThrow('нет-такого');
  });

  test.each([
    [23 * HOUR + 59 * 60_000, 'сдвиг +23 ч 59 мин,'],
    // Доли минуты — не часть сдвига
    [DAY + 20_000, 'сдвиг +1 д,'],
  ])('сдвиг %d мс — крупными единицами', (clockOffsetMs, text) => {
    writeFileSync(
      worldFile,
      JSON.stringify({ name: 'core-education', clockOffsetMs }),
    );
    expect(start().clockText()).toContain(text);
  });

  test('приветствие: люди с ролями и полный сдвиг, в том числе после перезапуска', async () => {
    const fresh = start().greeting();
    expect(fresh).toContain(
      '/persona dev — Алексей: ментор Потока 2 и автор курсов',
    );
    expect(fresh).toContain('сам собой.\n\n• /persona ');
    // Роли у автора нет — строка без неё
    expect(fresh).toContain('/persona author — Автор курсов\n');
    expect(fresh).toContain('сдвига нет, сейчас 08.12.2026 15:30');

    await say(start(), '/clock +1d');
    await say(start(), '/clock +3h');

    const again = start();
    expect(again.clockText()).toBe(
      '🕰 Часы мира: сдвиг +1 д 3 ч, сейчас 09.12.2026 18:30 (UTC+5).',
    );
    expect(again.greeting()).toContain(again.clockText() ?? '-');
  });
});
