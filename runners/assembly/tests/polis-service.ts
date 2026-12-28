import {
  ApiApp,
  type AppContext,
  type Clock,
  CommandEndpoint,
} from 'dmg-core/app';
import { testAppContext } from 'dmg-core/testing';
import {
  type CompanyExample,
  polis as polisModule,
  projects as projectsModule,
} from 'open-polis/connect';

/**
 * Обрыв с обращения `call` (с 1) и дальше: `lost` — само это обращение polis
 * выполнил, а ответ до школы не дошёл.
 */
export type PolisBreak = { readonly call: number; readonly lost: boolean };

/**
 * polis отдельным приложением на своём порту — как живой: школа ходит к нему
 * по HTTP, поэтому обрыв бывает и до действия, и после него. Права, дни и
 * порядок проверяет сам polis из `open-polis`. Адрес — только этой машины.
 */
export class PolisService {
  /** Обращений с последнего `restore()`. */
  calls = 0;

  private cut: PolisBreak | undefined;
  private readonly server: Bun.Server<undefined>;

  constructor(companies: readonly CompanyExample[], clock: Clock) {
    const app: AppContext = { ...testAppContext().app, clock };
    const source = { app: 'open-school', companies };
    const modules = [polisModule(source), projectsModule(source)];
    const endpoint = new CommandEndpoint(
      new ApiApp(app, modules),
      modules.map(({ def }) => def),
      app.logger,
    );
    this.server = Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      fetch: (request) => this.answer(request, endpoint),
    });
  }

  get source() {
    return { url: this.server.url.origin, app: 'open-school' };
  }

  /** Сломать со следующего обращения или позже; счёт обращений — заново. */
  break(cut: PolisBreak): void {
    this.calls = 0;
    this.cut = cut;
  }

  /** Починить; счёт обращений — заново. */
  restore(): void {
    this.calls = 0;
    this.cut = undefined;
  }

  async stop(): Promise<void> {
    await this.server.stop(true);
  }

  private async answer(
    request: Request,
    endpoint: CommandEndpoint,
  ): Promise<Response> {
    this.calls++;
    const { cut, calls } = this;
    if (cut === undefined || calls < cut.call) return endpoint.handle(request);
    if (cut.lost && calls === cut.call) await endpoint.handle(request);
    return new Response('обрыв', { status: 502 });
  }
}
