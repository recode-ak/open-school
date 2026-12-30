import { join } from 'node:path';
import {
  type MoveReport,
  moveRounds,
  type UndoReport,
  undoMove,
} from '../../node_modules/open-polis/backend/questionnaires/src/from-school';
import { LiveService } from '../../node_modules/open-polis/connect/src/live-service.fixture';

/**
 * Настоящий polis на своём каталоге: перенос пишет его же скрипт, а школа
 * ходит к нему по HTTP. Из каталога полисов скрипту нужны только id.
 */
export class LivePolis {
  private constructor(
    private readonly dir: string,
    private readonly service: LiveService,
  ) {}

  static async start(
    dir: string,
    polisIds: readonly string[],
  ): Promise<LivePolis> {
    const rows = polisIds.map((uuid) => ({ uuid }));
    await Bun.write(join(dir, 'polis.polis.json'), JSON.stringify(rows));
    return new LivePolis(dir, new LiveService(dir, { people: [] }));
  }

  get url(): string {
    return this.service.url;
  }

  move(file: string): Promise<MoveReport> {
    return moveRounds(this.dir, file);
  }

  undo(): Promise<UndoReport> {
    return undoMove(this.dir);
  }

  stop(): Promise<void> {
    return this.service.down();
  }
}
