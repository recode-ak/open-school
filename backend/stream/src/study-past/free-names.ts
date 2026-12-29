/**
 * Свободные имена среди соседних целей: тёзке — «(2)», «(3)», как в живой
 * учёбе (`StreamPolisSteps`). Сравнивает, как polis: регистр, лишние пробелы,
 * невидимые знаки и начертание букв имён не различают.
 */
export class FreeNames {
  private readonly taken: Set<string>;

  constructor(taken: readonly string[] = []) {
    this.taken = new Set(taken.map((it) => FreeNames.key(it)));
  }

  /** Имя или имя с номером; отданное занято. */
  take(name: string): string {
    let free = name;
    for (let n = 2; this.taken.has(FreeNames.key(free)); n++) {
      free = `${name} (${n})`;
    }
    this.taken.add(FreeNames.key(free));
    return free;
  }

  private static key(name: string): string {
    return name
      .replace(/\p{Cf}/gu, '')
      .normalize('NFKC')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }
}
