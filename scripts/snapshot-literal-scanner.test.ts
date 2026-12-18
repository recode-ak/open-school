import { describe, expect, it } from 'bun:test';
import { SnapshotLiteralScanner } from './snapshot-literal-scanner';

// Литерал снимка в тесте (D-OS-22): строка с кириллицей от 12 знаков в
// `expect(…)` теста бота, канала модуля, общего пакета фронта или кода вклада и
// уведомления в логике модуля, дословно найденная в `.snap` своего пакета или
// снимков бота, — нарушение. Литерал, который тот же файл подаёт на вход (эхо
// данных), — не нарушение. Известные — храповик «файл → число»: рост и новый
// файл — нарушение, сокращение — тоже (список правится). Файлы в памяти; тест
// фиксирует `path:line`, ID и числа, формулировку «почему» — нет.

const file = (path: string, text: string) => ({ path, text });

const BOT_SNAP = 'runners/bot/src/ui/__snapshots__/a.test.ts.snap';
const TEXT = 'Анкета не закончена';
const snap = (body: string, path = BOT_SNAP) =>
  file(path, `exports[\`экран 1\`] = \`\n"${body}"\n\`;\n`);

const E2E = 'runners/bot/tests/e2e/x.e2e.test.ts';
const VIEW = 'frontend/tasks/chat/src/view/x.view.test.ts';

const scan = (
  tests: { path: string; text: string }[],
  snaps: { path: string; text: string }[] = [snap(`⏳ ${TEXT}.`)],
  known: Readonly<Record<string, number>> = {},
) => new SnapshotLiteralScanner(known).check(tests, snaps);

describe('SnapshotLiteralScanner: нарушения', () => {
  it('литерал снимка в цепочке `expect` — нарушение у его строки', () => {
    const lines = scan([
      file(E2E, `const a = 1;\nexpect(person.last()).toContain('${TEXT}');`),
    ]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith(`${E2E}:2: `);
    expect(lines[0]).toContain('D-OS-22');
  });

  it('`expect` в несколько строк — литерал на следующей строке тоже', () => {
    const lines = scan([
      file(VIEW, `expect(\n  view.text,\n).toContain(\n  "${TEXT}",\n);`),
    ]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith(`${VIEW}:4: `);
  });

  it('текст снимка с переводом строки — литерал с `\\n` совпадает', () => {
    const lines = scan(
      [file(VIEW, `expect(t).toContain('Первая строка\\nВторая строка');`)],
      [snap('Первая строка\nВторая строка')],
    );

    expect(lines).toHaveLength(1);
  });

  it.each([
    ['код вклада', 'frontend/tasks/logic/src/a/a-task.pcode.test.ts'],
    ['код уведомления', 'frontend/tasks/logic/src/a/a.ncode.test.ts'],
  ])('%s в логике модуля — в зоне, источник — снимки бота', (_, path) => {
    const lines = scan([file(path, `expect(t).toContain('${TEXT}');`)]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith(`${path}:1: `);
  });

  it('снимок своего пакета — тоже источник', () => {
    const own = 'frontend/tasks/chat/src/__snapshots__/x.test.ts.snap';

    expect(
      scan([file(VIEW, `expect(t).toBe('${TEXT}');`)], [snap(TEXT, own)]),
    ).toHaveLength(1);
  });
});

describe('SnapshotLiteralScanner: имя теста — не эхо', () => {
  it.each([
    ['test', `test('${TEXT}', () => {\n  expect(t).toContain('${TEXT}');\n});`],
    [
      'it в несколько строк',
      `it(\n  '${TEXT}',\n  () => expect(t).toContain('${TEXT}'),\n);`,
    ],
    [
      'describe',
      `describe("${TEXT}", () => {\n  expect(t).toContain('${TEXT}');\n});`,
    ],
    [
      'test.each',
      `test.each([[1]])('${TEXT} %s', () => {\n  expect(t).toContain('${TEXT}');\n});`,
    ],
  ])('литерал только в имени (%s) — нарушение', (_, text) => {
    expect(scan([file(E2E, text)])).toHaveLength(1);
  });
});

describe('SnapshotLiteralScanner: не нарушения', () => {
  it.each([
    ['короче 12 знаков', `expect(t).toContain('Анкета');`],
    ['без кириллицы', `expect(t).toContain('questionnaire-continue');`],
    ['нет в снимке', `expect(t).toContain('Совсем другой текст экрана');`],
    ['вне `expect`', `const label = '${TEXT}';`],
    ['строка-комментарий', `// expect(t).toContain('${TEXT}');`],
  ])('%s — не нарушение', (_, text) => {
    expect(scan([file(E2E, text)])).toEqual([]);
  });

  it('эхо входа: тот же литерал файл подаёт вне `expect` — не нарушение', () => {
    expect(
      scan([
        file(
          E2E,
          `world.say('${TEXT}');\nexpect(person.last()).toContain('${TEXT}');`,
        ),
      ]),
    ).toEqual([]);
  });

  it.each([
    ['тест домена', 'platform/domain/src/a/a.ar.test.ts'],
    ['логика экрана', 'frontend/tasks/logic/src/a/a.scode.test.ts'],
    ['прочий тест логики', 'frontend/tasks/logic/src/a/a-marks.test.ts'],
    ['не тест', 'runners/bot/src/ui/a.ts'],
  ])('%s — вне зоны', (_, path) => {
    expect(scan([file(path, `expect(t).toContain('${TEXT}');`)])).toEqual([]);
  });

  it('снимок чужого пакета — не источник', () => {
    const other = 'frontend/courses/chat/src/__snapshots__/x.test.ts.snap';

    expect(
      scan([file(VIEW, `expect(t).toBe('${TEXT}');`)], [snap(TEXT, other)]),
    ).toEqual([]);
  });
});

describe('SnapshotLiteralScanner: храповик', () => {
  const two = file(
    E2E,
    `expect(a).toContain('${TEXT}');\nexpect(b).toContain('⏳ ${TEXT}');`,
  );

  it('известное число в файле — не нарушение', () => {
    expect(scan([two], undefined, { [E2E]: 2 })).toEqual([]);
  });

  it('больше известного — нарушение по каждому литералу файла', () => {
    const lines = scan([two], undefined, { [E2E]: 1 });

    expect(lines).toHaveLength(2);
    expect(lines.every((line) => line.includes('D-OS-22'))).toBe(true);
  });

  it('меньше известного — нарушение: сократить список', () => {
    const lines = scan([two], undefined, { [E2E]: 3 });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(E2E);
    expect(lines[0]).toMatch(/ 2\D.* 3\D/);
  });

  it('файл из списка без литералов — нарушение: убрать из списка', () => {
    const lines = scan([], undefined, { [E2E]: 1 });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(E2E);
  });
});
