import type { PolisModuleDef } from '@o-scl/domain/polis/contract';
import {
  type AppTaskSync,
  ProjectsModuleDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';

type AnyPolisModule = typeof ProjectsModuleDef | typeof PolisModuleDef;

/**
 * Стоит между школой и polis, пока считают перенос: чтения пропускает, а сверку
 * задач записывает и отвечает «всё уже так». Остальные команды не пропускает —
 * план не пишет ни во что. Адрес — только этой машины.
 *
 * @see ./polis-recorder.test.ts
 */
export class PolisRecorder {
  /** Записанные сверки, по порядку. */
  readonly syncs: AppTaskSync[] = [];
  /** Команды, которые не прошли: имя модуля и операции. */
  readonly refused: string[] = [];
  private readonly server: Bun.Server<undefined>;

  constructor(
    private readonly polisUrl: string,
    /** Модули, чьи чтения пропускать. */
    private readonly modules: readonly AnyPolisModule[],
  ) {
    this.server = Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      fetch: (request) => this.answer(request),
    });
  }

  get url(): string {
    return this.server.url.origin;
  }

  async stop(): Promise<void> {
    await this.server.stop(true);
  }

  private async answer(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const body = await request.text();
    const { uc, input }: { uc: string; input: AppTaskSync } = JSON.parse(body);
    const module = pathname.split('/').at(-1);
    if (module === ProjectsModuleDef.name && uc === SyncAppTasksUcDef.name) {
      this.syncs.push(input);
      const value = { opened: 0, closed: 0, refused: [] };
      return Response.json({ ok: true, value });
    }
    if (!this.isRead(module, uc)) {
      this.refused.push(`${module}.${uc}`);
      return new Response('план в polis не пишет', { status: 500 });
    }
    const headers = new Headers(request.headers);
    for (const name of ['host', 'content-length']) headers.delete(name);
    const res = await fetch(`${this.polisUrl}${pathname}`, {
      method: 'POST',
      headers,
      body,
    });
    return new Response(await res.text(), {
      status: res.status,
      headers: { 'content-type': 'application/json' },
    });
  }

  private isRead(module: string | undefined, uc: string): boolean {
    const def = this.modules.find(({ name }) => name === module);
    const found = def?.useCases.find(({ name }) => name === uc);
    return found?.type === 'query';
  }
}
