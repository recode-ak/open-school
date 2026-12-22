/**
 * Код UI сверх слоёв фронта: канал бота `runners/<r>/src/ui` не выходит за
 * свой каталог (тесту канала открыт `runners/<r>/tests/`, D-OS-7); в канале,
 * описании и пакетах фронта — запреты текста (D-OS-7). Исполняет `arch:check`.
 * @see ./ui-code-scanner.test.ts
 */

import type { SourceFile } from 'dmg-core/arch';
import { ImportTargets } from './import-targets';

/** Описание, пакеты фронт-модулей и общий `frontend/app`: только запреты текста. */
const FRONT_ZONE =
  /^(platform\/ui|frontend\/app|frontend\/[^/]+\/[^/]+)\/src\/.+\.ts$/;
/** Канал раннера: группа — каталог канала `runners/<r>/src/ui/`. */
const CHANNEL_ZONE = /^(runners\/[^/]+\/src\/ui\/).+\.ts$/;
/** Файл тестов или тестовых данных: ему открыты тестовые входы. */
export const TEST_FILE = /\.test(-kit)?\.ts$/;

/** Каталог раннера канала `runners/<r>/src/ui/`: `runners/<r>/`. */
const runnerOf = (channel: string): string =>
  `${channel.split('/', 2).join('/')}/`;

/** Запрет строки текста: шаблон и пояснение «что — почему». */
type TextBan = { readonly pattern: RegExp; readonly reason: string };

const TEXT_BANS: readonly TextBan[] = [
  {
    pattern:
      /^\s*(?:(?:private|protected|readonly|static|declare|override)\s+)*[A-Za-z_$][\w$]*!:/,
    reason: 'поле с !: — значение без инициализации; поле задаёт конструктор',
  },
  {
    pattern: /\bAsyncLocalStorage\b/,
    reason:
      'AsyncLocalStorage — скрытое состояние вызова (D-76); контекст идёт параметром',
  },
];

/** Сканер импортов и текста зон UI; файлы вне зон не проверяются. */
export class UiCodeScanner {
  private readonly targets: ImportTargets;

  /**
   * @param runnerPackages — пакеты раннеров, закрытые каналу по имени: имя по
   *   каталогу `runners/<r>/` (без сборки — её вход каналу открыт).
   */
  constructor(runnerPackages: Readonly<Record<string, string>>) {
    this.targets = new ImportTargets(runnerPackages);
  }

  /** Строки нарушений `<файл>:<строка>: <что> — <почему>`. */
  check(files: readonly SourceFile[]): string[] {
    return files.flatMap((file) => this.fileLines(file));
  }

  private fileLines(file: SourceFile): string[] {
    if (FRONT_ZONE.test(file.path)) return this.textBans(file);
    const channel = CHANNEL_ZONE.exec(file.path)?.[1];
    if (channel !== undefined) {
      return [...this.channelImports(file, channel), ...this.textBans(file)];
    }
    return [];
  }

  /**
   * Канал `channel` (`runners/<r>/src/ui/`) не выходит за свой каталог —
   * относительным путём или по имени пакета раннера (`<имя>/src/…`
   * разрешается через ссылку workspace): беседа и представления — `dmg-ui`.
   * Исключение — тест канала: относительный путь в `runners/<r>/tests/` не
   * выход за канал, а общий тестовый вход (D-OS-7, `docs/guides/architecture/rules.md`).
   */
  private channelImports(file: SourceFile, channel: string): string[] {
    const isTest = TEST_FILE.test(file.path);
    const runner = runnerOf(channel);
    return this.targets.importsOf(file.text).flatMap(({ spec, line }) => {
      const byName = this.targets.byName(spec);
      const target = this.targets.target(file.path, spec);
      if (target === null) return [];
      const at = `${file.path}:${line}: import '${spec}' — D-OS-7:`;
      if (byName === null) {
        if (UiCodeScanner.within(target, channel)) return [];
        if (isTest && UiCodeScanner.within(target, `${runner}tests/`)) {
          return [];
        }
      }
      return [`${at} канал UI не выходит относительным путём за свой каталог`];
    });
  }

  /** Путь `target` — каталог `dir` (`…/`) или внутри него (`..` — вход `index`). */
  private static within(target: string, dir: string): boolean {
    return `${target}/`.startsWith(dir);
  }

  private textBans(file: SourceFile): string[] {
    return file.text
      .split('\n')
      .flatMap((text, i) =>
        TEXT_BANS.filter((ban) => ban.pattern.test(text)).map(
          (ban) => `${file.path}:${i + 1}: ${ban.reason}`,
        ),
      );
  }
}
