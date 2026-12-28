import {
  GetParticipantsUcDef,
  PolisErrors,
} from '@o-scl/domain/polis/contract';
import type { StreamParticipant } from '@o-scl/domain/stream';
import { CoreErrors, SystemCaller } from 'dmg-core';
import { type ModuleFacades, Trace } from 'dmg-core/app';
import { DerivedPolisIds } from './derived-polis-ids';
import { PolisUnavailable } from './polis-unavailable';

const NAME = 'streamPolisReader';

/**
 * Участники потоков из polis — вторая половина записи студента. Репозиторий
 * читает и вне операций, поэтому спрашивает от имени самого приложения, а не
 * через `this.call`. Поток, которого polis ещё не знает, — без участников;
 * любой другой отказ — исключение: половина записи хуже её отсутствия.
 */
export class StreamPolisReader {
  constructor(
    private readonly facades: ModuleFacades,
    private readonly schoolPolisId: string,
  ) {}

  /** По id потока; каждый поток спрашивается один раз. */
  async participants(
    streamIds: Iterable<string>,
  ): Promise<ReadonlyMap<string, readonly StreamParticipant[]>> {
    const trace = Trace.forJob({ name: NAME });
    const read = [...new Set(streamIds)].map(
      async (id) => [id, await this.ofStream(id, trace)] as const,
    );
    return new Map(await Promise.all(read));
  }

  private async ofStream(
    streamId: string,
    trace: Trace,
  ): Promise<readonly StreamParticipant[]> {
    const { polisId } = new DerivedPolisIds(this.schoolPolisId, streamId);
    const res = await this.facades.call(
      GetParticipantsUcDef,
      { polisId },
      new SystemCaller({ kind: 'app', module: 'stream', name: NAME }),
      trace,
    );
    if (res.ok) return res.value.participants;
    if (res.error.code === PolisErrors.NOT_FOUND.code) return [];
    if (res.error.code === CoreErrors.SERVICE_UNAVAILABLE.code) {
      throw new PolisUnavailable('polis');
    }
    throw new Error(`Участники потока ${streamId}: ${res.error.code}`);
  }
}
