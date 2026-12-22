import { describe, expect, it } from 'bun:test';
import { UiCodeScanner } from './ui-code-scanner';

// Проверка кода UI на файлах в памяти: канал оболочки `runners/*/src/ui` —
// запрет выхода относительным путём за свой каталог; описание `platform/ui/src` и фронт
// `frontend/<m>/<зона>/src` — только запреты текста (импорты фронта держат
// слои `dmg-ui` и lint D-OS-7); во всех трёх зонах — запреты текста.
// Формулировку «почему» тест не фиксирует: строка — `<файл>:<строка>: …`, с ID
// там, где он задан.

const file = (path: string, text: string) => ({ path, text });

const CHANNEL = 'runners/bot/src/ui/school/a.view.ts';
const UI = 'platform/ui/src/school/explore-school/a.ts';
const FRONT = 'frontend/school/chat/src/explore-school/a.view.ts';
const FRONT_APP = 'frontend/app/src/card-guard.ts';

/** Пакеты раннеров по каталогу (имя из `runners/<r>/package.json`); `wa-bot` — вымышленный. */
const RUNNER_PACKAGES = {
  'runners/bot/': '@o-scl/bot',
  'runners/wa-bot/': '@o-scl/wa-bot',
};

const scan = (...files: { path: string; text: string }[]) =>
  new UiCodeScanner(RUNNER_PACKAGES).check(files);

/** Строки нарушений одного места `path:line`. */
const at = (lines: readonly string[], path: string, line: number) =>
  lines.filter((entry) => entry.includes(`${path}:${line}: `));

describe('UiCodeScanner: канал — запрет выхода за каталог', () => {
  it('@o-scl/assembly и dmg-ui/tg-bot — без нарушений', () => {
    const text = [
      "import { OpenSchoolApp } from '@o-scl/assembly';",
      "import { TELEGRAM_CAPABILITIES } from 'dmg-ui/tg-bot';",
      "import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';",
    ].join('\n');

    expect(scan(file(CHANNEL, text))).toEqual([]);
  });

  it('выход за каталог канала (infra/ раннера) относительным путём и по имени пакета раннера — нарушения', () => {
    const imports = [
      "import { clock } from '../../infra/x';",
      "import { buttons } from '../../infra/y';",
      "import type { Actor } from '@o-scl/bot/src/infra/z';",
    ];
    const lines = scan(file(CHANNEL, imports.join('\n')));

    expect(lines).toHaveLength(imports.length);
    imports.forEach((source, i) => {
      const spec = /from '([^']+)'/.exec(source)?.[1] ?? '';
      const found = at(lines, CHANNEL, i + 1);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain('D-OS-7');
      expect(found[0]).toContain(spec);
    });
  });

  it('frontend/app/src — правила канала не применяются: выход за каталог не нарушение', () => {
    const text = [
      "import { clock } from '../../infra/x';",
      "import type { Actor } from '@o-scl/bot/src/infra/z';",
    ].join('\n');

    expect(scan(file(FRONT_APP, text))).toEqual([]);
  });

  it('@o-scl/ui и относительный путь внутри каталога канала — без нарушений', () => {
    const text = [
      "import { OpenSchoolUiSetDef } from '@o-scl/ui';",
      "import { SchoolHubView } from './school-hub.view';",
      "import { openSchoolBotViews } from '../open-school-bot-views';",
    ].join('\n');

    expect(scan(file(CHANNEL, text))).toEqual([]);
  });

  // Тест канала и общие тесты раннера: `runners/<r>/tests/`.
  const BOT_TEST = 'runners/bot/src/ui/a.test.ts';
  const BOT_KIT = 'runners/bot/src/ui/a.test-kit.ts';
  const BOT_SCHOOL_TEST = 'runners/bot/src/ui/school/a.test.ts';
  const OTHER_TEST = 'runners/other/src/ui/a.test.ts';
  const APP = "import { createTestApp } from '../../tests/helpers/test-app';";

  it('*.test.ts канала — помощник из своего runners/<r>/tests/ без нарушений', () => {
    const lines = scan(
      file(BOT_TEST, APP),
      file(BOT_KIT, APP),
      file(
        BOT_SCHOOL_TEST,
        "import { createTestApp } from '../../../tests/helpers/test-app';",
      ),
      file(OTHER_TEST, APP),
    );

    expect(lines).toEqual([]);
  });

  it('*.test.ts канала — выход за каталог не в свой tests/ и в чужой tests/ — нарушения', () => {
    const cases = [
      {
        path: BOT_SCHOOL_TEST,
        text: "import { devPersona } from '../../scripts/dev-persona';",
      },
      {
        path: BOT_TEST,
        text: "import { createTestApp } from '../../../other/tests/helpers/test-app';",
      },
    ];
    const lines = scan(...cases.map(({ path, text }) => file(path, text)));

    expect(lines).toHaveLength(cases.length);
    for (const { path, text } of cases) {
      const found = at(lines, path, 1);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(
        'не выходит относительным путём за свой каталог',
      );
      expect(found[0]).toContain(/from '([^']+)'/.exec(text)?.[1] ?? '');
    }
  });

  it('не тест канала — импорт из tests/ по-прежнему нарушение', () => {
    const lines = scan(file(CHANNEL, APP));

    expect(lines).toHaveLength(1);
    expect(at(lines, CHANNEL, 1)).toHaveLength(1);
    expect(lines[0]).toContain(
      'не выходит относительным путём за свой каталог',
    );
  });
});

describe('UiCodeScanner: запреты текста — канал, описание, фронт', () => {
  const TEXT = [
    'const a = 1;',
    'class A {',
    '  private x!: number;',
    '}',
    'const store = new AsyncLocalStorage();',
  ].join('\n');

  for (const path of [CHANNEL, UI, FRONT, FRONT_APP]) {
    it(`${path}: поле x!:, AsyncLocalStorage — по строке`, () => {
      const lines = scan(file(path, TEXT));

      expect(lines).toHaveLength(2);
      expect(at(lines, path, 3)).toHaveLength(1);
      expect(at(lines, path, 5)[0]).toContain('AsyncLocalStorage');
      expect(at(lines, path, 5)[0]).toContain('D-76');
    });
  }
});

describe('UiCodeScanner: охват', () => {
  it('файл вне зон не проверяется', () => {
    const text = [
      '  private x!: number;',
      'const store = new AsyncLocalStorage();',
    ].join('\n');

    expect(
      scan(
        file('runners/bot/src/infra/x.ts', text),
        file('backend/wish/src/a.ts', text),
        file('scripts/a.ts', text),
      ),
    ).toEqual([]);
  });
});
