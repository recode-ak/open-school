import { DerivedPolisIds } from '@o-scl/be-stream';
import type { TimeZoneVo } from '@o-scl/kernel';
import {
  type AnyModuleDef,
  type AnyUseCaseDef,
  type Caller,
  type InputOf,
  type OutputOf,
  UserCaller,
} from 'dmg-core';
import { GetParticipantsUcDef, PolisModuleDef } from 'open-polis/polis';
import { ListAppTasksUcDef, ProjectsModuleDef } from 'open-polis/projects';
import {
  ListPersonReportsUcDef,
  ListReportsUcDef,
  ListWeeksUcDef,
  ReportsModuleDef,
} from 'open-polis/reports';
import { PolisLink } from '../polis-link';

const MODULES: readonly AnyModuleDef[] = [
  PolisModuleDef,
  ProjectsModuleDef,
  ReportsModuleDef,
];

type AppTask = OutputOf<typeof ListAppTasksUcDef>[number];

/** Запись о дне: в какой цели, слова и время; чего в ней нет — `undefined`. */
export type DayRecord = {
  readonly goal: string | undefined;
  readonly text: string;
  readonly minutes: number | undefined;
};

/** Отчёт за неделю: у какой цели — нет, у самого потока, — о ком и что сказано. */
export type WeekRecord = {
  readonly goal: string | undefined;
  readonly personId: string | undefined;
  readonly span: string;
  readonly text: string;
};

/** Что на самом деле лежит в polis — его же операциями, по сети. */
export class PolisEyes {
  private readonly links: ReadonlyMap<AnyModuleDef, PolisLink>;

  constructor(
    url: string,
    private readonly schoolPolisId: string,
    private readonly timeZone: TimeZoneVo,
  ) {
    this.links = new Map(
      MODULES.map((it) => [it, new PolisLink(url, it, 'full-world')]),
    );
  }

  /** Вызов операции polis от приложения или, с `person`, от человека. */
  async call<D extends AnyUseCaseDef>(
    def: D,
    input: InputOf<D>,
    caller?: Caller,
  ) {
    const module = MODULES.find((it) =>
      it.useCases.some(({ name }) => name === def.name),
    );
    const link = module && this.links.get(module);
    if (!link) throw new Error(`polis: операции ${def.name} мир не знает`);
    return link.call(def, input, caller);
  }

  /** То же; отказ — исключение. */
  async must<D extends AnyUseCaseDef>(
    def: D,
    input: InputOf<D>,
    person?: string,
  ): Promise<OutputOf<D>> {
    const caller =
      person === undefined ? undefined : new UserCaller({ uuid: person });
    const res = await this.call(def, input, caller);
    if (!res.ok) throw new Error(`${def.name}: ${JSON.stringify(res.error)}`);
    return res.value;
  }

  /** Кто сейчас состоит в полисе потока, id. */
  async members(streamId: string): Promise<string[]> {
    const participants = await this.participants(streamId);
    return participants
      .filter((it) => it.periods.some(({ gone }) => gone === undefined))
      .map((it) => it.person.personId);
  }

  /** Сколько периодов участия у человека в полисе потока. */
  async periods(streamId: string, personId: string): Promise<number> {
    const own = (await this.participants(streamId)).find(
      (it) => it.person.personId === personId,
    );
    return own?.periods.length ?? 0;
  }

  /** Участники полиса потока и все открытые дела школы — сравнить до и после. */
  async snapshot(streamId: string): Promise<string> {
    const people = await this.participants(streamId);
    const tasks = await this.must(ListAppTasksUcDef, { app: 'open-school' });
    return JSON.stringify({ people, tasks });
  }

  /** Слова открытых дел вида `kind`, которые ждут этого человека. */
  async tasksOf(kind: string, personId: string): Promise<readonly string[]> {
    const mine = (await this.tasks(kind)).filter((it) =>
      it.people?.some((one) => one.person.personId === personId),
    );
    return mine.map(({ text }) => text);
  }

  /** Открытые дела школы одного вида. */
  async tasks(kind: string): Promise<readonly AppTask[]> {
    return this.must(ListAppTasksUcDef, { app: 'open-school', kind });
  }

  /** Записи о дне человека. */
  async personDay(
    personId: string,
    day: string,
  ): Promise<readonly DayRecord[]> {
    const { timeZone } = this;
    const input = { personId, from: day, to: day, timeZone };
    const { entries } = await this.must(ListPersonReportsUcDef, input);
    return PolisEyes.records(entries);
  }

  /** Общие записи о дне потока, без записей о людях. */
  async streamDay(
    streamId: string,
    day: string,
  ): Promise<readonly DayRecord[]> {
    const { timeZone } = this;
    const { polisId } = new DerivedPolisIds(this.schoolPolisId, streamId);
    const input = { polisId, from: day, to: day, timeZone };
    const { entries } = await this.must(ListReportsUcDef, input);
    return PolisEyes.records(entries.filter((it) => it.person === undefined));
  }

  /**
   * Недели, что кончились в воскресенье `sunday`: у потока и у каждой цели, куда
   * легли записи человека об этом дне.
   */
  async weeks(
    streamId: string,
    personId: string,
    sunday: string,
  ): Promise<readonly WeekRecord[]> {
    const days = { from: sunday, to: sunday };
    const { polisId } = new DerivedPolisIds(this.schoolPolisId, streamId);
    const { entries } = await this.must(ListPersonReportsUcDef, {
      ...{ personId, ...days },
      timeZone: this.timeZone,
    });
    const goals = new Map(
      entries.flatMap(({ goal }) =>
        goal ? [[goal.projectId, goal.name]] : [],
      ),
    );
    const places = [
      { goal: undefined, about: { polisId } },
      ...[...goals].map(([goalId, goal]) => ({ goal, about: { goalId } })),
    ];
    const found = places.map(async ({ goal, about }) => {
      const { weeks } = await this.must(ListWeeksUcDef, { ...about, ...days });
      return weeks.flatMap(({ reports }) =>
        reports.map(({ person, from, to, words }) => ({
          ...{ goal, personId: person?.personId },
          ...{ span: `${from}–${to}`, text: words?.text ?? 'без слов' },
        })),
      );
    });
    return (await Promise.all(found)).flat();
  }

  private async participants(streamId: string) {
    const { polisId } = new DerivedPolisIds(this.schoolPolisId, streamId);
    const list = await this.must(GetParticipantsUcDef, { polisId });
    return list.participants;
  }

  private static records(
    entries: readonly {
      goal?: { name: string };
      words?: { text?: string; minutes?: number };
    }[],
  ): DayRecord[] {
    return entries.flatMap(({ goal, words }) =>
      words?.text === undefined
        ? []
        : [{ goal: goal?.name, text: words.text, minutes: words.minutes }],
    );
  }
}
