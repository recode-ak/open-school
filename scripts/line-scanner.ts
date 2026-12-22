/**
 * Общий построчный сканер правил по тексту файлов: отбор файлов корня, поиск
 * первого признака в строке, пропуск строк-комментариев. Основа
 * `UiAppTestScanner`.
 * @see ./ui-app-test-scanner.test.ts
 */

import type { SourceFile } from 'dmg-core/arch';

/** Строка-комментарий (после отступа `//`, `*`, `/*`): пояснения не нарушение. */
const COMMENT_LINE = /^\s*(\/\/|\*|\/\*)/;

/** Построчный сканер: подкласс задаёт корень, признаки, ID правила и причину. */
export abstract class LineScanner {
  /**
   * @param ruleId — ID правила в сообщении.
   * @param reason — «почему» в сообщении.
   * @param patterns — признаки нарушения; в строке берётся первое совпадение.
   * @param inRoot — файл входит в корень правила.
   */
  protected constructor(
    private readonly ruleId: string,
    private readonly reason: string,
    private readonly patterns: readonly RegExp[],
    private readonly inRoot: (file: SourceFile) => boolean,
  ) {}

  /** Строки нарушений `<файл>:<строка>: <найденное> — <ID>: <почему>`. */
  check(files: readonly SourceFile[]): string[] {
    return files
      .filter((file) => this.inRoot(file))
      .flatMap((file) =>
        file.text.split('\n').flatMap((text, i) => {
          if (COMMENT_LINE.test(text)) return [];
          const found = this.found(text);
          return found === null
            ? []
            : [
                `${file.path}:${i + 1}: ${found} — ${this.ruleId}: ${this.reason}`,
              ];
        }),
      );
  }

  /** Первое найденное по признакам в строке; нет — `null`. */
  private found(text: string): string | null {
    for (const pattern of this.patterns) {
      const match = pattern.exec(text);
      if (match !== null) return match[0];
    }
    return null;
  }
}
