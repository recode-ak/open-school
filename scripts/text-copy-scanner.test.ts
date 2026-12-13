import { describe, expect, it } from 'bun:test';
import { TextCopyScanner } from './text-copy-scanner';

// Копия текста между фронт-модулями канала (D-OS-20): одинаковый литерал с
// кириллицей от 12 знаков в `frontend/<m>/chat/src` и `frontend/app/src` двух
// мест — нарушение; известная копия (запись долга) — нет, пока она стоит ровно
// в своих модулях. Файлы в памяти; тест фиксирует `path:line`, ID и модули,
// формулировку «почему» — нет.

const file = (path: string, text: string) => ({ path, text });

const COURSES = 'frontend/courses/chat/src/shared/a.view.ts';
const LEARNING = 'frontend/learning/chat/src/shared/b.view.ts';
const LEARNING_2 = 'frontend/learning/chat/src/shared/c.view.ts';
const MENTORING = 'frontend/mentoring/chat/src/shared/d.view.ts';
const FE_APP = 'frontend/app/src/words.ts';

const TEXT = '⚠️ Урок не найден или недоступен';

const scan = (
  files: { path: string; text: string }[],
  known: readonly { text: string; modules: readonly string[] }[] = [],
) => new TextCopyScanner(known).check(files);

const KNOWN = [{ text: TEXT, modules: ['courses', 'learning'] }];

describe('TextCopyScanner: копии', () => {
  it('тот же текст в двух модулях — одно нарушение D-OS-20 у первого места, с обоими модулями', () => {
    const lines = scan([
      file(COURSES, `const a = 1;\ntext.line('${TEXT}');`),
      file(LEARNING, `text.line("${TEXT}");`),
    ]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith(`${COURSES}:2: `);
    expect(lines[0]).toContain('D-OS-20');
    expect(lines[0]).toContain('courses');
    expect(lines[0]).toContain('learning');
  });

  it('шаблон без подстановок — тоже текст', () => {
    const lines = scan([
      file(COURSES, `x(\`${TEXT}\`);`),
      file(LEARNING, `y('${TEXT}');`),
    ]);

    expect(lines).toHaveLength(1);
  });

  // Случай Т2 (D-OS-20, «Признак»): фраза после подстановки — `…${left}. Фраза.`;
  // знаки и пробелы у разреза — не текст, край фразы без разреза — как есть.
  it.each([
    [
      'после подстановки',
      `x(\`📝 Анкета «\${title}» ждёт\${left}. ${TEXT}\`);`,
    ],
    ['перед подстановкой', `x(\`${TEXT} «\${n}»\`);`],
    ['между подстановками', `x(\`\${a} — ${TEXT} (\${b})\`);`],
  ])(
    'статический кусок шаблона %s — текст: копия литерала другого модуля у места шаблона',
    (_, template) => {
      const lines = scan([
        file(COURSES, template),
        file(LEARNING, `y('${TEXT}');`),
      ]);

      expect(lines).toHaveLength(1);
      expect(lines[0]).toStartWith(`${COURSES}:1: `);
      expect(lines[0]).toContain('learning');
    },
  );

  it.each([
    ['голова', `x(\`${TEXT} \${n > 0 ? \`(\${n})\` : ''}\`);`],
    ['хвост', `x(\`\${n > 0 ? \`(\${n})\` : ''} ${TEXT}\`);`],
    ['вложенный шаблон', `x(\`\${n > 0 ? \`\${n} — ${TEXT}\` : ''}\`);`],
  ])('шаблон внутри подстановки: %s — тоже кусок', (_, template) => {
    const lines = scan([
      file(COURSES, template),
      file(LEARNING, `y('${TEXT}');`),
    ]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith(`${COURSES}:1: `);
  });

  it('кусок шаблона короче 12 знаков — не текст человека', () => {
    expect(
      scan([
        file(COURSES, `x(\`\${n} Старт: \${d}\`);`),
        file(LEARNING, `y(\`\${m} Старт: \${e}\`);`),
      ]),
    ).toEqual([]);
  });

  it('копия общего пакета фронта (`frontend/app`) в модуле — нарушение', () => {
    const lines = scan([
      file(FE_APP, `const a = '${TEXT}';`),
      file(LEARNING, `b('${TEXT}');`),
    ]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('app');
    expect(lines[0]).toContain('learning');
  });

  it('края пробелов не различают копию', () => {
    const lines = scan([
      file(COURSES, `a('${TEXT} ');`),
      file(LEARNING, `b('${TEXT}');`),
    ]);

    expect(lines).toHaveLength(1);
  });
});

describe('TextCopyScanner: не копии', () => {
  it('тот же текст внутри одного модуля — не нарушение', () => {
    expect(
      scan([
        file(LEARNING, `a('${TEXT}');`),
        file(LEARNING_2, `b('${TEXT}');`),
      ]),
    ).toEqual([]);
  });

  it('короче 12 знаков или без кириллицы — не текст человека', () => {
    expect(
      scan([
        file(COURSES, "a('📅 Старт:'); b('completed_passed_x');"),
        file(LEARNING, "a('📅 Старт:'); b('completed_passed_x');"),
      ]),
    ).toEqual([]);
  });

  it.each([
    ['строка-комментарий //', file(COURSES, `// '${TEXT}'`)],
    ['строка-комментарий *', file(COURSES, ` * '${TEXT}'`)],
    ['импорт', file(COURSES, `import { x } from '${TEXT}';`)],
    [
      'тест',
      file('frontend/courses/chat/src/shared/a.view.test.ts', `a('${TEXT}');`),
    ],
    [
      'тест-кит',
      file('frontend/courses/chat/src/courses.test-kit.ts', `a('${TEXT}');`),
    ],
    [
      'код логики',
      file('frontend/courses/logic/src/shared/a.scode.ts', `a('${TEXT}');`),
    ],
    ['оболочка раннера', file('runners/bot/src/ui/x.ts', `a('${TEXT}');`)],
  ])(
    '%s — не смотрится: с настоящим текстом второго модуля копии нет',
    (_, skipped) => {
      expect(scan([skipped, file(LEARNING, `b('${TEXT}');`)])).toEqual([]);
    },
  );
});

describe('TextCopyScanner: известные копии', () => {
  it('известная копия в своих модулях — не нарушение', () => {
    expect(
      scan(
        [file(COURSES, `a('${TEXT}');`), file(LEARNING, `b('${TEXT}');`)],
        KNOWN,
      ),
    ).toEqual([]);
  });

  it('известная копия ушла в третий модуль — нарушение с новым модулем', () => {
    const lines = scan(
      [
        file(COURSES, `a('${TEXT}');`),
        file(LEARNING, `b('${TEXT}');`),
        file(MENTORING, `c('${TEXT}');`),
      ],
      KNOWN,
    );

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('D-OS-20');
    expect(lines[0]).toContain('mentoring');
  });

  it('известная копия больше не копия — нарушение: убрать из списка', () => {
    const lines = scan([file(COURSES, `a('${TEXT}');`)], KNOWN);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('D-OS-20');
    expect(lines[0]).toContain(TEXT);
  });
});
