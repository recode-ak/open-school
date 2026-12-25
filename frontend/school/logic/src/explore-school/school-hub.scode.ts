import { People } from '@o-scl/fe-app';
import {
  AboutAgentScreenDef,
  SchoolCommunityScreenDef,
  SchoolHubScreenDef,
  SchoolInfoScreenDef,
  SchoolReviewsScreenDef,
  StreamCatalogScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type DataOf,
  type LoadContext,
  type ReadPort,
  ScreenCode,
} from 'dmg-ui';
import type { SchoolFacts } from '../school-facts.types';

type Hub = typeof SchoolHubScreenDef;

/** Код хаба школы: сведения — из `SchoolFacts`, имена менторов — `getUsersByIds`. */
export class SchoolHubScreenCode extends ScreenCode<Hub> {
  override readonly actions: Partial<ActionSteps<Hub>> = {
    community: { done: () => SchoolCommunityScreenDef.at({}) },
    info: { done: () => SchoolInfoScreenDef.at({}) },
    reviews: { done: () => SchoolReviewsScreenDef.at({ page: 0 }) },
    agent: { done: () => AboutAgentScreenDef.at({}) },
    streams: { done: () => StreamCatalogScreenDef.at({}) },
    mainMenu: { done: () => SchoolHubScreenDef.exits.mainMenu.with() },
  };

  constructor(private readonly facts: SchoolFacts) {
    super();
  }

  override async load({
    read,
  }: LoadContext<Hub>): Promise<Result<DataOf<Hub>, DomainError>> {
    return ok({
      name: this.facts.name,
      description: this.facts.description,
      mentors: await this.mentorNames(read),
    });
  }

  /**
   * Строка менторов декоративная: отказ чтения хаб не закрывает, как и
   * пустой ответ — менторов нет. Менторов у школы нет — вызова нет.
   */
  private async mentorNames(read: ReadPort<Hub>): Promise<string[]> {
    const people = await People.readOrNone(read, this.facts.mentors);
    return this.facts.mentors.flatMap((mentorId) => {
      const name = people.nameOf(mentorId);
      return name === undefined ? [] : [name];
    });
  }
}
