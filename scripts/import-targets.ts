/**
 * Цели импортов файла: сами импорты с номером строки и путь в репозитории по
 * относительному спецификатору или по имени пакета раннера — для
 * `UiCodeScanner` (D-OS-7).
 * @see ./ui-code-scanner.ts
 */

import { posix } from 'node:path';

const IMPORT_RE =
  /(?:\b(?:import|export)\b[^;'"]*?\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])([^'"\n]+)\1/g;

export class ImportTargets {
  /**
   * @param runnerPackages — имя пакета раннера по каталогу `runners/<r>/`.
   */
  constructor(
    private readonly runnerPackages: Readonly<Record<string, string>>,
  ) {}

  /** Импорты и реэкспорты файла (в том числе динамические и многострочные) с номером строки. */
  importsOf(text: string): { spec: string; line: number }[] {
    return [...text.matchAll(IMPORT_RE)].map((m) => ({
      spec: m[2] ?? '',
      line: text.slice(0, (m.index ?? 0) + m[0].length).split('\n').length,
    }));
  }

  /** Путь в раннере по импорту его пакета (`<имя>`, `<имя>/…`); прочий спецификатор — `null`. */
  byName(spec: string): string | null {
    for (const [dir, name] of Object.entries(this.runnerPackages)) {
      if (spec === name) return dir;
      if (spec.startsWith(`${name}/`)) {
        return posix.normalize(`${dir}${spec.slice(name.length + 1)}`);
      }
    }
    return null;
  }

  /**
   * Путь в репозитории: по имени пакета раннера или по относительному
   * спецификатору от каталога файла; прочие (npm, `dmg-*`) — `null`.
   */
  target(filePath: string, spec: string): string | null {
    const named = this.byName(spec);
    if (named !== null) return named;
    if (!spec.startsWith('.')) return null;
    return posix.normalize(posix.join(posix.dirname(filePath), spec));
  }
}
