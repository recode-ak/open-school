import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  GetRespondentViewUcDef,
  QuestionnaireErrors,
  QuestionnaireTaskRefs,
} from '@o-scl/domain/questionnaire/contract';
import { QuestionnaireProgress } from '@o-scl/fe-app';
import {
  QUESTIONNAIRE_WORDS,
  QuestionnaireScreenDef,
  type QuestionnaireTaskPlugDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugCommands,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';

type Plug = typeof QuestionnaireTaskPlugDef;

/** Название анкеты без курса. */
const UNNAMED = 'Анкета';

/**
 * Код начатой анкеты в «Моих задачах»: `refs` задачи — по схеме вида анкеты;
 * анкета в работе и с текущим вопросом (`getRespondentView`) — показ: сколько
 * вопросов осталось (`QuestionnaireProgress`) и курс по `refs` (`getCourse`;
 * курса нет или отказ — без курса). Дело о себе: `take` пуст. Дела нет —
 * `refs` не по схеме, анкета не в работе или без вопроса, отказ `NOT_FOUND`,
 * `ACCESS_DENIED` или `UNAUTHORIZED` (исполнитель без аккаунта — гость);
 * прочий отказ — бросок: экран задач отказывает целиком. «Продолжить» — анкета показа, «Прервать» — `abandon` анкеты
 * показа.
 *
 * @see ./questionnaire-task.pcode.test.ts
 */
export class QuestionnaireTaskPlugCode extends PlugCode<Plug> {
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
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(QuestionnaireTaskRefs.complete, given.refs);
    if (!refs.success) return undefined;
    const { questionnaireId, courseId } = refs.output;
    const view = await read(GetRespondentViewUcDef, { questionnaireId });
    if (!view.ok) {
      const { code } = view.error;
      if (
        code === QuestionnaireErrors.NOT_FOUND.code ||
        code === CoreErrors.ACCESS_DENIED.code ||
        code === CoreErrors.UNAUTHORIZED.code
      ) {
        return undefined;
      }
      throw new Error(`questionnaireTask: отказ чтения анкеты ${code}`);
    }
    const { status, question } = view.value;
    if (status !== 'in_progress' || question === undefined) return undefined;
    const course =
      courseId === undefined
        ? undefined
        : await read(GetCourseUcDef, { courseId });
    const title = course?.ok === true ? course.value.title : undefined;
    return {
      data: {
        questionnaireId,
        about:
          title === undefined ? UNNAMED : QUESTIONNAIRE_WORDS.ofCourse(title),
        courseLine:
          title === undefined ? '' : `${QUESTIONNAIRE_WORDS.course} ${title}`,
        remaining: QuestionnaireProgress.remaining(question),
        total: question.total,
      },
      take: {},
    };
  }
}
