const UUID = '[\\da-f]{8}(?:-[\\da-f]{4}){3}-[\\da-f]{12}';
const NAMED = `(?:(?<![\\p{L}\\d])(?:uuid|id)\\s*[:=]?\\s*)?${UUID}`;
/** Тире и запятая перед кодом, после которого фраза кончилась, — лишние. */
const DANGLING = '(?<=\\S)(?:[ \\t]{1,3}[—–-]|,)';
const BARE = `[ \\t]{0,3}(?:\\(${NAMED}\\)|\\[${NAMED}\\]|\`${NAMED}\`|«${NAMED}»|"${NAMED}"|${NAMED})`;
const CODE = `${DANGLING}${BARE}(?=[ \\t]*(?:[,.;:!?)]|$))|${BARE}`;

/** Адрес целиком: без кода внутри он вёл бы не туда. */
const LINK = 'https?://\\S+';
const CODE_OR_LINK = new RegExp(`(${LINK})|${CODE}`, 'gimu');

/** Текст ответа модели для человека: без кодов записей, ссылки — как есть. */
export class AnswerText {
  private constructor(private readonly text: string) {}

  static of(raw: string): AnswerText {
    return new AnswerText(
      raw.replace(CODE_OR_LINK, (_, link?: string) => link ?? '').trim(),
    );
  }

  /** Кроме кодов, в ответе ничего не было. */
  isEmpty(): boolean {
    return !/[\p{L}\d]/u.test(this.text);
  }

  toString(): string {
    return this.text;
  }
}
