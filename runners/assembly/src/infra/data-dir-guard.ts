import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AppMode } from 'dmg-core/app';
import { DATA_FILES, REQUIRED_FILES } from '../data-layout';
import { type AuditIssue, DataDirAudit } from './data-dir-audit';

/** Чьи записи в обязательном файле — словом отказа. */
const WHOSE: Readonly<Record<string, string>> = {
  [DATA_FILES.user]: 'людей',
  [DATA_FILES.member]: 'участников',
};

const RESTORE =
  'Данные пропали — docs/guides/ops/backup.md, новая установка — README.md, «Установка»';

/** Порядок переноса записей прежнего вида — вместе с выпуском, который их не принимает. */
const USER_SPLIT_GUIDE = 'docs/guides/ops/user-split.md';

/** Манифест тестового мира: его пишет посев (`seed:fixtures`). */
const WORLD_FILE = 'world.json';

/**
 * Готов ли каталог данных `DB_DIR` к работе: вход, который пишет в данные или
 * пишет по ним людям, зовёт `ensureReady` до первого обращения к каталогу.
 * Хранилище людей на пропавший файл отвечает «никого нет»: бот завёл бы известных
 * заново с новыми uuid; без файла участников он молчал бы всем. Что негодно,
 * решает `DataDirAudit`, здесь — его первая находка словами отказа; своё — только
 * тестовый мир в production. Только читает.
 */
export class DataDirGuard {
  private readonly audit: DataDirAudit;

  constructor(
    private readonly dbDir: string,
    private readonly mode: AppMode,
  ) {
    this.audit = new DataDirAudit(dbDir);
  }

  /** Данные не готовы — исключение с причиной и путём к файлу, без данных людей. */
  async ensureReady(): Promise<void> {
    const { issues } = await this.audit.run(REQUIRED_FILES);
    const [first] = issues;
    const problem =
      first === undefined ? this.worldProblem() : this.textOf(first, issues);
    if (problem !== undefined) {
      throw new Error(`Каталог данных не готов: ${problem}`);
    }
  }

  private textOf(issue: AuditIssue, issues: readonly AuditIssue[]): string {
    const path = resolve(this.dbDir, issue.file);
    const whose = WHOSE[issue.file];
    switch (issue.kind) {
      case 'missing':
        return issue.file === DATA_FILES.member
          ? `нет файла ${whose} ${path}: в нём роль автора и личка бота, пустой список вместо него стёр бы их молча. ${RESTORE}`
          : `нет файла ${whose} ${path}. Проверь DB_DIR. ${RESTORE}`;
      case 'empty':
        return `в файле ${whose} ${path} нет ни одной записи. ${RESTORE}`;
      case 'old':
        return `в файле ${whose} ${path} записей прежнего вида — ${issue.count}: роль автора и личку бота надо перенести к участникам. Посмотреть, что перенесётся, — bun run scripts/user-split.ts, порядок — ${USER_SPLIT_GUIDE}`;
      case 'unreadable':
        return DataDirGuard.unread(
          `${whose} ${path}`,
          'это не JSON-список записей',
        );
      case 'invalid': {
        // Сообщения аудита цитируют значения записи — в отказ идёт только место.
        const broken = issues.filter(
          ({ kind, file }) => kind === 'invalid' && file === issue.file,
        ).length;
        return DataDirGuard.unread(
          `${whose} ${path}`,
          `записей с ошибкой — ${broken}, первая — индекс ${issue.index} (${issue.uuid ?? 'без uuid'})`,
        );
      }
    }
  }

  private static unread(which: string, why: string): string {
    return `файл ${which} не читается: ${why}. Подробности — bun run data:audit с тем же DB_DIR`;
  }

  /** Тестовый мир в production: люди ненастоящие, а писал бы бот настоящим. */
  private worldProblem(): string | undefined {
    if (this.mode !== 'production') return undefined;
    const path = resolve(this.dbDir, WORLD_FILE);
    return existsSync(path)
      ? `в каталоге тестовый мир (${path}), в production он не запускается. Проверь DB_DIR`
      : undefined;
  }
}
