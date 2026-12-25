import { setTimeout as sleep } from 'node:timers/promises';
import type {
  AgentCall,
  AgentMessage,
  AgentModel,
  AgentReply,
  AgentRequest,
} from 'dmg-core/agent/app';
import * as v from 'valibot';
import type {
  DeepSeekMessage,
  DeepSeekModelSpec,
  DeepSeekResponse,
} from './agent.types';

const URL = 'https://api.deepseek.com/chat/completions';
const MODEL = 'deepseek-flash';
/** Дольше этого повтора не ждём: у вопроса на всё минута. */
const LONGEST_PAUSE_MS = 5000;
/** Пауза перед повтором после обрыва и 5xx без `retry-after`. */
const PAUSE_MS = 1000;

/** Слова и размышление ответа с вызовами: поставщик ждёт их назад. */
const Carry = v.object({
  content: v.nullish(v.string()),
  reasoning_content: v.nullish(v.string()),
});

const Body = v.object({
  choices: v.tupleWithRest(
    [
      v.object({
        finish_reason: v.string(),
        message: v.object({
          ...Carry.entries,
          tool_calls: v.nullish(
            v.array(
              v.object({
                id: v.string(),
                function: v.object({ name: v.string(), arguments: v.string() }),
              }),
            ),
          ),
        }),
      }),
    ],
    v.unknown(),
  ),
});

const Count = v.pipe(v.number(), v.safeInteger(), v.minValue(0));

/** Расход ответа: вход из кэша — часть всего входа. */
const Spent = v.object({
  usage: v.object({
    prompt_tokens: Count,
    completion_tokens: Count,
    prompt_cache_hit_tokens: v.nullish(Count),
    prompt_tokens_details: v.nullish(
      v.object({ cached_tokens: v.nullish(Count) }),
    ),
  }),
});

type Message = v.InferOutput<typeof Body>['choices'][0]['message'];

/** Вход инструмента — объект; прочее отвечающая операция не разберёт. */
const CallInput = v.record(v.string(), v.unknown());

/**
 * DeepSeek как порт `AgentModel`: один запрос Chat Completions, не больше
 * одного повтора. Не бросает на ответе и сети: сбой — `failed` с коротким
 * кодом. Ключ, спросивший и тело отказа наружу не отдаются. Формат сверен с
 * api-docs.deepseek.com 2026-12-25.
 */
export class DeepSeekModel implements AgentModel {
  /** Ключ — только внутри функции: инспекция объекта его не покажет. */
  private readonly authorize: () => string;

  private readonly spent: DeepSeekModelSpec['spent'];
  private readonly send: NonNullable<DeepSeekModelSpec['fetch']>;
  /** Поля тела сверх боевых. */
  private readonly settings: object;

  constructor(spec: DeepSeekModelSpec) {
    const { apiKey, spent, thinking, maxTokens } = spec;
    this.authorize = () => `Bearer ${apiKey}`;
    this.spent = spent;
    this.send = spec.fetch ?? ((url, init) => fetch(url, init));
    this.settings = {
      ...(thinking && { thinking: { type: thinking } }),
      ...(maxTokens && { max_tokens: maxTokens }),
    };
  }

  /** Встанет ли ключ в заголовок: иначе `fetch` бросал бы на каждом вопросе. */
  static accepts(apiKey: string): boolean {
    return /^[\x21-\x7e]+$/.test(apiKey);
  }

  async reply(request: AgentRequest, signal: AbortSignal): Promise<AgentReply> {
    const body = JSON.stringify(this.body(request));
    const first = await this.post(body, signal);
    const pause = signal.aborted ? undefined : this.pauseAfter(first);
    if (pause === undefined) return this.read(first, signal);
    await sleep(pause, undefined, { signal }).catch(() => {});
    if (signal.aborted) return this.failed('aborted');
    return this.read(await this.post(body, signal), signal);
  }

  /**
   * Ответ поставщика, дочитанный до конца; нет — обрыв. Тело отказа закрыто:
   * там присланное нами.
   */
  private async post(
    body: string,
    signal: AbortSignal,
  ): Promise<DeepSeekResponse | undefined> {
    try {
      const response = await this.send(URL, {
        method: 'POST',
        // Иначе ключ уйдёт на адрес, названный в ответе.
        redirect: 'error',
        headers: {
          authorization: this.authorize(),
          'content-type': 'application/json',
        },
        body,
        signal,
      });
      const { ok, status, headers } = response;
      if (ok) return { ok, status, headers, text: await response.text() };
      await response.body?.cancel().catch(() => {});
      return { ok, status, headers, text: '' };
    } catch {
      // Ошибка `fetch` дальше не идёт: в её тексте бывают заголовки.
      return undefined;
    }
  }

  /** Пауза перед единственным повтором; `undefined` — повтор не поможет. */
  private pauseAfter(
    response: DeepSeekResponse | undefined,
  ): number | undefined {
    if (response === undefined) return PAUSE_MS;
    const { status, headers } = response;
    if (status !== 429 && status < 500) return undefined;
    const after = headers.get('retry-after');
    if (after === null) return status === 429 ? undefined : PAUSE_MS;
    const pause = Number(after) * 1000;
    return pause >= 0 && pause <= LONGEST_PAUSE_MS ? pause : undefined;
  }

  private read(
    response: DeepSeekResponse | undefined,
    signal: AbortSignal,
  ): AgentReply {
    const raw = response?.ok ? this.json(response.text) : undefined;
    // Посчитанное оплачено, даже если ответ человеку не дойдёт.
    this.count(raw, signal);
    if (signal.aborted) return this.failed('aborted');
    if (response === undefined) return this.failed('network');
    if (!response.ok) return this.failed(`http_${response.status}`);
    if (!v.is(Body, raw)) return this.failed('bad_body');
    const [{ finish_reason, message }] = raw.choices;
    if (finish_reason === 'tool_calls') return this.called(message);
    // Обрезанный и отфильтрованный ответ врёт: человеку он не идёт.
    if (finish_reason !== 'stop') return this.failed(finish_reason);
    const text = message.content ?? '';
    if (text.trim() === '') return this.failed('empty');
    return { kind: 'text', text };
  }

  private count(raw: unknown, signal: AbortSignal): void {
    if (!v.is(Spent, raw)) return;
    const {
      prompt_tokens,
      completion_tokens,
      prompt_cache_hit_tokens,
      prompt_tokens_details,
    } = raw.usage;
    const cached =
      prompt_cache_hit_tokens ?? prompt_tokens_details?.cached_tokens ?? 0;
    const hit = Math.min(cached, prompt_tokens);
    this.spent?.(
      { hit, miss: prompt_tokens - hit, output: completion_tokens },
      signal,
    );
  }

  private called(message: Message): AgentReply {
    const { content, reasoning_content, tool_calls } = message;
    if (!tool_calls?.length) return this.failed('bad_body');
    return {
      kind: 'calls',
      calls: tool_calls.map(({ id, function: { name, arguments: args } }) => ({
        id,
        tool: name,
        input: this.inputOf(args),
      })),
      carry: { content, reasoning_content },
    };
  }

  /**
   * Вход вызова. Не объект JSON — пустой: операция откажет своими словами, и
   * модель поправится.
   */
  private inputOf(args: string): Record<string, unknown> {
    const parsed = v.safeParse(CallInput, this.json(args));
    return parsed.success ? parsed.output : {};
  }

  /** Разобранный JSON; не JSON — `undefined`. */
  private json(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  }

  private body({ system, messages, tools }: AgentRequest) {
    return {
      model: MODEL,
      messages: [
        { role: 'system', content: system },
        ...this.conversation(messages),
      ],
      ...(tools.length === 0
        ? {}
        : {
            tools: tools.map(({ name, description, input }) => ({
              type: 'function',
              function: { name, description, parameters: input },
            })),
          }),
      ...this.settings,
    };
  }

  /**
   * Прежний обмен — словами в сообщении с вопросом: на прошлый ответ без его
   * размышления поставщик отвечает 400, а разговор помнит только тексты.
   */
  private conversation(messages: readonly AgentMessage[]): DeepSeekMessage[] {
    const at = messages.findLastIndex(({ role }) => role === 'user');
    const lines = messages
      .slice(0, at + 1)
      .flatMap((message) => ('text' in message ? [message] : []))
      .map(
        ({ role, text }) => `${role === 'user' ? 'Человек' : 'Ты'}: ${text}`,
      );
    const [question] = messages.slice(at, at + 1);
    const asked = question && 'text' in question ? question.text : '';
    return [
      {
        role: 'user',
        content:
          lines.length > 1
            ? `Разговор до этого:\n${lines.slice(0, -1).join('\n')}\n\nТеперь человек спрашивает:\n${asked}`
            : asked,
      },
      ...messages.slice(at + 1).flatMap((message) => this.sent(message)),
    ];
  }

  /** Сообщение начатого вопроса: вызовы модели и ответы инструментов. */
  private sent(message: AgentMessage): DeepSeekMessage[] {
    if (message.role === 'tools') {
      return message.results.map(({ id, text }) => ({
        role: 'tool',
        tool_call_id: id,
        content: text,
      }));
    }
    if (!('calls' in message)) return [];
    return [
      {
        role: 'assistant',
        ...v.parse(Carry, message.carry),
        tool_calls: message.calls.map((call) => this.sentCall(call)),
      },
    ];
  }

  private sentCall({ id, tool, input }: AgentCall) {
    return {
      id,
      type: 'function' as const,
      function: { name: tool, arguments: JSON.stringify(input) },
    };
  }

  private failed(reason: string): AgentReply {
    return { kind: 'failed', reason };
  }
}
