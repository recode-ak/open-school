import type { WorldService } from './full-world.types';

/** Что нужно от процесса, чтобы вести его среди живых. */
export type ServiceProcess = {
  /** Вышел сам: код; остановлен через `stop` — молчит. */
  died(): Promise<number>;
  stop(signal?: 'SIGTERM' | 'SIGKILL'): Promise<number>;
};

/** Живые сервисы мира: кто поднят и кого сейчас перезапускают. */
export class LiveServices<P extends ServiceProcess> {
  private readonly live = new Map<WorldService, P>();
  private readonly restarts = new Set<WorldService>();

  /** `onDeath` — сервис вышел сам. */
  constructor(
    private readonly onDeath: (
      name: WorldService,
      process: P,
      code: number,
    ) => void,
  ) {}

  /** Ставит поднятый процесс на место; прежний, выйдя позже, его не сотрёт. */
  put(name: WorldService, process: P): void {
    this.live.set(name, process);
    void process.died().then((code) => {
      if (this.live.get(name) === process) this.live.delete(name);
      this.onDeath(name, process, code);
    });
  }

  all(): readonly P[] {
    return [...this.live.values()];
  }

  /** Останавливает сервис: код выхода; не поднят — `undefined`. */
  async stop(
    name: WorldService,
    signal?: 'SIGTERM' | 'SIGKILL',
  ): Promise<number | undefined> {
    const process = this.live.get(name);
    this.live.delete(name);
    return process?.stop(signal);
  }

  /** Второй перезапуск того же сервиса внахлёст — отказ: порт у них один. */
  async restarting(
    name: WorldService,
    restart: () => Promise<void>,
  ): Promise<void> {
    if (this.restarts.has(name)) {
      throw new Error(
        `${name} уже перезапускают: дождись «снова поднят» и повтори`,
      );
    }
    this.restarts.add(name);
    try {
      await restart();
    } finally {
      this.restarts.delete(name);
    }
  }
}
