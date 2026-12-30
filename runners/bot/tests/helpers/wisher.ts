import {
  GetMyAnswerUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetOpenCourseQuestionnaireUcDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import type { UserCaller } from 'dmg-core';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { SchoolPerson } from './open-school-world.types';
import type { TestApp } from './test-app';

/** Желающий на курс мимо беседы: что о нём записано в школе и в polis. */
export class Wisher {
  constructor(
    private readonly app: TestApp,
    private readonly person: SchoolPerson,
    readonly courseId: string,
  ) {}

  private caller(): Promise<UserCaller> {
    return this.app.userByTelegramId(this.person.data.telegram);
  }

  /** Его желания на курс: статус и круг. */
  async wishes() {
    const { user } = await this.caller();
    const { courseId } = this;
    const target = { kind: 'course', courseId } as const;
    const found = await this.app.wishRepo.findAllByUserAndTarget(
      user.uuid,
      target,
    );
    return found.map((wish) => {
      const { status, roundId } = wish.snapshot();
      return { status, roundId };
    });
  }

  async statuses() {
    return (await this.wishes()).map(({ status }) => status);
  }

  /** Анкета курса, которую он начал и не закончил. */
  async open(): Promise<string | undefined> {
    const { courseId } = this;
    const command = GetOpenCourseQuestionnaireUcDef.command({ courseId });
    const found = await this.app.apiApp.dispatch(
      WishModuleDef,
      command,
      await this.caller(),
      testTrace(),
    );
    return expectOk(found).questionnaire?.questionnaireId;
  }

  /** Анкета в polis: открыта ли, закончена ли, что сказано по порядку. */
  async questionnaire(askedId: string) {
    const command = GetMyAnswerUcDef.command({ askedId });
    const found = await this.app.apiApp.dispatch(
      QuestionnairesModuleDef,
      command,
      await this.caller(),
      testTrace(),
    );
    const { round, answer } = expectOk(found);
    const said = answer.steps.flatMap((step) =>
      step.said ? [[step.question, step.said] as const] : [],
    );
    return {
      ...{ roundId: round.roundId, closed: round.closed },
      ...{ state: answer.state, said: Object.fromEntries(said) },
    };
  }
}
