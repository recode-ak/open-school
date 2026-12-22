import { describe, expect, it } from 'bun:test';
import { ImportTargets } from './import-targets';

// Разбор импортов для `UiCodeScanner` (D-OS-7): формы импорта и резолвинг
// спецификатора проверены здесь, у сканера — только зона, признак и причина.

/** Пакеты раннеров по каталогу (имя из `runners/<r>/package.json`); `wa-bot` — вымышленный. */
const RUNNER_PACKAGES = {
  'runners/bot/': '@o-scl/bot',
  'runners/wa-bot/': '@o-scl/wa-bot',
};

const targets = new ImportTargets(RUNNER_PACKAGES);

describe('ImportTargets.importsOf: формы импорта', () => {
  it.each([
    ['статический', "import { a } from './x';", './x'],
    ['тип', "import type { A } from './x';", './x'],
    ['побочный', "import './x';", './x'],
    ['динамический', "const m = await import('./x');", './x'],
    ['export * from', "export * from './x';", './x'],
    ['export { } from', "export { A } from './x';", './x'],
    ['пакетный путь', "import { a } from 'dmg-ui/tg-bot';", 'dmg-ui/tg-bot'],
    ['двойные кавычки', 'import { a } from "./x";', './x'],
  ])('%s — спецификатор найден на своей строке', (_name, text, spec) => {
    expect(targets.importsOf(`const a = 1;\n${text}`)).toEqual([
      { spec, line: 2 },
    ]);
  });

  it('многострочный import — номер строки у спецификатора, не у слова import', () => {
    const text = "import {\n  A,\n  B,\n} from './x';\nexport * from './y';";

    expect(targets.importsOf(text)).toEqual([
      { spec: './x', line: 4 },
      { spec: './y', line: 5 },
    ]);
  });

  it('путь в строке и комментарии без импорта — не импорт', () => {
    const text = [
      "const note = 'старый ./legacy-ui/x снят';",
      '// see ./bridge/x',
    ].join('\n');

    expect(targets.importsOf(text)).toEqual([]);
  });
});

describe('ImportTargets: путь в репозитории по спецификатору', () => {
  const FILE = 'runners/bot/src/ui/school/a.view.ts';

  it('относительный — от каталога файла, нормализованный', () => {
    expect(targets.target(FILE, './b.view')).toBe(
      'runners/bot/src/ui/school/b.view',
    );
    expect(targets.target(FILE, '../../infra/x')).toBe(
      'runners/bot/src/infra/x',
    );
  });

  it('пакет раннера — каталог раннера, подпуть приложен к нему', () => {
    expect(targets.target(FILE, '@o-scl/bot')).toBe('runners/bot/');
    expect(targets.target(FILE, '@o-scl/bot/src/infra/z')).toBe(
      'runners/bot/src/infra/z',
    );
    expect(targets.byName('@o-scl/wa-bot/src/a')).toBe('runners/wa-bot/src/a');
  });

  it('npm-пакет и пакет с общим началом имени — не раннер, цели нет', () => {
    expect(targets.target(FILE, 'dmg-ui/tg-bot')).toBeNull();
    expect(targets.target(FILE, 'some-bridge')).toBeNull();
    expect(targets.target(FILE, '@o-scl/bot-extra')).toBeNull();
    expect(targets.byName('./x')).toBeNull();
  });
});
