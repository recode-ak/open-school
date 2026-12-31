import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import type { StudentView } from '@o-scl/domain/stream/contract';
import { PolicyDef, type ReadonlyAr, Rule } from 'dmg-core';
import type { WishAr } from './wish.ar';

/** Контекст правил желания: желание, над которым действие. */
export type WishCtx = { readonly wish: ReadonlyAr<WishAr> };

/** Контекст чтения анкеты: запись-заявка и её поток; записи нет — пусто. */
export type RequestQuestionnaireCtx = {
  readonly request?: {
    readonly userId: string;
    readonly moduleId: string;
    readonly mentorId: string;
    /** Заявка ждёт решения — `requested`. */
    readonly category: StudentView['outcome']['category'];
  };
};

/** Субъект прав на анкету: вопросы ролей — у `OpenSchoolSubject`. */
type ReaderSubject = Pick<OpenSchoolSubject, 'uuid' | 'isSchoolOrganizer'>;

const isAuthor = Rule.of({
  name: 'isAuthor',
  label: 'Автор желания',
  denyMessage: 'Отменить желание может только его автор.',
  check: (subject: { readonly uuid: string }, ctx: WishCtx) =>
    ctx.wish.isOwnedBy(subject.uuid),
});

const isSchoolOrganizer = Rule.of({
  name: 'isSchoolOrganizer',
  label: 'Организатор школы',
  denyMessage: 'Анкету читают организаторы школы.',
  check: (subject: ReaderSubject) => subject.isSchoolOrganizer(),
});

const isRequestMentor = Rule.of({
  name: 'isRequestMentor',
  label: 'Ментор потока заявки, пока она ждёт',
  denyMessage: 'Анкету читает ментор потока, пока заявка ждёт решения.',
  check: (subject: ReaderSubject, { request }: RequestQuestionnaireCtx) =>
    request?.category === 'requested' && request.mentorId === subject.uuid,
});

const isApplicant = Rule.of({
  name: 'isApplicant',
  label: 'Сам подавший заявку',
  denyMessage: 'Свою анкету читает тот, кто её заполнил.',
  check: (subject: ReaderSubject, { request }: RequestQuestionnaireCtx) =>
    request?.userId === subject.uuid,
});

/**
 * Права на желания. Создание — без правила: желание всегда выражается
 * за вызывающего (`userId` берётся из субъекта, не из входа), поэтому UC
 * создания ссылаются на `allowAll`. Уникальность активного желания —
 * не право, а доменное правило: `WishRules.rules.unique` (D-40).
 * Анкета курса персональная (D-OS-32).
 */
export const WishPolicy = PolicyDef.define({
  name: 'wish',
  label: 'Права на желания',
  description:
    'Кто может управлять желанием: только его автор. Анкету курса читают тот, кто её заполнил, организаторы школы и ментор потока, пока заявка ждёт решения.',
  rules: {
    canCancel: isAuthor,
    canReadRequestQuestionnaire: Rule.anyOf(
      {
        name: 'canReadRequestQuestionnaire',
        label:
          'Сам подавший, организатор школы или ментор потока, пока заявка ждёт',
        denyMessage:
          'Анкету читают тот, кто её заполнил, организаторы школы и ментор потока, пока заявка ждёт решения.',
      },
      isSchoolOrganizer,
      isRequestMentor,
      isApplicant,
    ),
  },
});
