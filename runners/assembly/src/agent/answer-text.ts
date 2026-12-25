const LINK_REMOVED = 'ссылка убрана';

/** Знаки внутри адреса и последний его знак: хвостовая пунктуация — от фразы. */
const REST = '[^\\s<>()\\[\\]«»"`]*[^\\s<>()\\[\\]«»"`.,;:!?…*_]';
const HOST = '(?:[\\p{L}\\d_-]+\\.)+';
/** Зоны, по которым мессенджер сам делает ссылку; зон с именами из кода нет. */
const ZONES =
  'com|ru|org|net|io|kz|me|рф|su|dev|xyz|online|site|by|cc|ly|gg|uk|de|eu|ua|uz|kg|shop|store|club|pro|biz|ai|tv';

const LINK = new RegExp(
  [
    `[a-z][a-z\\d+.-]{0,30}://${REST}`,
    `(?<![\\p{L}\\d@._-])www\\.${REST}`,
    `(?<![\\p{L}\\d@._-])${HOST}(?:[a-z]{2,}|рф)/${REST}`,
    `(?<![\\p{L}\\d@._-])${HOST}(?:${ZONES})(?![\\p{L}\\d_-])`,
  ].join('|'),
  'giu',
);
/** Подпись ссылки в разметке: слова остаются, адрес уже убран. */
const LABELLED = new RegExp(`\\[([^\\[\\]]+)\\]\\(${LINK_REMOVED}\\)`, 'gu');

const UUID = '[\\da-f]{8}(?:-[\\da-f]{4}){3}-[\\da-f]{12}';
const NAMED = `(?:(?<![\\p{L}\\d])(?:uuid|id)\\s*[:=]?\\s*)?${UUID}`;
const CODE = new RegExp(
  `[ \\t]{0,3}(?:\\(${NAMED}\\)|\\[${NAMED}\\]|\`${NAMED}\`|«${NAMED}»|"${NAMED}"|${NAMED})`,
  'giu',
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
        .replace(LINK, LINK_REMOVED)
        .replace(LABELLED, `$1 (${LINK_REMOVED})`)
        .replace(CODE, '')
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
