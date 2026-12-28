import {
  GetParticipantsUcDef,
  ListPersonParticipationsUcDef,
  ListPolisesUcDef,
  PolisErrors,
} from '@o-scl/domain/polis/contract';
import type { StreamParticipant, StreamPolis } from '@o-scl/domain/stream';
import { CoreErrors, type DomainError, SystemCaller } from 'dmg-core';
import { type ModuleFacades, ServiceUnavailable, Trace } from 'dmg-core/app';
import { DerivedPolisIds } from './derived-polis-ids';
import { UnknownRefusal } from './unknown-refusal';

const NAME = 'streamPolisReader';

/**
 * Вторые половины из polis: полисы — потокам, участники — записям студентов.
 * Репозиторий читает и вне операций, поэтому спрашивает от имени самого
 * приложения, а не через `this.call`. Потока, которого polis ещё не знает, нет
 * в ответе, а участников у него нет; любой другой отказ — исключение: половина
 * записи хуже её отсутствия.
 */
export class StreamPolisReader {
  private readonly app = new SystemCaller({
    kind: 'app',
    module: 'stream',
    name: NAME,
  });

  constructor(
    private readonly facades: ModuleFacades,
    private readonly schoolPolisId: string,
  ) {}

  /** По id потока, одним обращением; спрашивать не о ком — ни одного. */
  async polises(
    streamIds: readonly string[],
  ): Promise<ReadonlyMap<string, StreamPolis>> {
    if (streamIds.length === 0) return new Map();
    const trace = Trace.forJob({ name: NAME });
    const { app } = this;
    const res = await this.facades.call(ListPolisesUcDef, {}, app, trace);
    if (!res.ok) return StreamPolisReader.fail('Полисы потоков', res.error);
    const known = new Map(res.value.map((it) => [it.polisId, it]));
    const found = new Map<string, StreamPolis>();
    for (const id of streamIds) {
      const polis = known.get(this.polisIdOf(id));
      if (polis !== undefined) found.set(id, polis);
    }
    return found;
  }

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

  /**
   * Участия одного человека по id потока, одним обращением; спрашивать не о
   * чем — ни одного. «Полиса нет» здесь — о полисе самой школы, а не о потоке:
   * это поломка, и она — исключение, как любой другой отказ.
   */
  async participations(
    personId: string,
    streamIds: readonly string[],
  ): Promise<ReadonlyMap<string, readonly StreamParticipant[]>> {
    if (streamIds.length === 0) return new Map();
    const res = await this.facades.call(
      ListPersonParticipationsUcDef,
      { personId, parentId: this.schoolPolisId },
      this.app,
      Trace.forJob({ name: NAME }),
    );
    if (!res.ok) return StreamPolisReader.fail('Участия человека', res.error);
    const known = new Map(
      res.value.map(({ polis, ...own }) => [polis.polisId, own]),
    );
    const found = new Map<string, readonly StreamParticipant[]>();
    for (const id of streamIds) {
      const own = known.get(this.polisIdOf(id));
      if (own !== undefined) found.set(id, [{ person: { personId }, ...own }]);
    }
    return found;
  }

  private async ofStream(
    streamId: string,
    trace: Trace,
  ): Promise<readonly StreamParticipant[]> {
    const res = await this.facades.call(
      GetParticipantsUcDef,
      { polisId: this.polisIdOf(streamId) },
      this.app,
      trace,
    );
    if (res.ok) return res.value.participants;
    const code = UnknownRefusal.codeOf(res.error);
    if (code === PolisErrors.NOT_FOUND.code) return [];
    return StreamPolisReader.fail(`Участники потока ${streamId}`, res.error);
  }

  private polisIdOf(streamId: string): string {
    return new DerivedPolisIds(this.schoolPolisId, streamId).polisId;
  }

  private static fail(what: string, error: DomainError): never {
    const { SERVICE_UNAVAILABLE } = CoreErrors;
    if (error.code !== SERVICE_UNAVAILABLE.code) {
      throw new Error(`${what}: ${UnknownRefusal.codeOf(error)}`);
    }
    const silent = SERVICE_UNAVAILABLE.restore(error.payload);
    throw new ServiceUnavailable(silent?.payload.service ?? 'polis');
  }
}
