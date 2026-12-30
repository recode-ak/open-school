import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  OpenRoundUcDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import * as v from 'valibot';
import { RoundTimes } from './round-times';
import type {
  MovedAnswer,
  MovedClosed,
  MovedRound,
  MovedSaid,
  MovedTask,
  OpenInput,
} from './rounds-move.types';
import { SchemaIssues } from './schema-issues';

type About = {
  readonly input: OpenInput;
  readonly openedAt: number;
  readonly closed?: MovedClosed;
  /** Прежняя задача: только у открытого круга, где спрошен один. */
  readonly task?: MovedTask;
  readonly answers: readonly MovedAnswer[];
};

/**
 * Круг для файла переноса. Вопросы и ответы проходят те же схемы, что у живых
 * команд polis: чего не примет `openRound`, `saveAnswer` или сверка времён его
 * скрипта, того в файле нет.
 */
export class RoundDraft {
  /** Поля, которых polis не примет; пусто — годен. */
  readonly issues: readonly string[];

  constructor(
    private readonly about: About,
    now: number,
  ) {
    const { input, answers } = about;
    const round = v.safeParse(OpenRoundUcDef.input, input);
    this.issues = [
      ...new SchemaIssues(round.issues).paths,
      ...answers.flatMap(({ askedId, said }) =>
        said.flatMap((each) => RoundDraft.issuesOf(askedId, each)),
      ),
      ...new RoundTimes(about, now).problems,
    ];
  }

  get round(): MovedRound {
    const { input, openedAt, closed, task, answers } = this.about;
    return {
      ...input,
      asked: input.asked.map(({ task: _, ...asked }) => ({
        ...asked,
        ...(task && { task }),
      })),
      ...{ app: SCHOOL_APP, openedAt },
      ...(closed && { closed }),
      answers,
    };
  }

  private static issuesOf(askedId: string, { at: _, ...said }: MovedSaid) {
    const { issues } = v.safeParse(SaveAnswerUcDef.input, { askedId, ...said });
    const where = `ответ на ${said.question}`;
    return new SchemaIssues(issues).paths.map((path) => `${where}: ${path}`);
  }
}
