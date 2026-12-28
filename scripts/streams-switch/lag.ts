import type { HalfFiles } from '@o-scl/be-stream';
import { LivePast } from '../polis-past/live-past';
import type { SwitchArgs, SwitchPorts } from './streams-switch.types';

/**
 * Догнал ли polis школу: по каждому потоку из `files` ему нечего ни дописать, ни
 * исправить — то же сравнение, которым живёт прежняя версия.
 */
export class PolisLag {
  constructor(
    private readonly dbDir: string,
    private readonly args: SwitchArgs,
    private readonly ports: SwitchPorts,
  ) {}

  async problems(files: HalfFiles): Promise<readonly string[]> {
    const { dbDir, ports } = this;
    const { polisUrl, schoolPolisId } = this.args;
    const input = { dbDir, polisUrl, schoolPolisId, files };
    const live = await LivePast.open(input, ports);
    const streams = live.past.list();
    const nameless = streams.filter(({ isRecorded }) => !isRecorded);
    if (nameless.length > 0) {
      return nameless.map(({ streamId }) => `${streamId}: номера нет`);
    }
    return (await live.rows(streams)).flatMap(({ about, plan }) => {
      const { steps, problems } = plan;
      if (steps.length === 0 && problems.length === 0) return [];
      const lag =
        steps.length > 0 ? [`polis отстал, шагов ${steps.length}`] : [];
      const why = [...lag, ...problems].join('; ');
      return [`${about.streamId}: ${why}`];
    });
  }
}
