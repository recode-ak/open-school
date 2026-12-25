import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type AgentTokens, DeepSeekPrice } from '@o-scl/assembly';
import * as v from 'valibot';
import type { ProbeNetwork, ProbeSpend } from './live-probe.types';

/** Предел на все прогоны вместе, $. */
const LIMIT_USD = 1;

/**
 * Наибольший вывод, если `max_tokens` в запросе нет: с размышлением и без —
 * https://api-docs.deepseek.com/api/create-chat-completion, 2026-12-25.
 */
const OUTPUT = { enabled: 65_536, disabled: 8192 } as const;

const Line = v.object({ usd: v.pipe(v.number(), v.finite()) });
/** Поля тела, от которых зависит наибольший вывод. */
const Body = v.object({
  max_tokens: v.optional(v.number()),
  thinking: v.optional(v.object({ type: v.picklist(['enabled', 'disabled']) })),
});

const NOTHING: ProbeSpend = {
  tokens: { hit: 0, miss: 0, output: 0 },
  usd: 0,
  heldUsd: 0,
};

/**
 * Деньги пробы: ни одно обращение не уходит, пока его худшая цена не легла в
 * журнал и сумма журнала не осталась в пределе. Журнал только дописывается,
 * запись — раньше чтения: два прогона разом предела не обойдут. Не прочитан —
 * стоп: пустым журнал бывает только вместе с новым каталогом.
 */
export class ProbeBudget {
  /** Почему обращений больше не будет. */
  stopped: string | undefined;
  private readonly file: string;
  /** Запас последнего обращения и когда оно ушло. */
  private open: { readonly usd: number; readonly at: number } | undefined;
  private spend = NOTHING;

  constructor(
    dir: string,
    private readonly network: ProbeNetwork = (url, init) => fetch(url, init),
  ) {
    this.file = join(dir, 'spent.jsonl');
    mkdirSync(dirname(dir), { recursive: true });
    try {
      mkdirSync(dir, { mode: 0o700 });
    } catch {
      // Каталог уже был — был и журнал: его отсутствие увидит чтение.
      return;
    }
    this.write(0, 'начало');
  }

  /** `fetch` для модели: сверх предела бросает, не обращаясь к сети. */
  readonly fetch: ProbeNetwork = async (url, init) => {
    this.reserve(this.worst(String(init.body)));
    const response = await this.network(url, init);
    // Отказ до генерации не оплачивается; у прочих сбоев запас остаётся.
    if (response.status >= 400 && response.status < 500) this.close(0);
    return response;
  };

  /** Поставщик назвал расход последнего обращения. */
  settle(tokens: AgentTokens): void {
    if (this.open === undefined) return;
    // Час пика мог начаться или кончиться за время ответа.
    const usd = Math.max(
      ...[this.open.at, Date.now()].map((at) =>
        new DeepSeekPrice(at).usd(tokens),
      ),
    );
    this.close(usd);
    const { hit, miss, output } = this.spend.tokens;
    this.spend = {
      ...this.spend,
      usd: this.spend.usd + usd,
      tokens: {
        hit: hit + tokens.hit,
        miss: miss + tokens.miss,
        output: output + tokens.output,
      },
    };
  }

  /** Расход с прошлого вызова. */
  take(): ProbeSpend {
    const { spend } = this;
    this.spend = NOTHING;
    return spend;
  }

  /** Потрачено всеми прогонами, $; журнал не читается — исключение. */
  total(): number {
    const lines = readFileSync(this.file, 'utf8').split('\n');
    // Последняя строка дописана до конца, и хотя бы одна есть.
    if (lines.pop() !== '' || lines.length === 0) {
      throw new Error('журнал пуст или оборван');
    }
    const sum = lines
      .map((line) => v.parse(Line, JSON.parse(line)).usd)
      .reduce((total, usd) => total + usd, 0);
    // Дробные суммы сходятся к нулю неточно.
    if (sum < -1e-9) throw new Error('сумма журнала меньше нуля');
    return sum;
  }

  private worst(body: string): number {
    const { max_tokens, thinking } = v.parse(Body, JSON.parse(body));
    return DeepSeekPrice.highestUsd({
      hit: 0,
      miss: Buffer.byteLength(body),
      output: max_tokens ?? OUTPUT[thinking?.type ?? 'enabled'],
    });
  }

  private reserve(usd: number): void {
    if (this.stopped !== undefined) throw new Error(this.stopped);
    let total: number;
    try {
      // До записи: дописывать в пропавший или битый журнал нельзя.
      this.total();
      this.write(usd, 'запас');
      total = this.total();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.stopped = `журнал расхода ${this.file} не читается: ${reason}`;
      throw new Error(this.stopped);
    }
    if (total > LIMIT_USD) {
      this.write(-usd, 'запас снят');
      this.stopped = `предел $${LIMIT_USD} на все прогоны: потрачено $${(total - usd).toFixed(4)}, обращение может стоить $${usd.toFixed(4)}`;
      throw new Error(this.stopped);
    }
    this.open = { usd, at: Date.now() };
    this.spend = { ...this.spend, heldUsd: this.spend.heldUsd + usd };
  }

  /** Вместо запаса — цена обращения. */
  private close(usd: number): void {
    if (this.open === undefined) return;
    const held = this.open.usd;
    this.open = undefined;
    this.write(usd - held, 'факт вместо запаса');
    this.spend = { ...this.spend, heldUsd: this.spend.heldUsd - held };
  }

  private write(usd: number, what: string): void {
    const at = new Date().toISOString();
    appendFileSync(this.file, `${JSON.stringify({ at, what, usd })}\n`);
  }
}
