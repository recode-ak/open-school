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
  ReportsModuleDef,
} from 'open-polis/reports';
import { PolisLink } from '../polis-link';

const MODULES: readonly AnyModuleDef[] = [
  PolisModuleDef,
  ProjectsModuleDef,
  ReportsModuleDef,
];

type AppTask = {
  readonly app?: { readonly kind: string };
  readonly personIds?: readonly string[];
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
    const { polisId } = new DerivedPolisIds(this.schoolPolisId, streamId);
    const list = await this.must(GetParticipantsUcDef, { polisId });
    return list.participants
      .filter((it) => it.periods.some(({ gone }) => gone === undefined))
      .map((it) => it.person.personId);
  }

  /** Открытые дела школы одного вида. */
  async tasks(kind: string): Promise<readonly AppTask[]> {
    const all = await this.must(ListAppTasksUcDef, {
      app: 'open-school',
      kind,
    } as InputOf<typeof ListAppTasksUcDef>);
    return all as readonly AppTask[];
  }

  /** Слова записей о дне человека. */
  async personDay(personId: string, day: string): Promise<readonly string[]> {
    const { timeZone } = this;
    const input = { personId, from: day, to: day, timeZone };
    return PolisEyes.words(await this.must(ListPersonReportsUcDef, input));
  }

  /** Слова записей школы о дне потока. */
  async streamDay(streamId: string, day: string): Promise<readonly string[]> {
    const { timeZone } = this;
    const { polisId } = new DerivedPolisIds(this.schoolPolisId, streamId);
    const input = { polisId, from: day, to: day, timeZone };
    return PolisEyes.words(await this.must(ListReportsUcDef, input));
  }

  private static words({
    entries,
  }: {
    entries: readonly { words?: { text?: string } }[];
  }): string[] {
    return entries.flatMap((it) => it.words?.text ?? []);
  }
}
