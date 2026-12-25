import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Timestamp } from 'dmg-core';
import type { AgentModel, AgentReply, AgentRequest } from 'dmg-core/agent/app';
import { AGENT_LOG } from './agent-log';
import type { AgentTokens } from './agent-usage.types';
import type {
  AgentOutcome,
  AgentWeekCall,
  AgentWeekLine,
  AgentWeekLogSpec,
  OpenQuestion,
} from './agent-week-log.types';
import { DeepSeekPrice } from './deepseek-price';
import { REQUESTS_PER_QUESTION } from './school-agent-model';

const WEEK_MS = 7 * 24 * 3_600_000;

/**
 * Временное, уборка — D-DEBT-63. Вопросы и ответы агента за первые 7 суток:
 * строка JSONL на вопрос. Неделя идёт от первой строки файла, поэтому перезапуск
 * её не продлевает; дальше не пишет сам. Ответ записи не ждёт, её сбой — `error`
 * в лог без текста вопроса.
 */
export class AgentWeekLog {
  /** `signal` у каждого вопроса свой и один на все его обращения. */
  private readonly questions = new WeakMap<AbortSignal, OpenQuestion>();
  private writing: Promise<void> = Promise.resolve();
  /** Время первой строки; `undefined` — строк ещё нет. */
  private startedAt: Timestamp | undefined;
  /** Прошлая запись сорвалась: о полосе сбоев пишем один раз. */
  private failing = false;

  constructor(private readonly spec: AgentWeekLogSpec) {}

  /** Та же модель, но каждый её вопрос записан. */
  over(model: AgentModel): AgentModel {
    return {
      reply: async (request, signal) => {
        this.asked(request, signal);
        try {
          const reply = await model.reply(request, signal);
          this.replied(reply, signal);
          return reply;
        } catch (error) {
          this.finish(signal, { failure: 'error' });
          throw error;
        }
      },
    };
  }

  /** Токены обращения — вопросу, которому принадлежит `signal`. */
  spent(tokens: AgentTokens, signal: AbortSignal): void {
    const question = this.questions.get(signal);
    if (question === undefined) return;
    const { hit, miss, output } = question.tokens;
    question.tokens = {
      hit: hit + tokens.hit,
      miss: miss + tokens.miss,
      output: output + tokens.output,
    };
    question.usd += new DeepSeekPrice(this.spec.clock()).usd(tokens);
  }

  /** Начатые записи кончены. */
  settled(): Promise<void> {
    return this.writing;
  }

  private asked(request: AgentRequest, signal: AbortSignal): void {
    const question = this.questions.get(signal);
    if (question !== undefined) {
      question.request = request;
      question.requests++;
      question.pending = [];
      return;
    }
    // Продолжение вопроса, который уже записан.
    if (request.messages.at(-1)?.role !== 'user') return;
    this.questions.set(signal, {
      startedAt: this.spec.clock(),
      request,
      requests: 1,
      pending: [],
      tokens: { hit: 0, miss: 0, output: 0 },
      usd: 0,
    });
    signal.addEventListener(
      'abort',
      () => this.finish(signal, { failure: 'timeout' }),
      { once: true },
    );
  }

  private replied(reply: AgentReply, signal: AbortSignal): void {
    if (reply.kind === 'text') {
      this.finish(signal, { answer: reply.text });
      return;
    }
    if (reply.kind === 'failed') {
      this.finish(signal, { failure: reply.reason });
      return;
    }
    const question = this.questions.get(signal);
    if (question === undefined) return;
    question.pending = reply.calls;
    if (reply.calls.length === 0) this.finish(signal, { failure: 'no_calls' });
    else if (question.requests >= REQUESTS_PER_QUESTION) {
      this.finish(signal, { failure: 'limit' });
    }
  }

  private finish(signal: AbortSignal, outcome: AgentOutcome): void {
    const question = this.questions.get(signal);
    if (question === undefined) return;
    this.questions.delete(signal);
    const line = AgentWeekLog.line(question, this.spec.clock(), outcome);
    this.writing = this.writing.then(() => this.write(line));
  }

  private static line(
    { startedAt, request, pending, tokens, usd }: OpenQuestion,
    endedAt: Timestamp,
    outcome: AgentOutcome,
  ): AgentWeekLine {
    const { messages, askedBy } = request;
    const asked = messages.findLast(({ role }) => role === 'user');
    const calls: AgentWeekCall[] = [];
    // Вызовы в запросе — только этого вопроса: от прошлых остаётся текст. Итоги
    // идут сразу за своими вызовами: `id` повторяются от ответа к ответу.
    for (const [n, message] of messages.entries()) {
      if (!('calls' in message)) continue;
      const next = messages[n + 1];
      const results = next?.role === 'tools' ? next.results : [];
      for (const { id, tool, input } of message.calls) {
        const result = results.find((one) => one.id === id);
        calls.push({
          tool,
          input,
          ...(result && {
            refused: result.refused === true,
            size: result.text.length,
          }),
        });
      }
    }
    return {
      at: new Date(startedAt).toISOString(),
      askedBy,
      question: asked?.role === 'user' ? asked.text : '',
      ...outcome,
      calls: [...calls, ...pending.map(({ tool, input }) => ({ tool, input }))],
      ms: endedAt - startedAt,
      tokens,
      usd,
    };
  }

  private async write(line: AgentWeekLine): Promise<void> {
    const { path } = this.spec;
    try {
      const at = Date.parse(line.at);
      this.startedAt ??= await this.firstLineAt();
      if (this.startedAt !== undefined && at >= this.startedAt + WEEK_MS) {
        return;
      }
      await mkdir(dirname(path), { recursive: true });
      await appendFile(path, `${JSON.stringify(line)}\n`, { mode: 0o600 });
      this.startedAt ??= at;
      this.failing = false;
    } catch (error) {
      if (!this.failing) this.report(error);
      this.failing = true;
    }
  }

  /** Начало недели из файла; первая строка негодна — исключение: конца недели не узнать. */
  private async firstLineAt(): Promise<Timestamp | undefined> {
    let text: string;
    try {
      text = await readFile(this.spec.path, 'utf8');
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
        return undefined;
      throw error;
    }
    if (text === '') return undefined;
    const at = Date.parse(JSON.parse(text.split('\n', 1)[0] ?? '').at);
    if (Number.isNaN(at)) throw new TypeError('первая строка без времени');
    return at;
  }

  /** Текста ошибки в логе нет: разбор строки цитирует её, а в ней — вопрос. */
  private report(error: unknown): void {
    this.spec.logger.error(AGENT_LOG, 'Вопрос не записан в запись недели', {
      path: this.spec.path,
      error: error instanceof Error ? error.name : typeof error,
      ...(error instanceof Error && 'code' in error
        ? { code: error.code }
        : {}),
    });
  }
}
