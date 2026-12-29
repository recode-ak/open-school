/** Где оборвать: до polis вызов не дошёл или polis исполнил, а ответ пропал. */
type CutSide = 'request' | 'answer';

type Cut = {
  readonly operation: string;
  readonly side: CutSide;
  readonly then: () => Promise<void>;
};

/** Ответ верный по протоколу, а вида, какого школа не ждёт. */
const FOREIGN = { ok: true, value: {} };

/**
 * Дверь между ботом и polis: пропускает всё как есть, а по просьбе обрывает
 * названный вызов. Поймать миг между «начато» у школы и ответом polis снаружи
 * иначе нельзя: он длится миллисекунды.
 */
export class PolisGate {
  private target = '';
  private readonly planned = new Set<Cut>();
  private isForeign = false;
  private readonly server: Bun.Server<undefined>;

  constructor() {
    this.server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      idleTimeout: 60,
      fetch: (req) => this.pass(req),
    });
  }

  get url(): string {
    return `http://127.0.0.1:${this.server.port}`;
  }

  /** Где polis на самом деле. */
  lead(url: string): void {
    this.target = url;
  }

  /**
   * Обрывает следующий вызов `operation`; `then` — что случилось с polis в этот
   * миг. Разные операции ждут своих обрывов разом. Возвращает вопрос «уже
   * оборвано?».
   */
  cut(
    operation: string,
    side: CutSide,
    then: () => Promise<void>,
  ): () => boolean {
    const planned = { operation, side, then };
    this.planned.add(planned);
    return () => !this.planned.has(planned);
  }

  /** С этого мига polis отвечает, как чужая сборка. */
  spoil(): void {
    this.isForeign = true;
  }

  stop(): void {
    void this.server.stop(true);
  }

  private async pass(req: Request): Promise<Response> {
    const body = await req.text();
    const cut = [...this.planned].find((it) =>
      PolisGate.asks(body, it.operation),
    );
    if (cut !== undefined) this.planned.delete(cut);
    if (cut?.side === 'request') return this.broken(cut);
    const { pathname, search } = new URL(req.url);
    let answer: Response;
    try {
      const res = await fetch(`${this.target}${pathname}${search}`, {
        method: req.method,
        headers: req.headers,
        redirect: 'manual',
        keepalive: false,
        ...(body !== '' && { body }),
      });
      answer = new Response(await res.arrayBuffer(), {
        status: res.status,
        headers: { 'content-type': res.headers.get('content-type') ?? '' },
      });
    } catch {
      return PolisGate.silence();
    }
    if (cut !== undefined) return this.broken(cut);
    return this.isForeign ? Response.json(FOREIGN) : answer;
  }

  private async broken({ then }: Cut): Promise<Response> {
    await then();
    return PolisGate.silence();
  }

  /** Без тела: для школы это то же «ответа нет», что и закрытый порт. */
  private static silence(): Response {
    return new Response(null, { status: 502 });
  }

  private static asks(body: string, operation: string): boolean {
    try {
      return (JSON.parse(body) as { uc?: string }).uc === operation;
    } catch {
      return false;
    }
  }
}
