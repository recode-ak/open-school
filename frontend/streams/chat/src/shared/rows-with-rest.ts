/** Как собран список: заголовок, разделитель строк и знак перед каждой. */
type RowsStyle = {
  readonly title?: string;
  readonly separator: string;
  readonly mark?: string;
};

/**
 * Список строк, который укладывается в отведённое место: не поместились все —
 * последней строкой «и ещё N». Пустой список — пустой текст.
 *
 * @see ./stream-day-summary.view.test.ts
 */
export class RowsWithRest {
  private readonly rows: readonly string[];

  constructor(
    rows: readonly string[],
    private readonly style: RowsStyle,
  ) {
    this.rows = rows.map((row) => `${style.mark ?? ''}${row}`);
  }

  /** Длина списка целиком. */
  get length(): number {
    return this.text(this.rows.length).length;
  }

  /** Самый длинный список, который помещается в `limit` знаков. */
  fit(limit: number): string {
    let shown = this.rows.length;
    while (shown > 0 && this.text(shown).length > limit) shown -= 1;
    return this.text(shown);
  }

  private text(shown: number): string {
    if (this.rows.length === 0) return '';
    const { title = '', separator, mark = '' } = this.style;
    const rest = this.rows.length - shown;
    return `${title}${[
      ...this.rows.slice(0, shown),
      ...(rest === 0 ? [] : [`${mark}и ещё ${rest}`]),
    ].join(separator)}`;
  }
}
