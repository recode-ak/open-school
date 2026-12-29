// Проба: процесс со строками вывода и явным окружением, `cwd` — временный.
import { readFileSync } from 'node:fs';

export async function eventually<T>(
  what: string,
  probe: () => T | undefined | false | Promise<T | undefined | false>,
  ms = 20_000,
): Promise<T> {
  const deadline = performance.now() + ms;
  for (;;) {
    const found = await probe();
    if (found) return found;
    if (performance.now() > deadline) throw new Error(`не дождались: ${what}`);
    await Bun.sleep(30);
  }
}

export class Child {
  readonly lines: string[] = [];
  private readonly proc: Bun.Subprocess<'ignore', 'pipe', 'pipe'>;

  constructor(
    readonly name: string,
    command: readonly string[],
    spec: { cwd: string; env: Record<string, string> },
  ) {
    this.proc = Bun.spawn([process.execPath, ...command], {
      ...spec,
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
    });
    void this.collect(this.proc.stdout);
    void this.collect(this.proc.stderr);
  }

  /** Первое совпадение в выводе; процесс вышел — ошибка с хвостом лога. */
  said(pattern: RegExp, ms?: number): Promise<RegExpExecArray> {
    return eventually(
      `${this.name}: ${pattern}`,
      () => {
        const found = pattern.exec(this.lines.join('\n'));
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

  /** Код выхода, когда выйдет сам. */
  get stopped(): Promise<number> {
    return this.proc.exited;
  }

  tail(count = 15): string {
    return this.lines.slice(-count).join('\n');
  }

  /** Ждёт, пока процесс `ms` ничего не напишет. */
  async quiet(ms = 1500): Promise<void> {
    for (let seen = -1; seen !== this.lines.length; ) {
      seen = this.lines.length;
      await Bun.sleep(ms);
    }
  }

  /** Пик памяти процесса, МБ. */
  peakMb(): number {
    const status = readFileSync(`/proc/${this.proc.pid}/status`, 'utf8');
    return Math.round(Number(/VmHWM:\s+(\d+)/.exec(status)?.[1] ?? 0) / 1024);
  }

  async stop(signal: 'SIGTERM' | 'SIGKILL' = 'SIGTERM'): Promise<number> {
    this.proc.kill(signal);
    return this.proc.exited;
  }

  private async collect(stream: ReadableStream<Uint8Array>): Promise<void> {
    const decoder = new TextDecoder();
    let rest = '';
    for await (const chunk of stream) {
      const parts = (rest + decoder.decode(chunk, { stream: true })).split(
        '\n',
      );
      rest = parts.pop() ?? '';
      this.lines.push(...parts);
    }
  }
}
