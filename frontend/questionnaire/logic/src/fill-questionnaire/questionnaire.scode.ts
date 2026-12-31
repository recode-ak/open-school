import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { COURSE_ROUND_PART } from '@o-scl/domain/wish/contract';
import { NOT_NOW_TEXTS, QuestionnaireScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  type ParamsOf,
  ScreenCode,
} from 'dmg-ui';
import { PickedMarks } from '../shared/picked-marks';
import { QuestionnairePlace } from '../shared/questionnaire-place';
import { QuestionnaireReply } from '../shared/questionnaire-reply';
import { QuestionnaireSteps } from '../shared/questionnaire-steps';
import type { AnswerCourse, Said } from '../shared/questionnaire-steps.types';

type Screen = typeof QuestionnaireScreenDef;
type Data = DataOf<Screen>;
type Params = ParamsOf<Screen>;

/**
 * Код экрана «Анкета»: одно чтение `getMyAnswer` на открытие, состояние
 * выбирают ход ответа и адрес (`QuestionnairePlace`), доступны только действия
 * своего состояния. Ответ уходит с кодом вопроса из данных: устаревшая кнопка
 * упирается в `ANSWER_OFF_PATH`, и экран перечитывается. После записи адрес
 * ведёт на следующий вопрос — по ходу, который вернул polis: ответ мог сменить
 * ветку. Повтор нажатия отсекает ревизия экрана.
 *
 * @see ./questionnaire.scode.test.ts
 */
export class QuestionnaireScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    begin: { done: ({ params }) => this.at(params) },
    reconsider: {
      command: ({ params }) => this.mine(params),
      done: () => QuestionnaireScreenDef.exits.reconsidered.with(),
      caught: ({ params }, error) =>
        this.stay(params, error) ?? QuestionnaireScreenDef.at(params),
    },
    pick: {
      command: ({ params, data, input }) =>
        this.save(params, data, this.reply(data).choice([input.code])),
      done: ({ params, data, input }, output) =>
        this.chosen(params, data, [input.code], output),
      caught: ({ params }, error) =>
        this.stay(params, error) ?? this.at(params, params.at),
    },
    mark: {
      done: ({ params, data, input }) => {
        const { code, options } = this.question(data);
        const picked = PickedMarks.toggle(
          options,
          this.marked(data),
          input.code,
        );
        const { questionnaireId } = params;
        return QuestionnaireScreenDef.at({ questionnaireId, at: code, picked });
      },
    },
    next: {
      command: ({ params, data }) =>
        this.save(params, data, this.reply(data).choice(this.marked(data))),
      done: ({ params, data }, output) =>
        this.chosen(params, data, this.marked(data), output),
      caught: ({ params }, error) =>
        this.stay(params, error) ?? this.at(params, params.at),
    },
    write: {
      command: ({ params, data, input }) =>
        this.save(params, data, this.reply(data).words(input.text)),
      done: ({ params, data }, output) => this.after(params, data, output),
      caught: ({ params }) => this.at(params, params.at),
    },
    prev: { done: ({ params, data }) => this.at(params, data.previous) },
    keep: { done: ({ params, data }) => this.at(params, data.next) },
    skip: { done: ({ params, data }) => this.at(params, data.next) },
    complete: {
      command: ({ params }) => this.mine(params),
      done: ({ params }) => this.at(params),
      caught: ({ params }, error) =>
        this.stay(params, error) ?? this.at(params),
    },
    abandon: {
      command: ({ params }) => this.mine(params),
      done: () => QuestionnaireScreenDef.exits.abandoned.with(),
      caught: ({ params }, error) =>
        this.stay(params, error) ?? QuestionnaireScreenDef.at(params),
    },
    finish: { done: () => QuestionnaireScreenDef.exits.completed.with() },
    leave: { done: () => QuestionnaireScreenDef.exits.abandoned.with() },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    begin: ({ data }) => this.when(data.intro === true),
    reconsider: ({ data }) => this.when(data.intro === true),
    pick: ({ data }) => this.when(this.isChoice(data, 'single')),
    mark: ({ data }) => this.when(this.isChoice(data, 'multiple')),
    prev: ({ data }) => this.when(!data.intro && data.previous !== undefined),
    next: ({ data }) =>
      this.when(
        this.isChoice(data, 'multiple') &&
          this.marked(data).length > 0 &&
          !this.isAsRecorded(data),
      ),
    keep: ({ data }) =>
      this.when(
        this.isAsking(data) &&
          !data.question?.clarifying &&
          data.question?.answer !== undefined &&
          this.isAsRecorded(data),
      ),
    skip: ({ data }) =>
      this.when(this.isAsking(data) && data.question?.clarifying === true),
    write: ({ data }) =>
      this.when(
        this.isAsking(data) &&
          (data.question?.clarifying === true ||
            data.question?.kind === 'text'),
      ),
    complete: ({ data }) => this.when(data.status === 'ready'),
    abandon: ({ data }) =>
      this.when(data.status === 'ready' || this.isAsking(data)),
    finish: ({ data }) => this.when(data.status === 'completed'),
    leave: ({ data }) => this.when(data.status === 'abandoned'),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const mine = await read(GetMyAnswerUcDef, {
      askedId: params.questionnaireId,
    });
    return mine.ok
      ? ok(new QuestionnairePlace(mine.value, params).data())
      : mine;
  }

  /** polis не ответил: то же место с отметками и просьбой повторить. */
  private stay(params: Params, { code }: DomainError) {
    if (!Object.hasOwn(NOT_NOW_TEXTS, code)) return undefined;
    const to = QuestionnaireScreenDef.at(params);
    return { to, note: QuestionnaireScreenDef.notes.notNow.with() };
  }

  /** Тот же экран на вопросе `at`; не назван — на первом без ответа. */
  private at({ questionnaireId }: Params, at?: string, clarify?: true) {
    return QuestionnaireScreenDef.at({
      questionnaireId,
      ...(at !== undefined && { at }),
      ...(clarify && { clarify }),
    });
  }

  private mine({ questionnaireId }: Params) {
    return { questionnaireId };
  }

  private save({ questionnaireId }: Params, data: Data, said: Said) {
    const { code: question } = this.question(data);
    return {
      ...{ askedId: questionnaireId, part: COURSE_ROUND_PART },
      ...{ question, said },
    };
  }

  /** После выбора: к нему просят уточнение — тот же вопрос, иначе следующий. */
  private chosen(
    params: Params,
    data: Data,
    options: readonly string[],
    course: AnswerCourse,
  ) {
    return this.reply(data).unclear(options) === undefined
      ? this.after(params, data, course)
      : this.at(params, this.question(data).code, true);
  }

  private after(params: Params, data: Data, course: AnswerCourse) {
    const { code } = this.question(data);
    return this.at(params, new QuestionnaireSteps(course).after(code));
  }

  private reply(data: Data) {
    return new QuestionnaireReply(this.question(data));
  }

  /** Доступность действий с вопросом уже гарантирует, что он есть. */
  private question({ question }: Data) {
    if (!question) throw new Error('questionnaire без вопроса');
    return question;
  }

  /** Человек стоит на вопросе, а не на приглашении. */
  private isAsking({ question, intro }: Data): boolean {
    return question !== undefined && !intro;
  }

  /** Стоит на выборе этого вида, и уточнения сейчас не ждут. */
  private isChoice(data: Data, kind: 'single' | 'multiple'): boolean {
    const { question } = data;
    return (
      this.isAsking(data) && question?.kind === kind && !question.clarifying
    );
  }

  /** Что отмечено сейчас: отметки адреса или записанный ответ. */
  private marked({ marks = [] }: Data): string[] {
    return marks.filter(({ chosen }) => chosen).map(({ code }) => code);
  }

  /** Отметок нет или они равны записанному: «След.» ничего не пишет. */
  private isAsRecorded(data: Data): boolean {
    const { marks, question } = data;
    const recorded = question?.answer?.codes ?? [];
    return !marks || PickedMarks.same(this.marked(data), recorded);
  }

  private when(shown: boolean) {
    return shown ? Availability.yes() : Availability.hidden();
  }
}
