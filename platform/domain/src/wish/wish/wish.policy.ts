import type { StudentView } from '@o-scl/domain/stream/contract';
import { PolicyDef, type ReadonlyAr, Rule } from 'dmg-core';
import type { WishAr } from './wish.ar';

/** Контекст правил желания: желание, над которым действие. */
export type WishCtx = { readonly wish: ReadonlyAr<WishAr> };

/**
 * Контекст права на анкету подавшего заявку: запись-заявка и её поток из
 * модуля потоков (`load` UC); записи или потока нет — `request` нет.
 */
export type RequestQuestionnaireCtx = {
  readonly request?: {
    readonly userId: string;
    readonly streamId: string;
    readonly moduleId: string;
    readonly mentorId: string;
    /** Категория исхода записи; заявка ждёт решения — `requested`. */
    readonly category: StudentView['outcome']['category'];
  };
};

const isRequestMentor = Rule.of({
  name: 'isRequestMentor',
  label: 'Ментор потока заявки, пока она ждёт',
  denyMessage:
    'Анкету подавшего видит ментор потока, пока заявка ждёт решения.',
  check: (subject: { readonly uuid: string }, ctx: RequestQuestionnaireCtx) =>
    ctx.request?.category === 'requested' &&
    ctx.request.mentorId === subject.uuid,
});

const isAuthor = Rule.of({
  name: 'isAuthor',
  label: 'Автор желания',
  denyMessage: 'Отменить желание может только его автор.',
  check: (subject: { readonly uuid: string }, ctx: WishCtx) =>
    ctx.wish.isOwnedBy(subject.uuid),
});

/**
 * Права на желания. Создание — без правила: желание всегда выражается
 * за вызывающего (`userId` берётся из субъекта, не из входа), поэтому UC
 * создания ссылаются на `allowAll`. Уникальность активного желания —
 * не право, а доменное правило: `WishRules.rules.unique` (D-40). Анкету
 * курса подавшего заявку читает ментор потока записи, пока заявка ждёт.
 */
export const WishPolicy = PolicyDef.define({
  name: 'wish',
  label: 'Права на желания',
  description:
    'Кто может управлять желанием: только его автор; анкету курса подавшего заявку читает ментор потока, пока заявка ждёт.',
  rules: {
    canCancel: isAuthor,
    canReadRequestQuestionnaire: isRequestMentor,
  },
});
