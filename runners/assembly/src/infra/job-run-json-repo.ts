import type { Timestamp } from 'dmg-core';
import { type JobRunRepo, JsonFile } from 'dmg-core/app';
import type { Logger } from '../logger';

/** Источник записей хранилища в логгере. */
const SOURCE = 'job-run-repo';

/** Формат файла истории: имя задания → Timestamp последнего прогона (с диска не проверен — guard в `getLastRunAt`). */
type JobRunFile = {
  readonly version: 1;
  readonly lastRuns: Record<string, number>;
};

/**
 * История прогонов заданий в JSON-файле (порт `JobRunRepo`): переживает
 * рестарт, поэтому упущенный запуск догоняется один раз, а не на каждом старте.
 * Файл читается лениво один раз и кэшируется — один экземпляр на файл в
 * процессе; пишется через `JsonFile` пакета (временный файл рядом и `rename`)
 * после каждого прогона. Хранилище одно на все задания: записи идут по
 * очереди, иначе снимки нескольких заданий обгоняют друг друга (D-149).
 * @see node_modules/dmg-core/docs/guides/job.md
 */
export class JobRunJsonRepo implements JobRunRepo {
  private readonly file: JsonFile;
  private readonly logger: Logger;
  private loaded: Promise<Record<string, number>> | undefined;
  private writing: Promise<void> = Promise.resolve();

  constructor(filePath: string, logger: Logger) {
    this.file = new JsonFile(filePath);
    this.logger = logger;
  }

  /** Момент последнего прогона; значение не Timestamp (строка, дробное, отрицательное, `null`) — `undefined` и предупреждение. */
  async getLastRunAt(jobName: string): Promise<Timestamp | undefined> {
    const at = (await this.load())[jobName];
    if (at === undefined) return undefined;
    if (!Number.isSafeInteger(at) || at < 0) {
      this.logger.warn(
        SOURCE,
        `Дата последнего прогона задания '${jobName}' в файле ${this.file.path} не читается, прогон считается отсутствующим`,
        { value: at },
      );
      return undefined;
    }
    return at;
  }

  /** Запись — после чтения и после прежних записей; сбой одной не держит следующие. */
  setLastRunAt(jobName: string, at: Timestamp): Promise<void> {
    // Снимок цепляется к прежнему синхронно: вызовы подряд не теряют ключей.
    const lastRuns = this.load().then((runs) => ({ ...runs, [jobName]: at }));
    this.loaded = lastRuns;
    this.writing = this.writing
      .catch(() => {})
      .then(async () =>
        this.file.write({
          version: 1,
          lastRuns: await lastRuns,
        } satisfies JobRunFile),
      );
    return this.writing;
  }

  /**
   * История с диска (лениво, один раз); нет файла или он повреждён — пустая:
   * misfire не сработает один цикл, для идемпотентных job'ов это безопаснее,
   * чем падение.
   */
  private load(): Promise<Record<string, number>> {
    this.loaded ??= this.file.read().then(
      (parsed) => (parsed as Partial<JobRunFile> | undefined)?.lastRuns ?? {},
      () => {
        this.logger.warn(
          SOURCE,
          `Файл истории прогонов ${this.file.path} повреждён, история начинается заново`,
        );
        return {};
      },
    );
    return this.loaded;
  }
}
