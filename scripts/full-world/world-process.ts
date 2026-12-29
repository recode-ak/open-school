import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Spec = {
  readonly name: string;
  readonly command: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly cwd: string;
  /** Не закрывать сеть; без него наружу процессу хода нет. */
  readonly isOnline?: boolean;
};

const NO_NETWORK = {
  HTTPS_PROXY: 'http://127.0.0.1:9',
  HTTP_PROXY: 'http://127.0.0.1:9',
  NO_PROXY: '127.0.0.1',
};

/** Сколько строк лога держать: живой мир работает часами. */
const KEPT = 5000;
/** Токен бота в тексте ошибок Telegram: в лог прогона он не попадает. */
const TOKEN = /\b\d{6,}:[\w-]{20,}/g;
/** Дольше остановки бота (`SHUTDOWN_DEADLINE_MS`): не вышел сам — SIGKILL. */
const STOP_MS = 15_000;

/**
 * Процесс мира: явное окружение, пустой `cwd` (`.env` проекта не подхватится),
 * закрытая сеть и строки вывода. В своей группе: Ctrl+C получает только
 * запустивший и гасит их по порядку; умер он — выходят сами.
 */
export class WorldProcess {
  readonly name: string;
  private readonly lines: string[] = [];
  private written = 0;
  private readonly proc: Bun.Subprocess<'ignore', 'pipe', 'pipe'>;
  private stopping = false;

  constructor(spec: Spec) {
    this.name = spec.name;
    mkdirSync(spec.cwd, { recursive: true });
    const orphan = ['--preload', join(import.meta.dir, 'orphan.preload.ts')];
    this.proc = Bun.spawn([process.execPath, ...orphan, ...spec.command], {
      cwd: spec.cwd,
      env: {
        ...(spec.isOnline ? {} : NO_NETWORK),
        WORLD_PARENT: String(process.pid),
        ...spec.env,
      },
      detached: true,
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
    });
    void this.collect(this.proc.stdout);
    void this.collect(this.proc.stderr);
  }

  /** Ждёт, пока `probe` не даст значение; срок вышел — ошибка с `what`. */
  static async until<T>(
    what: () => string,
    probe: () => T | undefined | false | Promise<T | undefined | false>,
    ms = 20_000,
  ): Promise<T> {
    const deadline = performance.now() + ms;
    for (;;) {
      const found = await probe();
      if (found) return found;
      if (performance.now() > deadline) {
        throw new Error(`не дождались: ${what()}`);
      }
      await Bun.sleep(30);
    }
  }

  /** Первое совпадение в выводе; процесс вышел — ошибка с хвостом лога. */
  said(pattern: RegExp, ms?: number): Promise<RegExpExecArray> {
    return WorldProcess.until(
      () => `${this.name}: ${pattern}\n${this.tail()}`,
      () => {
        const found = pattern.exec(this.text());
        if (!found && this.proc.exitCode !== null) {
          throw new Error(
            `${this.name}: вышел, код ${this.proc.exitCode}\n${this.tail()}`,
          );
        }
        return found ?? undefined;
      },
      ms,
    );
  }

  /** Вышел сам или убит не нами: код выхода; остановлен через `stop` — молчит. */
  async died(): Promise<number> {
    const code = await this.proc.exited;
    return this.stopping ? new Promise(() => {}) : code;
  }

  get pid(): number {
    return this.proc.pid;
  }

  get exited(): Promise<number> {
    return this.proc.exited;
  }

  /** Ждёт, пока процесс `ms` ничего не напишет. */
  async quiet(ms = 1500): Promise<void> {
    for (let seen = -1; seen !== this.written; ) {
      seen = this.written;
      await Bun.sleep(ms);
    }
  }

  text(): string {
    return this.lines.join('\n');
  }

  tail(count = 20): string {
    return this.lines.slice(-count).join('\n');
  }

  /** Строки с предупреждениями и ошибками. */
  troubles(): string[] {
    return this.lines.filter((it) => /\[?(warn|error)\]?\b/i.test(it));
  }

  /** Пик памяти, МБ; процесса или `/proc` нет — `0`. */
  peakMb(): number {
    try {
      const status = readFileSync(`/proc/${this.proc.pid}/status`, 'utf8');
      return Math.round(Number(/VmHWM:\s+(\d+)/.exec(status)?.[1] ?? 0) / 1024);
    } catch {
      return 0;
    }
  }

  /** Останавливает, как pm2: SIGTERM, а кто не вышел в срок — SIGKILL. */
  async stop(): Promise<number> {
    this.stopping = true;
    this.proc.kill('SIGTERM');
    const timer = setTimeout(() => this.proc.kill('SIGKILL'), STOP_MS);
    try {
      return await this.proc.exited;
    } finally {
      clearTimeout(timer);
    }
  }

  private async collect(stream: ReadableStream<Uint8Array>): Promise<void> {
    const decoder = new TextDecoder();
    let rest = '';
    for await (const chunk of stream) {
      const parts = (rest + decoder.decode(chunk, { stream: true })).split(
        '\n',
      );
      rest = parts.pop() ?? '';
      this.written += parts.length;
      this.lines.push(...parts.map((it) => it.replace(TOKEN, '<токен>')));
      if (this.lines.length > KEPT) this.lines.splice(0, 1000);
    }
  }
}
