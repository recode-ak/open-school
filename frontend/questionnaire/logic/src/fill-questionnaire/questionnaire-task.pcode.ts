import {
  AnswerErrors,
  GetMyAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { CourseQuestionnaireTaskRefs } from '@o-scl/domain/wish/contract';
import {
  type MovedQuestionnaireTaskPlugDef,
  QuestionnaireScreenDef,
  type QuestionnaireTaskPlugDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  type PlugAnswer,
  PlugCode,
  type PlugCommands,
  type PlugGoes,
  type PlugLoadContext,
} from 'dmg-ui';
import * as v from 'valibot';
import { CourseTitle } from '../shared/course-title';
import { QuestionnaireSteps } from '../shared/questionnaire-steps';
import type { AnketaOf } from './questionnaire-task.types';

type Plug =
  | typeof QuestionnaireTaskPlugDef
  | typeof MovedQuestionnaireTaskPlugDef;

/** Отказы «анкеты нет»: её не спрашивали у этого человека, или он без аккаунта. */
const GONE: readonly string[] = [
  AnswerErrors.NOT_ASKED.code,
  CoreErrors.ACCESS_DENIED.code,
  CoreErrors.UNAUTHORIZED.code,
];

/**
 * Код начатой анкеты в «На мне»: анкета открыта и не закончена (`getMyAnswer`) —
 * показ: сколько вопросов осталось и курс (не прочитан — без него). Задача о
 * себе: `take` пуст. Задачи нет — `refs` не по схеме, анкета закончена, закрыта
 * или не этого человека; прочий отказ экран задач показывает сам. Вид дела —
 * новый или перенесённый — отличается только тем, где в `refs` анкета.
 *
 * @see ./questionnaire-task.pcode.test.ts
 */
export class QuestionnaireTaskPlugCode extends PlugCode<Plug> {
  private constructor(private readonly anketaOf: AnketaOf) {
    super();
  }

  static ofCourse(): QuestionnaireTaskPlugCode {
    return new QuestionnaireTaskPlugCode((refs) => {
      const known = v.safeParse(
        CourseQuestionnaireTaskRefs.questionnaire,
        refs,
      );
      if (!known.success) return undefined;
      const { askedId, courseId } = known.output;
      return { questionnaireId: askedId, courseId };
    });
  }

  static ofMoved(): QuestionnaireTaskPlugCode {
    return new QuestionnaireTaskPlugCode((refs) => {
      const known = v.safeParse(CourseQuestionnaireTaskRefs.moved, refs);
      return known.success ? known.output : undefined;
    });
  }

  override readonly commands: PlugCommands<Plug> = {
    abandon: ({ data }) => ({ questionnaireId: data.questionnaireId }),
  };

  override readonly go: PlugGoes<Plug> = {
    continue: ({ data }) =>
      QuestionnaireScreenDef.at({ questionnaireId: data.questionnaireId }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugAnswer<Plug>> {
    const anketa = this.anketaOf(given.refs);
    if (!anketa) return undefined;
    const { questionnaireId, courseId } = anketa;
    const mine = await read(GetMyAnswerUcDef, { askedId: questionnaireId });
    if (!mine.ok) return GONE.includes(mine.error.code) ? undefined : mine;
    const { answer, round } = mine.value;
    if (round.closed || answer.state === 'finished') return undefined;
    const courseTitle =
      courseId === undefined ? undefined : await CourseTitle.of(courseId, read);
    return {
      data: {
        ...{ questionnaireId, remaining: answer.left },
        ...(courseTitle && { courseTitle }),
        total: new QuestionnaireSteps(answer).all.length,
      },
      take: {},
    };
  }
}
