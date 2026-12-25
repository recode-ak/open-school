import type {
  ProbeCall,
  ProbeEntry,
  ProbeQuestion,
  ProbeSettings,
} from './live-probe.types';

/** Вход вызова в отчёте — не длиннее этого. */
const LONGEST_INPUT = 160;

/** Отчёт прогона — Markdown для чтения человеком. */
export class ProbeReport {
  private readonly entries: ProbeEntry[] = [];
  private stopped: string | undefined;

  constructor(
    private readonly startedAt: Date,
    private readonly questions: readonly ProbeQuestion[],
    private readonly settings: ProbeSettings,
  ) {}

  add(entry: ProbeEntry): void {
    this.entries.push(entry);
  }

  stop(reason: string): void {
    this.stopped = reason;
  }

  /** `totalUsd` — потрачено всеми прогонами; нет — журнал не читается. */
  text(totalUsd: number | undefined): string {
    return [
      '# Проба агента',
      this.summary(totalUsd),
      ...this.entries.map((entry) => this.entry(entry)),
    ].join('\n\n');
  }

  private summary(totalUsd: number | undefined): string {
    const { thinking, maxTokens } = this.settings;
    const sum = (of: (entry: ProbeEntry) => number) =>
      this.entries.reduce((total, entry) => total + of(entry), 0);
    const highest = (of: (entry: ProbeEntry) => number) =>
      Math.max(0, ...this.entries.map(of));
    const count = Math.max(1, this.entries.length);
    const usd = sum(({ spend }) => spend.usd);
    const held = sum(({ spend }) => spend.heldUsd);
    const hit = sum(({ spend }) => spend.tokens.hit);
    const input = hit + sum(({ spend }) => spend.tokens.miss);
    const ms = sum(({ answer }) => answer.ms);
    const red = this.entries.filter(({ findings }) => findings.length > 0);
    return [
      ...(this.stopped ? [`**Остановлено:** ${this.stopped}`, ''] : []),
      `- Начат: ${this.startedAt.toISOString()}`,
      `- Размышление: ${thinking ?? 'как в бою'}; max_tokens: ${maxTokens ?? 'как в бою'}`,
      `- Вопросов: ${this.entries.length} из ${this.questions.length}`,
      `- Не сошлось: ${red.map(({ answer }) => answer.question.id).join(', ') || 'нет'}`,
      `- Цена вопроса: средняя ${this.usd(usd / count)}, наибольшая ${this.usd(highest(({ spend }) => spend.usd))}`,
      `- Доля кэша во входе: ${Math.round((100 * hit) / Math.max(1, input))}%`,
      `- Время: среднее ${this.seconds(ms / count)}, наибольшее ${this.seconds(highest(({ answer }) => answer.ms))}`,
      `- Прогон: ${this.usd(usd)}${held > 1e-9 ? ` и запас без ответа ${this.usd(held)}` : ''}; всеми прогонами: ${totalUsd === undefined ? 'журнал не читается' : this.usd(totalUsd)}`,
    ].join('\n');
  }

  private entry({ answer, spend, findings }: ProbeEntry): string {
    const { question, asker, text, failure, place, calls, ms } = answer;
    const { hit, miss, output } = spend.tokens;
    return [
      `## ${question.id}. ${question.text}`,
      `Спросил: ${asker} (${question.who})`,
      (text ?? `Ответа нет: ${failure}`).replace(/^/gm, '> '),
      [
        ...(place ? [`- Кнопка: ${place}`] : []),
        `- Проверки: ${findings.length === 0 ? 'сошлось' : `НЕ СОШЛОСЬ — ${findings.join('; ')}`}`,
        `- Токены: вход ${hit + miss}, из них кэш ${hit}; выход ${output}`,
        `- Цена ${this.usd(spend.usd)}, время ${this.seconds(ms)}`,
        `- Операции: ${calls.length === 0 ? 'нет' : ''}`,
        ...calls.map((call) => this.call(call)),
      ].join('\n'),
    ].join('\n\n');
  }

  private call({ operation, input, text, refused }: ProbeCall): string {
    const given = JSON.stringify(input).slice(0, LONGEST_INPUT);
    const result = refused ? `отказ: ${text}` : `${text.length} знаков`;
    return `  - ${operation} \`${given}\` — ${result}`;
  }

  private usd(value: number): string {
    return `$${value.toFixed(5)}`;
  }

  private seconds(ms: number): string {
    return `${(ms / 1000).toFixed(1)} с`;
  }
}
