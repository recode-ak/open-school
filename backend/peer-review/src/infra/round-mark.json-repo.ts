import {
  RoundMarkAr,
  RoundMarkArDef,
  type RoundMarkState,
} from '@o-scl/domain/peer-review';
import { JsonFile, VersionedRepository } from 'dmg-core/app';
import * as v from 'valibot';
import type { RoundMarkRepo } from '../round-mark/round-mark.repo';

const Rows = v.array(RoundMarkArDef.state);

/**
 * Отметки о кругах в JSON-файле: массив снапшотов. Файла нет — отметок ещё не
 * было. Запись — под замком: чтение → сверка версии → запись атомарны в процессе.
 */
export class RoundMarkJsonRepo
  extends VersionedRepository<RoundMarkAr>
  implements RoundMarkRepo
{
  readonly aggregate = RoundMarkArDef;
  private readonly file: JsonFile;

  constructor(filePath: string) {
    super();
    this.file = new JsonFile(filePath);
  }

  async findById(roundId: string): Promise<RoundMarkAr | undefined> {
    const row = await this.stored(roundId);
    return row && RoundMarkAr.restore(row);
  }

  async findUntold(): Promise<RoundMarkAr[]> {
    return (await this.rows())
      .filter(({ toldAt }) => toldAt === undefined)
      .map((row) => RoundMarkAr.restore(row));
  }

  async findWaiting(): Promise<RoundMarkAr[]> {
    return (await this.rows())
      .filter(({ waiting }) => waiting !== undefined)
      .map((row) => RoundMarkAr.restore(row));
  }

  protected async stored(uuid: string): Promise<RoundMarkState | undefined> {
    return (await this.rows()).find((r) => r.uuid === uuid);
  }

  protected async write(ar: RoundMarkAr): Promise<void> {
    const next = (await this.rows()).filter((r) => r.uuid !== ar.uuid);
    next.push(ar.snapshot());
    await this.file.write(next);
  }

  private async rows(): Promise<RoundMarkState[]> {
    const raw = await this.file.read();
    return raw === undefined ? [] : v.parse(Rows, raw);
  }
}
