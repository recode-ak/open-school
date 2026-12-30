import { describe, expect, test } from 'bun:test';
import { QUESTIONNAIRE_WORDS } from '@o-scl/ui';
import {
  type FormattedText,
  PlainText,
  TextBuilder,
  type ViewOption,
} from 'dmg-ui/chat-ui';
import { MemoryMessenger } from 'dmg-ui/chat-ui/testing';
import { QuestionnaireView } from './questionnaire.view';

// Текст и кнопки экрана «Анкета» в беседе: состояние (приглашение, вопрос,
// «Готово», итог, закрыта) выбирают данные и параметр `intro`, текст — по строкам.
// Номера, метки и ряды цифр — выбор из списка пакета (D-UI-159 `dmg-ui`);
// вид ставит блок списка после вопроса, собирает ряд `nav` и убирает
// «Ответить» (текст набирают сразу); автокнопки «Назад» в идущей анкете не
// даёт пакет (пометка `back` у «Прервать», e2e `wish-questionnaire`). Строка «Другое: «…»» —
// `option-line.test.ts` логики; доступность — `questionnaire.scode.test.ts`;
// пример каждого состояния в пределах Telegram — снимки.

const QUESTIONNAIRE_ID = '00000000-0000-4000-8000-000000000042';

const TOPICS = [
  { code: 'fe', label: 'Фронтенд' },
  { code: 'be', label: 'Бэкенд' },
  { code: 'ops', label: 'DevOps' },
];

const OTHER = { code: 'other', label: 'Другое', withText: true };

/** Набор показа с возможностями подставного мессенджера (с правкой на месте), блоком списка `list` у `pick` и сообщением как у `ViewKit`. */
const kitOf = (options: readonly ViewOption[], list = '') => ({
  capabilities: MemoryMessenger.editing().capabilities,
  options,
  choices: (action: string) => (action === 'pick' ? list : ''),
  message: (
    text: string | FormattedText,
    shown: readonly ViewOption[] = options,
  ) => ({
    kind: 'text',
    text: typeof text === 'string' ? TextBuilder.of(text) : text,
    options: shown,
  }),
});

const viewOf = (data: Record<string, unknown>) => ({
  status: 'ready',
  revision: 1,
  address: {
    screen: 'questionnaire/questionnaire',
    params: { questionnaireId: QUESTIONNAIRE_ID },
  },
  data: {
    questionnaireId: QUESTIONNAIRE_ID,
    ...data,
  },
  context: { timeZone: 'Asia/Oral' },
  actions: [],
  locals: [],
});

/** Вывод вида: `intro` — поле данных, как кладёт его код экрана. */
const render = (
  data: Record<string, unknown>,
  options: readonly ViewOption[] = [],
  list = '',
) => {
  const output = QuestionnaireView.render(
    viewOf(data) as never,
    kitOf(options, list) as never,
  );
  const message = output as unknown as {
    text: FormattedText;
    options: readonly ViewOption[];
  };
  return { text: PlainText.of(message.text), options: message.options };
};

/** Одинокий суррогат UTF-16: половинка эмодзи после обрезки по знакам. */
const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

const linesOf = (text: string): string[] =>
  text.split('\n').filter((line) => line.trim() !== '');

/** Текст вопроса из входа теста. */
const ASKED = 'Что тебе интересно?';

const question = (kind: string, extra: Record<string, unknown> = {}) => ({
  code: 'q1',
  kind,
  text: ASKED,
  options: TOPICS,
  index: 1,
  total: 3,
  ...extra,
});

const inProgress = (
  asked: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) => ({ status: 'in_progress', question: asked, ...extra });

describe('анкета — текст беседы: запасные фразы', () => {
  test('приглашение без текста — запасная фраза', () => {
    const { text } = render({
      status: 'in_progress',
      intro: true,
      question: question('single'),
    });

    expect(linesOf(text)).toEqual([
      '📋 Анкета',
      'Ответь на несколько вопросов.',
      QUESTIONNAIRE_WORDS.readers,
    ]);
  });

  test('вопросов без ответа нет — «проверь и нажми „Готово“»', () => {
    const { text } = render({ status: 'ready', previous: 'q3' });

    expect(text).toContain('нажми «Готово»');
  });

  test('итог без текста завершения — одна строка', () => {
    const { text } = render({ status: 'completed' });

    expect(linesOf(text)).toHaveLength(1);
    expect(linesOf(text)[0]?.startsWith('✅')).toBe(true);
  });
});

describe('анкета — текст вопроса: список и приписка', () => {
  test('блок списка — абзацем после текста вопроса, перед припиской', () => {
    const list = '1. ( ) Фронтенд\n2. ( ) Бэкенд';
    const { text } = render(inProgress(question('single')), [], list);
    const multiple = render(inProgress(question('multiple')), [], list).text;

    const parts = text.split('\n\n');
    expect(parts).toHaveLength(4);
    expect(parts[0]?.indexOf('1')).toBeGreaterThanOrEqual(0);
    expect(parts[0]?.indexOf('3')).toBeGreaterThan(parts[0]?.indexOf('1') ?? 0);
    expect(parts[1]).toBe(ASKED);
    expect(parts[2]).toBe(list);
    expect(parts[3]).not.toBe('');
    expect(parts[3]).not.toBe(multiple.split('\n\n')[3]);
  });

  test('шаг уточнения множественного: в приписке — вариант с withText среди выбранных', () => {
    const { text } = render(
      inProgress(
        question('multiple', {
          options: [...TOPICS, OTHER],
          answer: { codes: ['fe', 'other'] },
          clarifying: true,
        }),
      ),
    );

    const mentions = (shown: string) =>
      linesOf(shown).some((line) => line.includes(OTHER.label));
    const withoutOther = render(
      inProgress(
        question('multiple', {
          options: [...TOPICS, OTHER],
          answer: { codes: ['fe'] },
          clarifying: true,
        }),
      ),
    ).text;

    expect(mentions(text)).toBe(true);
    expect(mentions(withoutOther)).toBe(false);
  });
});

describe('анкета — текст вопроса: прежний текстовый ответ', () => {
  test('текстовый вопрос с прежним ответом — строка «Твой прежний ответ: «…»»', () => {
    const { text } = render(
      inProgress(
        question('text', {
          options: [],
          answer: { codes: [], words: 'Люблю JavaScript' },
        }),
      ),
    );

    expect(linesOf(text)).toContain('Твой прежний ответ: «Люблю JavaScript»');
  });

  test('длинный прежний ответ режется с «…»', () => {
    const long = 'ы'.repeat(500);
    const { text } = render(
      inProgress(
        question('text', { options: [], answer: { codes: [], words: long } }),
      ),
    );

    const line = linesOf(text).find((one) =>
      one.startsWith('Твой прежний ответ: «'),
    );
    expect(line).toBeDefined();
    expect(line).toContain('…');
    expect(line).not.toContain(long);
    expect((line ?? '').length).toBeLessThan(260);
  });

  test('обрезка прежнего ответа (предел 200), эмодзи со смещения 198: одинокого суррогата нет', () => {
    const long = `${'я'.repeat(198)}😀😀😀 хвост`;

    const { text } = render(
      inProgress(
        question('text', { options: [], answer: { codes: [], words: long } }),
      ),
    );

    expect(text).toContain('…');
    expect(text).not.toMatch(LONE_SURROGATE);
  });
});

describe('анкета — кнопки беседы', () => {
  const action = (name: string, label: string): ViewOption => ({
    kind: 'action',
    name,
    label,
  });
  const rows = (name: string, options = TOPICS): ViewOption[] =>
    options.map((option) => ({
      kind: 'row',
      name,
      value: option.code,
      label: option.label,
    }));
  const PREV = action('prev', '◀️ Пред.');
  const NEXT = action('next', 'След. ▶️');
  const KEEP = action('keep', 'След. ▶️');
  const SKIP = action('skip', '⏭️ Пропустить');
  const ABANDON = action('abandon', '⏹ Прервать анкету');

  const nav = (option: ViewOption): ViewOption => ({ ...option, row: 'nav' });

  test('строки выбора — как их дал набор показа (номера ставит пакет); «Прервать» отдельно', () => {
    const { options } = render(inProgress(question('single')), [
      ...rows('pick'),
      ABANDON,
    ]);

    expect(options).toEqual([...rows('pick'), ABANDON]);
  });

  test('множественный: «Пред.» и «След.» — один ряд «nav», «Прервать» отдельно', () => {
    const { options } = render(inProgress(question('multiple')), [
      ...rows('mark'),
      PREV,
      NEXT,
      ABANDON,
    ]);

    expect(options).toEqual([...rows('mark'), nav(PREV), nav(NEXT), ABANDON]);
  });

  test('«Пред.» и «След.» (оставить, keep: прежний ответ) — один ряд «nav»', () => {
    const { options } = render(
      inProgress(question('single', { answer: { codes: ['fe'] } })),
      [...rows('pick'), PREV, KEEP, ABANDON],
    );

    expect(options.slice(3)).toEqual([nav(PREV), nav(KEEP), ABANDON]);
  });

  test('шаг уточнения: «Пред.» и «Пропустить» — один ряд «nav»; «Ответить» не кнопка', () => {
    const { options } = render(
      inProgress(
        question('single', {
          options: [...TOPICS, OTHER],
          answer: { codes: ['other'] },
          clarifying: true,
        }),
      ),
      [action('write', '✍️ Ответить'), PREV, SKIP, ABANDON],
    );

    expect(options).toEqual([nav(PREV), nav(SKIP), ABANDON]);
  });

  test('следа в истории нет: сообщение правится на месте', () => {
    expect(
      QuestionnaireView.history(
        viewOf(inProgress(question('single'))) as never,
      ),
    ).toBeUndefined();
  });
});
