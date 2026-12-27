/** Знаки, меняющие направление письма. */
const BIDI = /[\u202a-\u202e\u2066-\u2069]/gu;
/** Управляющие знаки и разделители строк, кроме переноса. */
const CONTROL = /(?!\n)[\p{Cc}\p{Zl}\p{Zp}]+/gu;

/**
 * Текст школы в том виде, какой примет polis: он отвергает табуляцию,
 * служебные знаки и слишком длинное, а отказ остановил бы сверку потока.
 */
export class PolisText {
  constructor(private readonly source: string) {}

  /** Несколько строк, не длиннее `limit`. */
  block(limit: number): string {
    return PolisText.cut(this.cleaned(), limit);
  }

  /** Одна строка, не длиннее `limit`. */
  line(limit: number): string {
    return PolisText.cut(this.cleaned().replace(/\s+/g, ' '), limit);
  }

  private cleaned(): string {
    return this.source
      .replaceAll('\r\n', '\n')
      .replace(BIDI, '')
      .replace(CONTROL, ' ')
      .trim();
  }

  /** Длинное кончается многоточием; знак из двух половин не разрезается. */
  private static cut(text: string, limit: number): string {
    if (text.length <= limit) return text;
    return `${text.slice(0, limit - 1).replace(/[\ud800-\udbff]$/, '')}…`;
  }
}
