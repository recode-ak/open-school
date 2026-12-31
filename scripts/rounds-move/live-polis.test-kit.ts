import { join } from 'node:path';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import { testUuid } from 'dmg-core/testing';
import { person } from 'open-users/connect';
import {
  type MoveReport,
  moveRounds,
  type UndoReport,
  undoMove,
} from '../../node_modules/open-polis/backend/questionnaires/src/from-school';
import { LiveService } from '../../node_modules/open-polis/connect/src/live-service.fixture';

/**
 * Срок теста с настоящим polis: его база пишет с `fsync`, и тест стоит, пока
 * диск занят другим. Обычно это доли секунды, при установке пакетов рядом один
 * тест ждал 22 с, под нарочной нагрузкой — 54 с.
 */
export const LIVE_POLIS_TIMEOUT_MS = 120_000;

/**
 * Настоящий polis на своём каталоге: перенос пишет его же скрипт, а школа
 * ходит к нему по HTTP. Полисы ведёт школа: новый круг и его задачи polis примет.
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
    const leaderId = testUuid('ведёт полис');
    const leader = person({ uuid: leaderId, name: 'Вера', telegramId: 1 });
    const service = new LiveService(dir, { people: [leader] });
    const about = { name: 'Школа', leaderId, basis: 'Пример' };
    const made = { ...about, ownerApp: SCHOOL_APP };
    await service.act(leaderId, 'registerPolis', made);
    const file = Bun.file(join(dir, 'polis.polis.json'));
    const [row] = await file.json();
    const rows = polisIds.map((uuid) => ({ ...row, uuid }));
    await file.write(JSON.stringify(rows));
    return new LivePolis(dir, service);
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

  /** Часы сервиса стоят на месте: без этого они раньше всех записей образца. */
  setNow(at: number): void {
    this.service.setNow(at);
  }

  stop(): Promise<void> {
    return this.service.down();
  }
}
