/** Слов записи из polis на экране — не длиннее. */
const TEXT_LENGTH = 300;

/** Слова записи из polis на экране: длинные обрезаны, последний знак — «…». */
export class ReportText {
  constructor(private readonly text: string) {}

  short(): string {
    return this.text.length <= TEXT_LENGTH
      ? this.text
      : `${this.text.slice(0, TEXT_LENGTH - 1)}…`;
  }
}
