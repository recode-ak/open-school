import { COURSE_ROUND_PART } from '@o-scl/domain/wish/contract';
import type { MovedSaid, OldQuestionnaire } from './rounds-move.types';

type Question = OldQuestionnaire['questionPool']['questions'][number];
type Choice = Extract<Question, { type: 'choice' }>;
type Answer = OldQuestionnaire['answers'][number];
type Said = MovedSaid['said'];

/**
 * Ответы прежней анкеты на вопросы из неё самой — по порядку вопросов: ответ
 * ветки идёт после того, который её открыл. Чего polis не хранит, то названо:
 * ответ на скрытый вопрос снят, несвязная запись — отказ.
 *
 * @see ./old-answers.test.ts
 */
export class OldAnswers {
  readonly said: readonly MovedSaid[];
  /** Показанные вопросы без ответа, коды. */
  readonly missing: readonly string[];
  /** Вопросы погасшей ветки, на которые ответ есть, коды. */
  readonly hidden: readonly string[];
  /** Почему записи верить нельзя: коды, без слов. */
  readonly problems: readonly string[];

  constructor({ questionPool, answers }: OldQuestionnaire) {
    const { questions } = questionPool;
    const told = new Map(answers.map((it) => [it.questionCode, it]));
    const shown = OldAnswers.shownOf(questions, told);
    const codes = questions.map(({ questionCode }) => questionCode);
    const said: MovedSaid[] = [];
    const missing: string[] = [];
    const problems: string[] = [];
    for (const asks of shown) {
      const { questionCode: question } = asks;
      const answer = told.get(question);
      if (!answer) {
        missing.push(question);
        continue;
      }
      const words = OldAnswers.saidOf(asks, answer);
      if (typeof words === 'string') problems.push(`${question}: ${words}`);
      else {
        const at = answer.answeredAt;
        said.push({ part: COURSE_ROUND_PART, question, said: words, at });
      }
    }
    if (told.size < answers.length) problems.push('два ответа на один вопрос');
    for (const code of told.keys()) {
      if (!codes.includes(code)) problems.push(`${code}: такого вопроса нет`);
    }
    this.said = said;
    this.missing = missing;
    this.problems = problems;
    this.hidden = codes.filter(
      (code) =>
        told.has(code) &&
        !shown.some(({ questionCode }) => questionCode === code),
    );
  }

  /** Вопросы на пути: условие смотрит на показанный вопрос выше. */
  private static shownOf(
    questions: readonly Question[],
    told: ReadonlyMap<string, Answer>,
  ): readonly Question[] {
    const shown: Question[] = [];
    for (const asks of questions) {
      const { condition } = asks;
      const isOpen = shown.some(
        ({ questionCode }) => questionCode === condition?.questionCode,
      );
      const picked =
        told.get(condition?.questionCode ?? '')?.answerCode.split(',') ?? [];
      const isPicked = condition?.answerCodes.some((it) => picked.includes(it));
      if (!condition || (isOpen && isPicked)) shown.push(asks);
    }
    return shown;
  }

  /** Строка — почему ответ не разобрать. */
  private static saidOf(asks: Question, answer: Answer): Said | string {
    if (asks.type === 'choice') return OldAnswers.choiceOf(asks, answer);
    const { answerText: words } = answer;
    return words === undefined ? 'нет слов ответа' : { words };
  }

  /** Коды выбранного лежат через запятую, слова — уточнение к «Другому». */
  private static choiceOf(
    { answers, multiple }: Choice,
    { answerCode, answerText }: Answer,
  ): Said | string {
    const options = answerCode.split(',');
    const known = answers.map((it) => it.answerCode);
    if (!options.every((code) => known.includes(code))) {
      return 'такого варианта нет';
    }
    if (!multiple && options.length > 1) return 'выбрано больше одного';
    if (answerText === undefined) return { options };
    const clarified = answers.find(
      (it) => it.withText && options.includes(it.answerCode),
    );
    return clarified
      ? { options, clarify: { [clarified.answerCode]: answerText } }
      : 'уточнение не к чему отнести';
  }
}
