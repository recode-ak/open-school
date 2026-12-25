const LINK_REMOVED = 'ссылка убрана';

/** Знаки внутри адреса и последний его знак: хвостовая пунктуация — от фразы. */
const REST = '[^\\s<>()\\[\\]«»"`]*[^\\s<>()\\[\\]«»"`.,;:!?…*_]';
const PORT = ':\\d{1,5}(?!\\d)';
const PATH = `(?:[/?#]${REST}|/)`;
/**
 * Зоны ссылок — ходовые, а не все. Расширениям файлов и именам из кода (`js`,
 * `ts`, `sh`, `py`, `md`, `name`, `id`) здесь не место: пострадает обычный ответ.
 */
const ZONES = [
  'com|org|net|info|biz|pro|io|co|me|tv|ai|gg|ly|dev|app|link|top|xyz',
  'site|website|online|shop|store|club|tech|space|live|cloud|fun|vip|icu',
  'ru|su|рф|by|ua|kz|қаз|uz|kg|eu|uk|de|fr|tr|cn|xn--[a-z\\d-]+',
].join('|');
const HOST = `(?:[\\p{L}\\d_-]+\\.)+(?:${ZONES})(?![\\p{L}\\d@_-])`;
/** Похожи на адрес, но это названия из уроков. */
const NAMES =
  '(?!(?:socket\\.io|asp\\.net|console\\.info)(?!\\.?[\\p{L}\\d@_-]))';
/** Начало имени: не середина слова, ника или почты; точки перед ним — можно. */
const START = '(?<![\\p{L}\\d@_-]|[\\p{L}\\d@_-]\\.)';

const LINK = new RegExp(
  [
    `[a-z][a-z\\d+.-]{0,30}://${REST}`,
    `(?<![\\p{L}\\d._%+-])[\\p{L}\\d._%+-]{1,64}@${HOST}(?:${PORT}${PATH}?|${PATH})`,
    `${START}www\\.${REST}`,
    `${START}${NAMES}${HOST}(?:${PORT})?${PATH}?`,
    `${START}\\d{1,3}(?:\\.\\d{1,3}){3}(?:${PORT}${PATH}?|${PATH})`,
  ].join('|'),
  'giu',
);
/** Подпись ссылки в разметке: слова остаются, адрес уже убран. */
const LABELLED = new RegExp(`\\[([^\\[\\]]+)\\]\\(${LINK_REMOVED}\\)`, 'gu');

const UUID = '[\\da-f]{8}(?:-[\\da-f]{4}){3}-[\\da-f]{12}';
const NAMED = `(?:(?<![\\p{L}\\d])(?:uuid|id)\\s*[:=]?\\s*)?${UUID}`;
/** Тире и запятая перед кодом, после которого фраза кончилась, — лишние. */
const DANGLING = '(?<=\\S)(?:[ \\t]{1,3}[—–-]|,)';
const BARE = `[ \\t]{0,3}(?:\\(${NAMED}\\)|\\[${NAMED}\\]|\`${NAMED}\`|«${NAMED}»|"${NAMED}"|${NAMED})`;
const CODE = new RegExp(
  `${DANGLING}${BARE}(?=[ \\t]*(?:[,.;:!?)]|$))|${BARE}`,
  'gimu',
);

/**
 * Текст ответа модели для человека: ссылок в нём нет — чужой отзыв мог принести
 * чужую, — и кодов записей тоже.
 */
export class AnswerText {
  private constructor(private readonly text: string) {}

  static of(raw: string): AnswerText {
    return new AnswerText(
      raw
        // Раньше ссылок: код внутри имени прятал бы адрес, а потом склеил.
        .replace(CODE, '')
        .replace(LINK, LINK_REMOVED)
        .replace(LABELLED, `$1 (${LINK_REMOVED})`)
        .trim(),
    );
  }

  /** Кроме убранного, в ответе ничего не было. */
  isEmpty(): boolean {
    return !/[\p{L}\d]/u.test(this.text.replaceAll(LINK_REMOVED, ''));
  }

  toString(): string {
    return this.text;
  }
}
