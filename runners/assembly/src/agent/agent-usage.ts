import { randomUUID } from 'node:crypto';
import { QUESTIONS_PER_DAY } from '@o-scl/domain';
import { Trace } from 'dmg-core/app';
import { AGENT_LOG } from './agent-log';
import type {
  AgentAdmission,
  AgentAsker,
  AgentGroup,
  AgentTokens,
  AgentUsageDay,
  AgentUsageSpec,
  AgentUsageState,
} from './agent-usage.types';
import { DeepSeekPrice } from './deepseek-price';

/** Кому предел не положен. */
const UNLIMITED: readonly AgentGroup[] = ['mentor', 'organizer', 'moderator'];

/** Счёт агента: вопросы людей с пределом дня, неудачи и расход. */
export class AgentUsage {
  constructor(private readonly spec: AgentUsageSpec) {}

  /**
   * Учитывает вопрос до обращения к модели: перезапуск предел не обнуляет.
   * Роли — на этот момент. Без предела считают тоже — для отчёта.
   */
  async ask(askedBy: string): Promise<AgentAdmission> {
    const group = await this.groupOf(askedBy);
    if (group === undefined) return 'unknown';
    return this.spec.file.change((state) => {
      const { people } = this.today(state);
      const { questions, refusals } = people[askedBy] ?? {
        questions: 0,
        refusals: 0,
      };
      const open = UNLIMITED.includes(group) || questions < QUESTIONS_PER_DAY;
      people[askedBy] = {
        group,
        questions: questions + (open ? 1 : 0),
        refusals: refusals + (open ? 0 : 1),
      };
      return open ? 'open' : 'limit';
    });
  }

  /** Вопрос остался без ответа. */
  failed(): Promise<void> {
    return this.spec.file.change((state) => {
      this.today(state).failures++;
    });
  }

  /** Поставщик посчитал токены; цена — на этот час. */
  spent({ hit, miss, output }: AgentTokens): Promise<void> {
    const usd = new DeepSeekPrice(this.spec.clock()).usd({ hit, miss, output });
    return this.spec.file.change((state) => {
      const day = this.today(state);
      day.tokens.hit += hit;
      day.tokens.miss += miss;
      day.tokens.output += output;
      day.usd += usd;
    });
  }

  private today({ days }: AgentUsageState): AgentUsageDay {
    const { zone, clock } = this.spec;
    const key = zone.dayOf(clock());
    const day = days[key] ?? {
      people: {},
      failures: 0,
      tokens: { hit: 0, miss: 0, output: 0 },
      usd: 0,
    };
    days[key] = day;
    return day;
  }

  /** Кто спрашивает; `undefined` — распознать не вышло. */
  private async groupOf(askedBy: string): Promise<AgentGroup | undefined> {
    const trace = Trace.fromRequest({ requestId: randomUUID() });
    try {
      const found = await this.spec.callers().resolve(askedBy, trace);
      if (found.ok) return await this.groupIn(found.value, trace);
      this.warn('Спросивший не распознан', found.error.code);
    } catch (error) {
      this.warn('Спросивший не распознан', this.nameOf(error));
    }
    return undefined;
  }

  private async groupIn(caller: AgentAsker, trace: Trace): Promise<AgentGroup> {
    const person = caller.subject();
    if (person === undefined) return 'guest';
    if (person.isModerator()) return 'moderator';
    if (person.isSchoolOrganizer()) return 'organizer';
    if (person.isSchoolMentor()) return 'mentor';
    return (await this.studies(caller, trace)) ? 'student' : 'guest';
  }

  /** Записи нужны только отчёту: их сбой вопросу не мешает. */
  private async studies(caller: AgentAsker, trace: Trace): Promise<boolean> {
    try {
      return await this.spec.studies(caller, trace);
    } catch (error) {
      this.warn('Записи спросившего не прочитаны', this.nameOf(error));
      return false;
    }
  }

  private warn(message: string, reason: string): void {
    this.spec.logger.warn(AGENT_LOG, message, { reason });
  }

  private nameOf(error: unknown): string {
    return error instanceof Error ? error.name : typeof error;
  }
}
