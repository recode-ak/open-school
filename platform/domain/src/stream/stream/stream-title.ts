/**
 * Название потока для сравнения: регистр, лишние пробелы, начертание букв и
 * невидимые знаки не различают — человек прочёл бы такие названия как одно.
 */
export class StreamTitle {
  private readonly key: string;

  constructor(title: string) {
    this.key = StreamTitle.keyOf(title);
  }

  isSame(title: string): boolean {
    return this.key === StreamTitle.keyOf(title);
  }

  private static keyOf(title: string): string {
    return title
      .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
      .normalize('NFKC')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }
}
