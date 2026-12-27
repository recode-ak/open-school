/**
 * Название потока для сравнения: регистр, лишние пробелы и начертание букв
 * не различают — человек прочёл бы такие названия как одно. Так же сравнивает
 * имена polis: иначе название, принятое школой, он бы отверг.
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
    return title.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
  }
}
