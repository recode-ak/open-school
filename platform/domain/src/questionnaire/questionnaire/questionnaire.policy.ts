import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import { PolicyDef, type ReadonlyAr, Rule } from 'dmg-core';
import type { QuestionnaireAr } from './questionnaire.ar';

/** Субъект прав анкеты: вопросы ролей — у `OpenSchoolSubject`. */
type QuestionnaireSubject = Pick<OpenSchoolSubject, 'uuid' | 'isModerator'>;

/** Контекст прав на анкету: анкета, над которой действие. */
export type QuestionnaireCtx = {
  readonly questionnaire: ReadonlyAr<QuestionnaireAr>;
};

/** Контекст прав на список анкет пользователя. */
export type QuestionnairesCtx = { readonly userId: string };

const hasRespondent = Rule.of<QuestionnaireSubject, unknown>({
  name: 'hasRespondent',
  label: 'Человек-респондент',
  denyMessage: 'Анкету можно запустить только за человека-респондента.',
  check: () => true,
});

const isRespondent = Rule.of<QuestionnaireSubject, QuestionnaireCtx>({
  name: 'isRespondent',
  label: 'Респондент анкеты',
  denyMessage: 'Нет доступа к анкете',
  check: (subject, ctx) => ctx.questionnaire.isOf(subject.uuid),
});

const isModerator = Rule.of<QuestionnaireSubject, unknown>({
  name: 'isModerator',
  label: 'Модератор',
  denyMessage: 'Недостаточно прав',
  check: (subject) => subject.isModerator(),
});

const isSelf = Rule.of<QuestionnaireSubject, QuestionnairesCtx>({
  name: 'isSelf',
  label: 'Свой список',
  denyMessage: 'Нет доступа к списку анкет пользователя',
  check: (subject, ctx) => subject.uuid === ctx.userId,
});

/**
 * Права на анкеты. Запуск анкеты — только за человека-респондента;
 * читает и меняет анкету её респондент или модератор; список анкет
 * пользователя — сам пользователь или модератор.
 */
export const QuestionnairePolicy = PolicyDef.define({
  name: 'questionnaire',
  label: 'Права на анкеты',
  description:
    'Кто запускает анкету — человек-респондент; кто читает и меняет — респондент или модератор.',
  rules: {
    hasRespondent,
    isRespondent,
    isModerator,
    canAccess: Rule.anyOf(
      {
        name: 'canAccess',
        label: 'Респондент или модератор',
        denyMessage: 'Нет доступа к анкете',
      },
      isRespondent,
      isModerator,
    ),
    canListFor: Rule.anyOf(
      {
        name: 'canListFor',
        label: 'Свой список или модератор',
        denyMessage: 'Нет доступа к списку анкет пользователя',
      },
      isSelf,
      isModerator,
    ),
  },
});
