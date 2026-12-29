import type { StreamAr } from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import type { StreamDeps } from '../stream.module';

/**
 * Потоки, где могли заниматься с этого момента: идущие и завершённые не раньше
 * него. Завершённый можно в тот же день убрать в архив — день от этого не
 * пропадает.
 */
export class StudiedStreams {
  constructor(private readonly streams: StreamDeps['streams']) {}

  async since(at: Timestamp): Promise<StreamAr[]> {
    const running = await this.streams.findAll({ status: 'active' });
    const completed = await this.streams.findAll({ status: 'completed' });
    const archived = await this.streams.findAll({ status: 'archived' });
    return [
      ...running,
      ...[...completed, ...archived].filter(
        (it) => (it.view().completedAt ?? 0) >= at,
      ),
    ];
  }
}
