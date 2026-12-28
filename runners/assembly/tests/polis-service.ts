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
 * Задержка обращения `call` (с 1): `done` — polis его уже выполнил и держит
 * ответ, иначе — ещё не брался. Так между двумя шагами одного действия
 * помещается другое.
 */
export type PolisHold = { readonly call: number; readonly done: boolean };

/** Задержанное обращение: дождаться его и отпустить. */
export type HeldCall = {
  readonly reached: Promise<void>;
  readonly release: () => void;
};

/**
 * polis отдельным приложением на своём порту — как живой: школа ходит к нему
 * по HTTP, поэтому обрыв бывает и до действия, и после него. Права, дни и
 * порядок проверяет сам polis из `open-polis`. Адрес — только этой машины.
 */
export class PolisService {
  /** Обращений с последнего `restore()`. */
  calls = 0;

  private cut: PolisBreak | undefined;
  private held: (PolisHold & { pause(): Promise<void> }) | undefined;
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

  /** Задержать одно обращение, считая со следующего; счёт — заново. */
  hold(hold: PolisHold): HeldCall {
    const reached = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();
    this.calls = 0;
    this.held = {
      ...hold,
      pause: () => {
        reached.resolve();
        return released.promise;
      },
    };
    return { reached: reached.promise, release: released.resolve };
  }

  /** Задержка, до которой дело не дошло, больше не ждёт. */
  release(): void {
    this.held = undefined;
  }

  async stop(): Promise<void> {
    await this.server.stop(true);
  }

  private async answer(
    request: Request,
    endpoint: CommandEndpoint,
  ): Promise<Response> {
    this.calls++;
    const { cut, held, calls } = this;
    if (held?.call === calls) {
      this.held = undefined;
      if (!held.done) await held.pause();
      const response = await endpoint.handle(request);
      if (held.done) await held.pause();
      return response;
    }
    if (cut === undefined || calls < cut.call) return endpoint.handle(request);
    if (cut.lost && calls === cut.call) await endpoint.handle(request);
    return new Response('обрыв', { status: 502 });
  }
}
