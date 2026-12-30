import { COURSE_ROUND_PART, findCoursePool } from '@o-scl/domain/wish/contract';
import type { QuestionnaireQuestion, QuestionnaireScreenDef } from '@o-scl/ui';
import type { DataOf, ParamsOf } from 'dmg-ui';
import { OptionLine } from './option-line';
import { QuestionnaireReply } from './questionnaire-reply';
import { QuestionnaireSteps } from './questionnaire-steps';
import type { MyAnswer, QuestionStep, Said } from './questionnaire-steps.types';

type Data = DataOf<typeof QuestionnaireScreenDef>;
type OptionRow = NonNullable<Data['picks']>[number];
type Params = ParamsOf<typeof QuestionnaireScreenDef>;

/**
 * Где человек стоит в анкете и что там видит: ответ polis и адрес → данные
 * экрана. Слова курса до первого вопроса и после «Готово» — из пула школы.
 *
 * @see ../fill-questionnaire/questionnaire.scode.test.ts
 */
export class QuestionnairePlace {
  constructor(
    private readonly mine: MyAnswer,
    private readonly params: Params,
  ) {}

  data(): Data {
    const { answer, round } = this.mine;
    const pool = findCoursePool(round.occasion.key);
    if (answer.state === 'finished') {
      const completionText = pool?.completionText;
      return { status: 'completed', ...(completionText && { completionText }) };
    }
    if (round.closed) return { status: 'abandoned' };
    const steps = new QuestionnaireSteps(answer);
    const step = steps.current(this.params.at);
    if (!step) {
      const previous = steps.last();
      return { status: 'ready', ...(previous && { previous }) };
    }
    const inviteText = pool?.inviteText;
    const previous = steps.before(step.code);
    const next = steps.after(step.code);
    return {
      status: 'in_progress',
      ...(this.params.intro && { intro: true }),
      ...(inviteText && { inviteText }),
      ...this.asked(step, steps),
      ...(previous && { previous }),
      ...(next && { next }),
    };
  }

  /** Вопрос и строки его вариантов. */
  private asked(
    step: QuestionStep,
    steps: QuestionnaireSteps,
  ): Pick<Data, 'question' | 'picks' | 'marks'> {
    const question = this.questionOf(step, steps);
    const rows = this.rowsOf(question);
    return {
      question,
      ...(question.kind === 'single' && { picks: rows }),
      ...(question.kind === 'multiple' && { marks: rows }),
    };
  }

  private questionOf(
    { code, said }: QuestionStep,
    steps: QuestionnaireSteps,
  ): QuestionnaireQuestion {
    const asks = this.mine.sheet.parts
      .find((part) => part.code === COURSE_ROUND_PART)
      ?.questions.find((each) => each.code === code);
    if (!asks) throw new Error(`анкета: вопроса ${code} нет в её листе`);
    const { kind, text, options = [], max = 1 } = asks;
    const answer = said && QuestionnairePlace.answerOf(said);
    const choice = max > 1 ? 'multiple' : 'single';
    const question: QuestionnaireQuestion = {
      ...{ code, text, kind: kind === 'words' ? 'text' : choice },
      options: options.map(({ code, label, clarify }) => ({
        ...{ code, label },
        ...(clarify && { withText: true }),
      })),
      ...{ index: steps.indexOf(code) + 1, total: steps.all.length },
      ...(answer && { answer }),
    };
    const { clarify, at } = this.params;
    const isAsked =
      new QuestionnaireReply(question).unclear(answer?.codes ?? []) !==
      undefined;
    return clarify && at === code && isAsked
      ? { ...question, clarifying: true }
      : question;
  }

  /** Пропуск — не ответ: вопрос показываем пустым. */
  private static answerOf(said: Said): QuestionnaireQuestion['answer'] {
    if ('words' in said) return { codes: [], words: said.words };
    if (!('options' in said)) return undefined;
    const { options: codes, clarify } = said;
    return { codes, ...(clarify && { clarify }) };
  }

  /**
   * Отмечено записанное, а у множественного — отметки адреса, если их правили
   * на этом вопросе; на шаге уточнения выбор уже записан.
   */
  private rowsOf(question: QuestionnaireQuestion): OptionRow[] {
    const { kind, options, answer, clarifying } = question;
    const { at = question.code, picked } = this.params;
    const isMarking =
      kind === 'multiple' && !clarifying && at === question.code;
    const chosen = (isMarking && picked) || (answer?.codes ?? []);
    return options.map(({ code, label }) => {
      const isChosen = chosen.includes(code);
      const clarified = isChosen ? answer?.clarify?.[code] : undefined;
      return {
        ...{ code, label, line: OptionLine.of(label, clarified) },
        chosen: isChosen,
      };
    });
  }
}
