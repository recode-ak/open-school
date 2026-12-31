import type { OpenSchoolApp } from '@o-scl/assembly';
import {
  GetMyAnswerUcDef,
  QuestionnairesModuleDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  FinishCourseQuestionnaireUcDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import type { Result } from 'dmg-core';
import type { SeenMine } from '../rounds-move/rounds-move.types';
import { TrialAnswer } from './trial-answer';
import { TrialStep } from './trial-step';

/** Кого спросили и его строка в круге. */
type Asked = { readonly askedId: string; readonly personId: string };

/**
 * Анкета целиком от имени спрошенного: каждый вопрос на пути и «Готово» — теми
 * же вызовами, что у бота. Вопросы берёт из круга.
 *
 * @see ./open-round.test.ts
 */
export class TrialFill {
  constructor(
    private readonly app: OpenSchoolApp,
    private readonly asked: Asked,
  ) {}

  async run(): Promise<void> {
    const { askedId, personId } = this.asked;
    const { apiApp, callers } = this.app;
    const caller = TrialFill.done(
      'человек',
      await callers.resolve(personId, TrialStep.trace()),
    );
    const polis = QuestionnairesModuleDef;
    const read = GetMyAnswerUcDef.command({ askedId });
    const mine = TrialFill.done(
      GetMyAnswerUcDef.name,
      await apiApp.dispatch(polis, read, caller, TrialStep.trace()),
    );
    let { steps } = mine.answer;
    const tried = new Set<string>();
    for (;;) {
      const step = steps.find(
        ({ state }) => state === 'empty' || state === 'partial',
      );
      if (!step) break;
      const { question = '', part } = step;
      if (tried.has(question))
        throw new Error('ответ записан, а вопрос открыт');
      tried.add(question);
      const said = TrialFill.answerTo(mine, part, question);
      const save = SaveAnswerUcDef.command({ askedId, part, question, said });
      ({ steps } = TrialFill.done(
        SaveAnswerUcDef.name,
        await apiApp.dispatch(polis, save, caller, TrialStep.trace()),
      ));
    }
    const finish = FinishCourseQuestionnaireUcDef.command({
      questionnaireId: askedId,
    });
    TrialFill.done(
      FinishCourseQuestionnaireUcDef.name,
      await apiApp.dispatch(WishModuleDef, finish, caller, TrialStep.trace()),
    );
  }

  private static answerTo({ sheet }: SeenMine, part: string, code: string) {
    const questions =
      sheet.parts.find((each) => each.code === part)?.questions ?? [];
    const question = questions.find((each) => each.code === code);
    if (!question) throw new Error('вопроса на пути нет в листе');
    return new TrialAnswer(questions).to(question);
  }

  private static done<T>(
    what: string,
    res: Result<T, { readonly code: string }>,
  ): T {
    if (res.ok) return res.value;
    throw new Error(`школа, ${what}: ${res.error.code}`);
  }
}
