import type { StreamTopicsPort as Port } from '@o-scl/assembly';
import { err } from 'dmg-core';

/**
 * Порт тем потоков тестового приложения: слот приложения привязан к нему один
 * раз, а каждая сборка бота на этом приложении (перезапуск мира,
 * повторные сборки одного теста) меняет цель пересылки через `bind`. Слот
 * повторную привязку не терпит — в проде она дефект; в тесте повтор — норма.
 * Цели нет — отказ `rejected`, как у непривязанного слота.
 */
export class ForwardedStreamTopics implements Port {
  private target: Port | undefined;

  /** Заменить цель пересылки: последняя собранная сборка бота. */
  bind(port: Port): void {
    this.target = port;
  }

  async create(title: string): ReturnType<Port['create']> {
    return this.target?.create(title) ?? err({ reason: 'rejected' as const });
  }

  async rename(topic: string, title: string): ReturnType<Port['rename']> {
    return (
      this.target?.rename(topic, title) ?? err({ reason: 'rejected' as const })
    );
  }

  async remove(topic: string): ReturnType<Port['remove']> {
    return this.target?.remove(topic) ?? err({ reason: 'rejected' as const });
  }
}
