import type { LocalZone } from '@o-scl/kernel';
import type { Timestamp } from 'dmg-core';
import type {
  AgentBalance,
  AgentGroup,
  AgentReportSpec,
  MoneyAmount,
} from './agent-usage.types';
import { AGENT_GROUPS } from './agent-usage.types';

const SIGN = { USD: '$', CNY: '¥' } as const;
const GROUP: Readonly<Record<AgentGroup, string>> = {
  student: 'студенты',
  guest: 'гости',
  mentor: 'менторы',
  organizer: 'организаторы',
  moderator: 'модераторы',
};
const PLURAL = new Intl.PluralRules('ru');

/** Слова агента администраторам: баланс и отчёт недели. */
export class AdminWords {
  private readonly date: Intl.DateTimeFormat;

  constructor(zone: LocalZone) {
    this.date = new Intl.DateTimeFormat('ru-RU', {
      timeZone: zone.name,
      day: 'numeric',
      month: 'long',
    });
  }

  lowBalance({ available, amounts }: AgentBalance): string {
    if (!available) {
      return '💰 DeepSeek: деньги кончились, агент не отвечает. Пополни баланс.';
    }
    const left = amounts.map((amount) => this.money(amount)).join(' и ');
    return `💰 DeepSeek: осталось ${left}. Пополни, иначе агент перестанет отвечать.`;
  }

  report({ days, from, to }: AgentReportSpec): string {
    const people = days.flatMap((day) => Object.entries(day.people));
    const questionsOf = (group?: AgentGroup) =>
      people
        .filter(([, one]) => group === undefined || one.group === group)
        .reduce((sum, [, one]) => sum + one.questions, 0);
    const asked = questionsOf();
    // Человек спрашивал в разные дни — он один.
    const askers = new Set(people.map(([uuid]) => uuid)).size;
    const refusals = people.reduce((sum, [, one]) => sum + one.refusals, 0);
    const failures = days.reduce((sum, day) => sum + day.failures, 0);
    const usd = days.reduce((sum, day) => sum + day.usd, 0);
    const groups = AGENT_GROUPS.map(
      (group) => `${GROUP[group]} ${questionsOf(group)}`,
    ).join(', ');
    return [
      `Агент за неделю, ${this.range(from, to)}: ${asked} ${this.plural(asked, 'вопрос', 'вопроса', 'вопросов')}`,
      `от ${askers} ${this.plural(askers, 'человека', 'человек', 'человек')}: ${groups}.`,
      `Предел дня — ${refusals} ${this.plural(refusals, 'раз', 'раза', 'раз')}.`,
      `Не ответил — ${failures}.`,
      `Расход — ${this.money({ currency: 'USD', total: usd })}.`,
    ].join(' ');
  }

  /** «1–8 января», «25 декабря – 1 января»: год администратору не нужен. */
  private range(from: Timestamp, to: Timestamp): string {
    const [first, last] = [this.date.format(from), this.date.format(to)];
    const [day, month] = first.split(' ');
    return last.endsWith(` ${month}`) ? `${day}–${last}` : `${first} – ${last}`;
  }

  private money({ currency, total }: MoneyAmount): string {
    const cents = Math.round(total * 100);
    const sum = (Math.abs(cents) / 100).toFixed(2).replace('.', ',');
    return `${cents < 0 ? '−' : ''}${SIGN[currency]}${sum}`;
  }

  private plural(
    count: number,
    one: string,
    few: string,
    many: string,
  ): string {
    const form = PLURAL.select(count);
    if (form === 'one') return one;
    return form === 'few' ? few : many;
  }
}
