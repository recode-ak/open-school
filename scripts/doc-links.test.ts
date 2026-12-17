import { describe, expect, it } from 'bun:test';
import { DocLinkChecker } from './doc-links';

// Проверка ссылок на файлах в памяти: относительные ссылки Markdown, пути репо
// в обратных кавычках, пути в комментариях кода, раздел после пути;
// существование — множество путей.

const file = (path: string, text: string) => ({ path, text });

const EXISTING = new Set([
  'docs/a.md',
  'docs/guides/b.md',
  'docs/field.md',
  'docs/guides',
  'work/t/spec.md',
  'scripts/tool.ts',
  'AGENTS.md',
]);

const check = (...files: { path: string; text: string }[]) =>
  new DocLinkChecker((path) => EXISTING.has(path)).check(files);

describe('DocLinkChecker: ссылки Markdown', () => {
  it('целая ссылка и ссылка с якорем и запросом — без нарушений', () => {
    const text = '[a](./guides/b.md) [b](a.md#top) [c](a.md?x=1#y)';

    expect(check(file('docs/index.md', text))).toEqual([]);
  });

  it('битая ссылка — нарушение с файлом, строкой и разрешённым путём', () => {
    const lines = check(file('docs/index.md', 'текст\n[a](missing.md#top)'));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith('docs/index.md:2: docs/missing.md — ');
  });

  it('ссылка вверх по каталогам разрешается от каталога файла', () => {
    expect(check(file('docs/guides/c.md', '[a](../a.md)'))).toEqual([]);
    expect(check(file('docs/guides/c.md', '[a](../../a.md)'))).toHaveLength(1);
  });

  it('внешние и чистые якоря пропускаются', () => {
    const text =
      '[a](https://x.kz/p) [b](http://x.kz) [c](mailto:a@b.kz) [d](#anchor) [e](slices/…)';

    expect(check(file('docs/index.md', text))).toEqual([]);
  });

  it('определение [id]: цель проверяется', () => {
    const lines = check(file('docs/index.md', '[ok]: a.md\n[bad]: nope.md'));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith('docs/index.md:2: docs/nope.md');
  });

  it('сноска [^1]: текст — не определение ссылки', () => {
    expect(check(file('docs/index.md', '[^1]: Пояснение к тексту'))).toEqual(
      [],
    );
  });

  it('%-коды в цели ссылки декодируются перед проверкой', () => {
    const known = new DocLinkChecker((p) => p === 'docs/my file.md');

    expect(known.check([file('docs/index.md', '[a](my%20file.md)')])).toEqual(
      [],
    );
  });

  it('ограда задаёт символ и длину: короткая и чужая ограда не закрывают блок', () => {
    const text = [
      '````md',
      '```',
      '[a](missing.md)',
      '~~~~',
      '````',
      '[b](gone.md)',
    ].join('\n');
    const lines = check(file('docs/index.md', text));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith('docs/index.md:6: ');
  });

  it('ограда с отступом пункта списка открывает блок кода', () => {
    const text =
      '1.  Шаблон:\n        ```md\n        [a](missing.md)\n        ```\n[b](gone.md)';
    const lines = check(file('docs/index.md', text));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith('docs/index.md:5: ');
  });
});

describe('DocLinkChecker: пути в обратных кавычках', () => {
  it('существующий путь, каталог с / и ./ — без нарушений', () => {
    const text = '`docs/a.md` `docs/guides/` `./scripts/tool.ts` `AGENTS.md`';

    expect(check(file('docs/index.md', text))).toEqual([]);
  });

  it('несуществующий путь — нарушение, путь от корня репо', () => {
    const lines = check(file('docs/index.md', '\n`docs/missing.md`'));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith('docs/index.md:2: docs/missing.md — ');
  });

  it('NN — только отдельная заглушка, не часть слова', () => {
    const text = '`docs/D-NN.md` `docs/NN.md` `docs/PLANNING.md`';
    const lines = check(file('docs/index.md', text));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('docs/PLANNING.md');
  });

  it('суффикс :строка:колонка отрезается целиком', () => {
    expect(check(file('docs/index.md', '`scripts/tool.ts:12:5`'))).toEqual([]);
  });

  it('суффиксы :строка, :строка-строка и #якорь отрезаются', () => {
    const text =
      '`scripts/tool.ts:12` `scripts/tool.ts:3-9` `docs/a.md#top` `scripts/tool.ts:5,7-9`';

    expect(check(file('docs/index.md', text))).toEqual([]);
  });

  it('команды, шаблоны, заглушки и не-пути пропускаются', () => {
    const text = [
      '`bun run docs/missing.md`',
      '`docs/*.md`',
      '`docs/<имя>.md`',
      '`docs/{a,b}.md`',
      '`docs/NN-x.md`',
      '`docs/XXX.md`',
      '`docs/…`',
      '`foo/bar.md`',
      '`README.md`',
    ].join('\n');
    const lines = check(file('docs/index.md', text));

    // README.md — корневой файл, его нет в множестве
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('README.md');
  });

  it('все корни репо из регулярки распознаются, чужой каталог — нет', () => {
    const roots = [
      'docs',
      'roadmap',
      'scripts',
      'platform',
      'runners',
      'frontend',
      'backend',
      '.dmg',
    ];
    const text = roots.map((r) => `\`${r}/z.md\``).join(' ');

    expect(check(file('docs/index.md', text))).toHaveLength(roots.length);
    expect(check(file('docs/index.md', '`other/z.md`'))).toEqual([]);
  });

  it('удалённый каталог старого процесса: голое имя — можно, путь внутрь — битый', () => {
    const removed = ['conductor', 'process', '.agents-core', '.claude', '.pi'];
    const deep = removed.map((r) => `\`${r}/x/z.md\``).join(' ');
    const bare = removed.map((r) => `\`${r}/\``).join(' ');

    expect(check(file('docs/index.md', deep))).toHaveLength(removed.length);
    expect(check(file('docs/index.md', bare))).toEqual([]);
  });

  it('перенесённый корень roadmap: голое имя — можно, путь внутрь — битый', () => {
    const exists = (p: string) => p === 'docs/roadmap/index.md';
    const text = '`roadmap/` `roadmap/index.md` `docs/roadmap/index.md`';
    const lines = new DocLinkChecker(exists).check([
      file('docs/index.md', text),
    ]);

    expect(lines).toEqual([
      'docs/index.md:1: roadmap/index.md — путь не найден',
    ]);
  });

  it('белый список пропускает записи и всё внутри них', () => {
    const text = '`data/db.json` `data/`';

    expect(check(file('docs/index.md', text))).toEqual([]);
  });
});

describe('DocLinkChecker: планы docs/roadmap/ — живые', () => {
  it('путь в кавычках в заготовке и реестре долга проверяется', () => {
    const lines = check(
      file('docs/roadmap/debt/code.md', '`platform/core/x.ts`'),
    );

    expect(lines).toEqual([
      'docs/roadmap/debt/code.md:1: platform/core/x.ts — путь не найден',
    ]);
  });

  it('будущий путь — с меткой «(будет)» сразу после кавычек', () => {
    const text =
      '`platform/new/x.ts` (будет), `docs/tech/`(будет)\n`platform/old.ts`\n`platform/far.ts` и потом (будет)';

    expect(check(file('docs/roadmap/plan.md', text))).toEqual([
      'docs/roadmap/plan.md:2: platform/old.ts — путь не найден',
      'docs/roadmap/plan.md:3: platform/far.ts — путь не найден',
    ]);
  });

  it('путь другого репо — формой node_modules/<пакет>/…, не проверяется', () => {
    const text = '`node_modules/dmg-core/docs/roadmap/debt.md`';

    expect(check(file('docs/roadmap/debt/README.md', text))).toEqual([]);
  });

  it('регулярка-признак (экранированная точка) — не путь', () => {
    expect(
      check(file('docs/roadmap/debt/code.md', '`scripts/x\\.graph\\.ts`')),
    ).toEqual([]);
  });
});

describe('DocLinkChecker: история — только относительные ссылки', () => {
  it('путь в кавычках в work/ не проверяется, ссылка — проверяется', () => {
    const text = '`docs/missing.md`\n[a](missing.md)\n[ok](spec.md)';
    const lines = check(file('work/t/plan.md', text));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith('work/t/plan.md:2: ');
  });

  it.each(['docs/decisions.md', 'docs/research/r.md'])(
    '%s: пути в кавычках — на момент записи, не проверяются',
    (path) => {
      const lines = check(file(path, '`platform/core/x.ts`\n[a](missing.md)'));

      expect(lines).toHaveLength(1);
      expect(lines[0]).toStartWith(`${path}:2: `);
    },
  );
});

describe('DocLinkChecker.isChecked', () => {
  it.each(['llms.txt', 'docs/llms.txt', 'work/t/plan.md'])(
    '%s — проверяется',
    (path) => {
      expect(DocLinkChecker.isChecked(path)).toBe(true);
    },
  );

  it.each([
    'node_modules/dmg-core/docs/a.md',
    'data/notes.md',
    'authoring/w3school/README.md',
    'docs/state/index.md',
    'CHANGELOG.md',
    'scripts/tool.ts',
  ])('%s — не проверяется', (path) => {
    expect(DocLinkChecker.isChecked(path)).toBe(false);
  });
});

// Комментарии кода и раздел после пути: тексты листов — словарь.
const TEXTS = new Map([
  [
    'docs/a.md',
    '# Лист\n\n## Есть\n\n## Дополнительно к [«Выбор работы»](./x.md#выбор)\n\n## 2. Состояние\n\n## Создание школы — вход\n',
  ],
  [
    'docs/field.md',
    '# Лист\n\n**Назначение:** зачем лист.\n\n**Текущее состояние:** где смотреть.\n\n## Раздел\n\n**Поздно:** поле ниже первого `##`.\n',
  ],
]);

const checkWithTexts = (...files: { path: string; text: string }[]) =>
  new DocLinkChecker(
    (path) => EXISTING.has(path),
    (path) => TEXTS.get(path) ?? null,
  ).check(files);

describe('DocLinkChecker: пути в комментариях кода', () => {
  it('путь репо в комментарии // и в блоке /** */ — проверяется', () => {
    const text = [
      '// Логика — в scripts/gone.ts (вне прод-пути)',
      '/**',
      ' * @see docs/missing.md',
      ' */',
      'const x = 1; // правило — `conductor/guides/x.md`',
    ].join('\n');
    const lines = check(file('runners/bot/src/main.ts', text));

    expect(lines).toEqual([
      'runners/bot/src/main.ts:1: scripts/gone.ts — путь не найден',
      'runners/bot/src/main.ts:3: docs/missing.md — путь не найден',
      'runners/bot/src/main.ts:5: conductor/guides/x.md — путь не найден',
    ]);
  });

  it('существующий путь и хвост пунктуации, §, :строка — без нарушений', () => {
    const text =
      '// см. docs/a.md §8, `scripts/tool.ts:12` и docs/guides/b.md.\n// (docs/a.md)';

    expect(check(file('scripts/x.js', text))).toEqual([]);
  });

  it('путь в коде вне комментария — не проверяется', () => {
    const text =
      "const p = 'docs/missing.md';\nconst url = 'http://x.kz/docs/y';";

    expect(check(file('scripts/x.test.ts', text))).toEqual([]);
  });

  it('путь внутри чужого пути — не путь репо', () => {
    const text = [
      '// `node_modules/dmg-core/docs/reference/oplog.md` §3',
      '// заменяет `~/.claude/projects`',
      '// тест пакета (dmg-core/scripts/lint-rules)',
    ].join('\n');

    expect(check(file('scripts/x.ts', text))).toEqual([]);
  });

  it('относительный путь @see разрешается от каталога файла', () => {
    const text = '/** @see ../tool.ts */\n/** @see ./gone.test.ts */';
    const lines = check(file('scripts/sub/x.ts', text));

    expect(lines).toEqual([
      'scripts/sub/x.ts:2: scripts/sub/gone.test.ts — путь не найден',
    ]);
  });

  it('// внутри строкового литерала — не комментарий', () => {
    const text =
      "const s = 'a // docs/missing.md';\nconst t = `x // docs/missing.md`;";

    expect(check(file('scripts/x.test.ts', text))).toEqual([]);
  });

  it('относительный путь без @see, присваивание и список в скобках — не пути', () => {
    const text = [
      '// `./x/index` — это каталог `x`',
      '// `DB_DIR=./data bun run data:audit`',
      '// [--dirs backend,docs/guides]',
    ].join('\n');

    expect(check(file('scripts/x.ts', text))).toEqual([]);
  });

  it('? и ! после пути — пунктуация, а не часть пути', () => {
    const text = '// см. docs/a.md? или docs/guides/b.md!';

    expect(check(file('scripts/x.ts', text))).toEqual([]);
  });

  it('шаблоны и заглушки в комментарии пропускаются', () => {
    const text = '// docs/<имя>.md, docs/*.md, docs/NN-x.md';

    expect(check(file('scripts/x.ts', text))).toEqual([]);
  });
});

describe('DocLinkChecker: раздел после пути', () => {
  it('путь в кавычках и раздел, который есть в листе, — без нарушений', () => {
    const text =
      '(`docs/a.md`, «Есть») и `docs/a.md`, «Дополнительно к «Выбор работы»»';

    expect(checkWithTexts(file('docs/index.md', text))).toEqual([]);
  });

  it('номер заголовка и продолжение после разделителя не мешают', () => {
    const text = '[лист](./a.md), «Состояние»; `docs/a.md`, «Создание школы»';

    expect(checkWithTexts(file('docs/index.md', text))).toEqual([]);
  });

  it('раздел — начало слова заголовка, а не целое, — нарушение', () => {
    const lines = checkWithTexts(file('docs/index.md', '`docs/a.md`, «Ест»'));

    expect(lines).toEqual(['docs/index.md:1: docs/a.md «Ест» — раздела нет']);
  });

  it('раздела нет в листе — нарушение с путём и разделом', () => {
    const lines = checkWithTexts(
      file('docs/index.md', '\n(`docs/a.md`, «Нет»)'),
    );

    expect(lines).toEqual(['docs/index.md:2: docs/a.md «Нет» — раздела нет']);
  });

  it('ссылка Markdown и раздел после неё — проверяется', () => {
    const lines = checkWithTexts(
      file('docs/guides/c.md', '[лист](../a.md), «Нет»'),
    );

    expect(lines).toEqual([
      'docs/guides/c.md:1: docs/a.md «Нет» — раздела нет',
    ]);
  });

  it('раздел после пути в комментарии кода — проверяется', () => {
    const lines = checkWithTexts(
      file('scripts/x.ts', ' * (`docs/a.md`, «Нет»).'),
    );

    expect(lines).toEqual(['scripts/x.ts:1: docs/a.md «Нет» — раздела нет']);
  });

  it('поле шапки листа (`**Поле:**` до первого `##`) — раздел', () => {
    const text =
      '`docs/field.md`, «Текущее состояние»; `docs/field.md`, «Назначение»';

    expect(checkWithTexts(file('docs/index.md', text))).toEqual([]);
  });

  it('поле ниже первого `##` — не раздел', () => {
    const lines = checkWithTexts(
      file('docs/index.md', '`docs/field.md`, «Поздно»'),
    );

    expect(lines).toEqual([
      'docs/index.md:1: docs/field.md «Поздно» — раздела нет',
    ]);
  });

  it('история: раздел не проверяется; лист без текста — пропуск', () => {
    expect(
      checkWithTexts(file('work/t/plan.md', '`docs/a.md`, «Нет»')),
    ).toEqual([]);
    expect(
      checkWithTexts(file('docs/index.md', '`docs/guides/b.md`, «Нет»')),
    ).toEqual([]);
  });
});

describe('DocLinkChecker.isCode', () => {
  it.each([
    'scripts/tool.ts',
    'docs/roadmap/test-modes/a.case.js',
    'frontend/x/y.tsx',
  ])('%s — комментарии проверяются', (path) => {
    expect(DocLinkChecker.isCode(path)).toBe(true);
  });

  it.each([
    'node_modules/dmg-core/src/a.ts',
    'data/x.js',
    'authoring/w3school/a.ts',
    'docs/a.md',
    'work/maps/ab/case-x.js',
    'docs/research/r/transcript-cost.ts',
  ])('%s — не проверяется', (path) => {
    expect(DocLinkChecker.isCode(path)).toBe(false);
  });
});
