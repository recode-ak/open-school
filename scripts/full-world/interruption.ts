/** Просьба остановиться: Ctrl+C в терминале или SIGTERM. */
export class Interruption extends Error {
  constructor() {
    super('Остановлено по Ctrl+C');
  }

  /** Сигнал, который взводит первая же просьба; повторные ничего не меняют. */
  static listen(): AbortSignal {
    const controller = new AbortController();
    for (const it of ['SIGINT', 'SIGTERM'] as const) {
      process.on(it, () => controller.abort(new Interruption()));
    }
    return controller.signal;
  }

  /** Ждёт просьбы и бросает её; не попросили — не кончается. */
  static async of(signal: AbortSignal): Promise<never> {
    signal.throwIfAborted();
    return new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
    });
  }
}
