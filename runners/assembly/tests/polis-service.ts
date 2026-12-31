import { Caller } from 'dmg-core';
import {
  ApiApp,
  type AppContext,
  type Clock,
  CommandEndpoint,
} from 'dmg-core/app';
import { testAppContext } from 'dmg-core/testing';
import {
  type CompanyExample,
  closeDueRounds,
  polis as polisModule,
  projects as projectsModule,
  questionnaires as questionnairesModule,
  reports as reportsModule,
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

/** Обращение глазами отказа: операция, чей полис и от чьего имени. */
export type PolisCall = {
  readonly uc: string;
  readonly polisId?: string;
  readonly by?: string;
};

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

  /** Круги, которые polis отдаёт перенесёнными: путём `openRound` их не завести. */
  readonly imported = new Set<string>();

  private cut: PolisBreak | undefined;
  private failing: ((call: PolisCall) => boolean) | undefined;
  private losing: ((call: PolisCall) => boolean) | undefined;
  private refusal: string | undefined;
  private held: (PolisHold & { pause(): Promise<void> }) | undefined;
  private readonly server: Bun.Server<undefined>;
  private readonly memory: Parameters<typeof closeDueRounds>[0];

  constructor(companies: readonly CompanyExample[], clock: Clock) {
    const app: AppContext = { ...testAppContext().app, clock };
    const source = { app: 'open-school', companies };
    this.memory = source;
    const modules = [
      polisModule(source),
      projectsModule(source),
      reportsModule(source),
      questionnairesModule(source),
    ];
    const endpoint = new CommandEndpoint(
      new ApiApp(app, modules),
      modules.map(({ def }) => def),
      app.logger,
    );
    this.server = Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      fetch: async (request) =>
        this.marked(await this.answer(request, endpoint)),
    });
  }

  get source() {
    return { url: this.server.url.origin, app: 'open-school' };
  }

  /** Закрыть круги, чей срок вышел: у живого polis это делает его задание. */
  closeDue(): Promise<void> {
    return closeDueRounds(this.memory);
  }

  /** Сломать со следующего обращения или позже; счёт обращений — заново. */
  break(cut: PolisBreak): void {
    this.calls = 0;
    this.cut = cut;
  }

  /** Падать (500) на подходящих обращениях, на остальные отвечать. */
  fail(when: (call: PolisCall) => boolean): void {
    this.calls = 0;
    this.failing = when;
    this.refusal = undefined;
  }

  /** Подходящие обращения выполнить, а ответ потерять. */
  lose(when: (call: PolisCall) => boolean): void {
    this.calls = 0;
    this.losing = when;
  }

  /**
   * Отказывать кодом `code` на подходящих обращениях — как polis новее школы:
   * в её договоре такого отказа нет.
   */
  refuse(when: (call: PolisCall) => boolean, code: string): void {
    this.fail(when);
    this.refusal = code;
  }

  /** Починить; счёт обращений — заново. */
  restore(): void {
    this.calls = 0;
    this.cut = undefined;
    this.failing = undefined;
    this.losing = undefined;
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
    if (await this.matches(this.losing, request)) {
      await endpoint.handle(request);
      return new Response('обрыв', { status: 502 });
    }
    if (await this.matches(this.failing, request)) {
      return this.refusal === undefined
        ? new Response('сбой', { status: 500 })
        : PolisService.refused(this.refusal);
    }
    if (cut === undefined || calls < cut.call) return endpoint.handle(request);
    if (cut.lost && calls === cut.call) await endpoint.handle(request);
    return new Response('обрыв', { status: 502 });
  }

  /** Ответ `listRoundProgress` с пометкой `imported` у кругов набора. */
  private async marked(response: Response): Promise<Response> {
    if (this.imported.size === 0 || !response.ok) return response;
    const body = (await response.json()) as {
      value?: { items?: { roundId: string; imported?: boolean }[] };
    };
    for (const round of body.value?.items ?? []) {
      if (this.imported.has(round.roundId)) round.imported = true;
    }
    return Response.json(body, { status: response.status });
  }

  /** Отказ, каким его пишет в ответ вход команд. */
  private static refused(code: string): Response {
    const error = { code, kind: 'conflict' };
    return Response.json({ ok: false, error }, { status: 409 });
  }

  private async matches(
    when: ((call: PolisCall) => boolean) | undefined,
    request: Request,
  ): Promise<boolean> {
    if (when === undefined) return false;
    const body: { uc: string; input: { polisId?: string } } = JSON.parse(
      await request.clone().text(),
    );
    const caller = JSON.parse(
      decodeURIComponent(request.headers.get('dmg-caller') ?? ''),
    );
    return when({
      uc: body.uc,
      polisId: body.input.polisId,
      by: Caller.fromJSON(caller).subject()?.uuid,
    });
  }
}
