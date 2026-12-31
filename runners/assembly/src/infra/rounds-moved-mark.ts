import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { type AppMode, JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import { ROUNDS_MOVED_FILE } from '../data-layout';

const Count = v.pipe(v.number(), v.integer(), v.minValue(0));

/** Когда, в какой polis и сколько перенесено. */
const RoundsMoved = v.object({
  at: v.pipe(v.number(), v.integer()),
  polisUrl: v.string(),
  numbers: v.object({
    ...{ rounds: Count, reviews: Count },
    ...{ questionnaires: Count, answers: Count },
  }),
});

export type RoundsMoved = v.InferOutput<typeof RoundsMoved>;

/**
 * Отметка в каталоге данных: прежние отзывы и анкеты — в polis. Без неё школа с
 * непустыми прежними файлами не стартует; её миг — граница, раньше которой новой
 * школе в polis искать нечего. Временно, до конца отката — D-DEBT-82.
 *
 * @see ./rounds-moved-mark.test.ts
 */
export class RoundsMovedMark {
  readonly path: string;

  constructor(dbDir: string) {
    this.path = resolve(dbDir, ROUNDS_MOVED_FILE);
  }

  /** Нет — `undefined`; не читается — исключение: не сказать, был ли перенос. */
  async read(): Promise<RoundsMoved | undefined> {
    const raw = await new JsonFile(this.path).read().catch(() => null);
    if (raw === undefined) return undefined;
    const parsed = v.safeParse(RoundsMoved, raw);
    if (parsed.success) return parsed.output;
    throw new Error(`отметка о переносе не читается: ${this.path}`);
  }

  /**
   * Миг переноса. В production без отметки — исключение, а не «не переносили»:
   * приняв перенесённые круги за новые, школа написала бы о них людям. Вне
   * production отметки обычно нет: миры прежних записей в polis не переносили.
   */
  async movedAt(mode: AppMode): Promise<number | undefined> {
    const moved = await this.read();
    if (moved || mode !== 'production') return moved?.at;
    throw new Error(`нет отметки о переносе отзывов и анкет: ${this.path}`);
  }

  /** Стоит — исключение: второй миг спрятал бы круги между ними. */
  async place(moved: RoundsMoved): Promise<void> {
    if (existsSync(this.path)) {
      throw new Error(`отметка о переносе уже стоит: ${this.path}`);
    }
    await new JsonFile(this.path).write(moved);
  }

  async remove(): Promise<void> {
    await rm(this.path);
  }
}
