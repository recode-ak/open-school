import { resolve } from 'node:path';
import { RoundsMovedMark } from '@o-scl/assembly';
import { QuestionnairesModuleDef } from '@o-scl/domain/questionnaires/contract';
import { Trace } from 'dmg-core/app';
import { PolisLink } from '../polis-link';
import { TerminalIo } from '../terminal-io';
import { RehearsalCallLine } from './call-line';
import { CopyDir, LIVE_DIRS } from './copy-dir';
import type { TrialPlace, TrialPorts } from './rehearsal.types';

/**
 * Шаг репетиции, который пишет в пробный polis: `<копия data> --polis <адрес>`.
 * Предохранители — до первого обращения к polis: только копия школы с отметкой
 * о переносе в этот самый пробный polis.
 */
export class TrialStep {
  constructor(
    /** Подсказка: команда и что она делает. */
    private readonly usage: string,
    /** Первые слова отказа: чего не случилось. */
    private readonly nothing: string,
    private readonly ports: TrialPorts,
  ) {}

  static terminalPorts(): TrialPorts {
    return {
      io: new TerminalIo(),
      polis: (url) =>
        new PolisLink(url, QuestionnairesModuleDef, 'rehearsal').call,
      live: LIVE_DIRS,
    };
  }

  /** Свой у каждого вызова: второй с тем же номером polis примет за повтор. */
  static trace(): Trace {
    return Trace.fromRequest({
      requestId: crypto.randomUUID(),
      channel: { name: 'cli' },
    });
  }

  /** Код выхода; `act` зовут, только если место годится. */
  async run(
    args: readonly string[],
    act: (place: TrialPlace) => Promise<number>,
  ): Promise<number> {
    const { io, live, polis } = this.ports;
    const [copy = '', flag, polisUrl = '', ...rest] = args;
    const isClear = copy && flag === '--polis' && rest.length === 0;
    if (!isClear || !RehearsalCallLine.isTrial(polisUrl)) {
      io.error(this.usage);
      return 2;
    }
    try {
      const path = resolve(copy);
      const refusal =
        new CopyDir(path, live).refusal() ??
        (await TrialStep.markRefusal(path, polisUrl));
      if (refusal === undefined) {
        return await act({ path, polisUrl, call: polis(polisUrl) });
      }
      io.error(`${this.nothing}: ${refusal}`);
    } catch (error) {
      io.error(error instanceof Error ? error.message : String(error));
    }
    return 1;
  }

  /** Отметка называет polis, в который перенесли эту копию: другой не трогаем. */
  private static async markRefusal(
    path: string,
    polisUrl: string,
  ): Promise<string | undefined> {
    const moved = await new RoundsMovedMark(path).read();
    if (!moved) return 'Отметки о переносе нет, начать с переноса и mark';
    return moved.polisUrl === polisUrl
      ? undefined
      : `Переносили в другой polis: ${moved.polisUrl}`;
  }
}
