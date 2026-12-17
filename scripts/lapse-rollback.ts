/**
 * lapse-rollback — обратная правка записей «перестал учиться» для отката
 * ниже Т3 Ф5: прежний код не читает инициатора ухода `platform`, и модуль
 * потоков у него не прочитал бы файл студентов целиком.
 *
 * Меняет в `streams/students.json` у записей с `abandonDetails.who =
 * 'platform'` инициатора на `mentor` (причина `inactivity` остаётся) и ничего
 * больше; запись — `JsonFile` (атомарно). Без `--apply` — только отчёт: число
 * и `uuid` таких записей. С `--apply` — отчёт, вопрос в терминале и запись
 * только на ответ «да».
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/lapse-rollback.ts            # отчёт
 *   DB_DIR=<каталог> bun run scripts/lapse-rollback.ts --apply    # правка
 *
 * ⚠️ Запускать только с подтверждения Нурболата: остановить бота
 * (`pm2 stop o-school-bot`), `bun run backup`, затем отчёт и `--apply`.
 * После — checkout прежнего тега и `bun run data:audit` на его коде.
 * Правка мимо операции модуля в лог операций не попадает: отчёт скрипта
 * хранит координатор.
 */
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import type { LapseScriptIo } from './lapse.types';

/** Запись студента на диске — только то, что правка читает; прочее не трогается. */
const StoredRecord = v.looseObject({
  uuid: v.string(),
  abandonDetails: v.optional(v.looseObject({ who: v.string() })),
});
const StoredRecords = v.array(StoredRecord);
type StoredRecord = v.InferOutput<typeof StoredRecord>;

/** Ответ оператора, который разрешает запись. */
const YES = 'да';

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/** Обратная правка инициатора ухода в файле студентов каталога данных. */
export class LapseRollback {
  private constructor(private readonly file: JsonFile) {}

  static of(dbDir: string): LapseRollback {
    return new LapseRollback(new JsonFile(join(dbDir, DATA_FILES.student)));
  }

  /**
   * Запуск из терминала: отчёт всегда; с `--apply` — вопрос и запись на
   * «да» (код 0), иначе ничего не записано (код 1). Файла нет или он не
   * массив записей — сообщение и код 1.
   */
  static async run(
    args: readonly string[],
    dbDir: string,
    io: LapseScriptIo,
  ): Promise<number> {
    const rollback = LapseRollback.of(dbDir);
    const records = await rollback.records();
    if (records === undefined) {
      io.error('Файл студентов не найден или это не массив записей.');
      return 1;
    }
    const lapsed = LapseRollback.lapsed(records);
    io.log(`Записей платформы «перестал учиться»: ${lapsed.length}`);
    for (const record of lapsed) io.log(`  ${record.uuid}`);
    if (!args.includes('--apply') || lapsed.length === 0) return 0;
    const answer = io.prompt(
      `Заменить platform → mentor у ${lapsed.length} записей? Напиши «${YES}»: `,
    );
    if (answer?.trim().toLowerCase() !== YES) {
      io.log('Ничего не записано.');
      return 1;
    }
    for (const record of lapsed) {
      if (record.abandonDetails) record.abandonDetails.who = 'mentor';
    }
    await rollback.file.write(records);
    io.log(
      `Записано: ${lapsed.length}. Дальше — bun run data:audit на коде отката.`,
    );
    return 0;
  }

  /** Записи файла как есть; не массив записей — `undefined`. */
  private async records(): Promise<StoredRecord[] | undefined> {
    const data = await this.file.read();
    return v.is(StoredRecords, data) ? data : undefined;
  }

  /** Записи, которые сделала платформа. */
  private static lapsed(records: readonly StoredRecord[]): StoredRecord[] {
    return records.filter(
      (record) => record.abandonDetails?.who === 'platform',
    );
  }
}

if (import.meta.main) {
  process.exit(
    await LapseRollback.run(
      Bun.argv.slice(2),
      process.env.DB_DIR ?? 'data',
      consoleIo,
    ),
  );
}
