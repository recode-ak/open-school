/** `bun run` передаёт Ctrl+C ещё раз сам: повтор сразу — та же просьба. */
const ECHO_MS = 1000;

/** Просьба остановиться: Ctrl+C в терминале или SIGTERM. */
export class Interruption extends Error {
  constructor() {
    super('Остановлено по Ctrl+C');
  }

  /**
   * Сигнал, который взводит первая просьба. Вторая — уборки не ждать: выход
   * сразу, процессы мира погаснут сами вслед за родителем.
   */
  static listen(): AbortSignal {
    const controller = new AbortController();
    let asked = 0;
    const ask = () => {
      if (!controller.signal.aborted) {
        asked = performance.now();
        controller.abort(new Interruption());
      } else if (performance.now() - asked > ECHO_MS) {
        process.exit(130);
      }
    };
    process.on('SIGINT', ask);
    process.on('SIGTERM', ask);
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
