import { describe, expect, test } from 'bun:test';
import { TextBuilder, type TextFragment } from 'dmg-ui/chat-ui';
import { StepBody } from './step-body';

// Тело шага в беседе: малый разбор разметки, обрезка по знакам до 3100
// с пометкой после тела, блок кода после обрезки закрыт, пометка — вне
// блока. Крошки (≤ 34 × 3) + 3100 + пометка укладываются в 4096 (CH-01).

/** Тело шага на входе вида: форма — `data.step.body` экрана `programStep`. */
type ProgramStepBodyData =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'code'; readonly code: string; readonly language?: string }
  | { readonly kind: 'file'; readonly fileName: string };

const LIMIT = 3100;
const NOTE = '⚠️ Контент сокращён: полный текст доступен на платформе';

const fragmentsOf = (body: ProgramStepBodyData): readonly TextFragment[] =>
  StepBody.of(body).write(new TextBuilder()).build();

const textOf = (fragments: readonly TextFragment[]): string =>
  fragments.map((fragment) => fragment.text).join('');

const text = (value: string): ProgramStepBodyData => ({
  kind: 'text',
  text: value,
});

const styled = (fragments: readonly TextFragment[], style: string) =>
  fragments.filter((fragment) =>
    (fragment.styles as readonly string[]).includes(style),
  );

describe('тело шага — виды', () => {
  test('простой текст — как есть, без стилей', () => {
    const fragments = fragmentsOf(
      text('Слои приложения разделяют ответственность.'),
    );

    expect(textOf(fragments)).toBe(
      'Слои приложения разделяют ответственность.',
    );
    expect(fragments.every((fragment) => fragment.styles.length === 0)).toBe(
      true,
    );
  });

  test('шаг с кодом — один блок кода с кодом целиком', () => {
    const fragments = fragmentsOf({
      kind: 'code',
      code: 'let a = 1;\nconst b = 2;',
      language: 'ts',
    });

    expect(fragments).toEqual([
      { text: 'let a = 1;\nconst b = 2;', styles: ['codeBlock'] },
    ]);
  });

  test('шаг-файл — «📎 имя файла», без блока кода', () => {
    const fragments = fragmentsOf({
      kind: 'file',
      fileName: 'макет-урока.pdf',
    });

    expect(textOf(fragments).startsWith('📎')).toBe(true);
    expect(textOf(fragments)).toContain('макет-урока.pdf');
    expect(styled(fragments, 'codeBlock')).toEqual([]);
  });

  test('пустое тело — пустой текст, без пометки', () => {
    expect(textOf(fragmentsOf(text('')))).toBe('');
  });

  test('пустой код — тело пусто: абзаца под ним и пометки нет', () => {
    const body = StepBody.of({ kind: 'code', code: '  \n ' });

    expect(body.empty).toBe(true);
    expect(textOf(body.write(new TextBuilder()).build())).toBe('');
  });
});

describe('тело шага — разметка', () => {
  test('блок кода в тройных кавычках — codeBlock без ограждений, текст вокруг остаётся', () => {
    const fragments = fragmentsOf(
      text('До блока\n```ts\nlet a = 1;\n```\nПосле блока'),
    );

    const [block] = styled(fragments, 'codeBlock');
    expect(styled(fragments, 'codeBlock')).toHaveLength(1);
    expect(block?.text).toContain('let a = 1;');
    expect(textOf(fragments)).not.toContain('```');
    expect(textOf(fragments)).toContain('До блока');
    expect(textOf(fragments)).toContain('После блока');
  });

  test('строчный код в одинарных кавычках — фрагмент code', () => {
    const fragments = fragmentsOf(text('Объяви `let` и `const`.'));

    expect(styled(fragments, 'code').map((fragment) => fragment.text)).toEqual([
      'let',
      'const',
    ]);
    expect(textOf(fragments)).toBe('Объяви let и const.');
  });

  test('**жирный** — фрагмент bold; __init__ остаётся как есть — в коде это имя', () => {
    const fragments = fragmentsOf(
      text('Это **первое** и __init__ из `__proto__`'),
    );

    expect(styled(fragments, 'bold').map((fragment) => fragment.text)).toEqual([
      'первое',
    ]);
    expect(textOf(fragments)).toBe('Это первое и __init__ из __proto__');
    expect(styled(fragments, 'code')).toHaveLength(1);
  });

  test('заголовки # — жирной строкой без решёток', () => {
    const fragments = fragmentsOf(text('# Контракт\n\n## Подраздел\n\nТекст'));

    expect(styled(fragments, 'bold').map((fragment) => fragment.text)).toEqual([
      'Контракт',
      'Подраздел',
    ]);
    expect(textOf(fragments)).not.toContain('#');
    expect(textOf(fragments)).toContain('Текст');
  });

  test('прочая разметка остаётся как есть', () => {
    const fragments = fragmentsOf(text('- пункт\n> цитата'));

    expect(textOf(fragments)).toBe('- пункт\n> цитата');
  });
});

describe('тело шага — обрезка по 3100 знаков', () => {
  test('ровно 3100 знаков — без пометки', () => {
    const fragments = fragmentsOf(text('а'.repeat(LIMIT)));

    expect(textOf(fragments)).toBe('а'.repeat(LIMIT));
  });

  test('3101 знак — обрезка до 3100 и пометка после тела, не курсивом', () => {
    const fragments = fragmentsOf(text('а'.repeat(LIMIT + 1)));
    const joined = textOf(fragments);

    expect(joined.startsWith('а'.repeat(LIMIT))).toBe(true);
    expect(joined).not.toContain('а'.repeat(LIMIT + 1));
    expect(joined.endsWith(NOTE)).toBe(true);
    expect(joined.slice(LIMIT).trim()).toBe(NOTE);
    expect(styled(fragments, 'italic')).toEqual([]);
  });

  test('код в 10000 знаков — блок не длиннее 3100, закрыт, пометка идёт после блока и вне его', () => {
    const fragments = fragmentsOf({
      kind: 'code',
      code: 'x = 1;\n'.repeat(1500),
    });
    const block = styled(fragments, 'codeBlock');
    const last = fragments.at(-1);

    expect(block).toHaveLength(1);
    expect(block[0]?.text.length).toBeLessThanOrEqual(LIMIT);
    expect(last?.text).toContain(NOTE);
    expect(last?.styles).toEqual([]);
    expect(fragments.indexOf(last as TextFragment)).toBeGreaterThan(
      fragments.indexOf(block[0] as TextFragment),
    );
  });

  test('обрезка внутри блока кода текста — блок закрыт, пометка после него и вне блока', () => {
    const fragments = fragmentsOf(
      text(`Начало\n\`\`\`js\n${'x = 1;\n'.repeat(1000)}\`\`\`\nКонец`),
    );
    const block = styled(fragments, 'codeBlock');

    expect(block).toHaveLength(1);
    expect(block[0]?.text.length).toBeLessThanOrEqual(LIMIT);
    expect(textOf(fragments)).not.toContain('```');
    expect(textOf(fragments)).not.toContain('Конец');
    expect(fragments.at(-1)?.text).toContain(NOTE);
    expect(fragments.at(-1)?.styles).toEqual([]);
  });

  test('2000 коротких строк: не длиннее лимита с пометкой и без пустых строк перед ней', () => {
    const source = Array.from(
      { length: 2000 },
      (_, index) => `Строка ${index + 1}`,
    );
    const joined = textOf(fragmentsOf(text(source.join('\n'))));

    expect(joined.length).toBeLessThanOrEqual(LIMIT + NOTE.length + 1);
    expect(joined.endsWith(NOTE)).toBe(true);
    expect(joined).not.toContain('\n\n');
    expect(joined.startsWith(`${source[0]}\n${source[1]}\n`)).toBe(true);
  });
});
