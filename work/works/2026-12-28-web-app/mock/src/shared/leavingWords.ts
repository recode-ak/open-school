/** Слова об уходе и возврате: одни в обеих концепциях, дословно школьные. */
import type { LeftDetails } from '../../data/mock.types.ts';
import type { Return } from './leaving.ts';
import type { PauseOffer } from './pause.ts';
import { dayTitle } from './time.ts';
import { days } from './words.ts';

// --- До ухода ---

export const leaveTitle = 'Покинуть учёбу?';
export const leaveEffect =
  'Прогресс сохранится, но ментор больше не будет тебя сопровождать.';
/** В наборе проходить ещё нечего: о прогрессе ни слова. */
export const leaveEffectEnrolled =
  'Ментору придёт уведомление. Записаться снова можно, пока идёт набор.';
export const leaveSession = 'Занятие закроется, вернуть его будет нельзя.';
export const leaveNote = 'Захочешь вернуться — попросишься обратно, решит ментор.';

/** Пауза рядом с уходом: что она даёт или почему её сейчас не взять. */
export const pauseInstead = (
  offer: PauseOffer,
): { readonly action: string | null; readonly note: string } => {
  if (offer.kind === 'none') {
    const reasons = {
      'in-session': 'Паузу можно взять, когда завершишь занятие.',
      finished: 'Пауза не нужна: программа пройдена, итог поставит ментор.',
      'no-days': `Все ${days(offer.total)} паузы на этот поток взяты.`,
    } as const;
    return { action: null, note: reasons[offer.reason] };
  }
  return offer.kind === 'extend'
    ? {
        action: 'Продлить паузу',
        note: `Сейчас она по ${dayTitle(offer.after)}. Есть ещё ${days(offer.left)}.`,
      }
    : {
        action: 'Взять паузу',
        note: `Есть ${days(offer.left)}. Пока идёт пауза, не напишем, что учёба стоит.`,
      };
};

// --- После ухода ---

export const leftTitle = (cause: LeftDetails['cause']): string =>
  cause === 'inactivity' ? 'Ты перестал учиться' : 'Ты покинул учёбу';

/** `fresh` — в день ухода: уведомление ментору — новость, а не прошлое. */
export const farewell = (back: Return, fresh: boolean): string => {
  if (back.kind === 'enroll-again') return fresh ? 'Ментору придёт уведомление.' : '';
  return fresh ? 'Прогресс сохранён, ментору придёт уведомление.' : 'Прогресс сохранён.';
};

export const wayBack = (back: Return): string => {
  if (back.kind === 'closed')
    return 'Поток завершён, вернуться в него нельзя. Новый поток: открой курс и выбери поток.';
  const here =
    back.kind === 'enroll-again'
      ? 'запишись снова, пока идёт набор'
      : 'попросись обратно, решит ментор';
  return `Захочешь вернуться: в этот поток — ${here}; в другой — открой курс и выбери поток.`;
};

export const returnTerms =
  'Ментор получит просьбу и решит. Примет — продолжишь с того же шага, прогресс сохранён.';

export const leavesGroup =
  'Группа студентов школы — для тех, кто учится, поэтому бот выводит тебя из неё; вернёшься в поток — войдёшь снова.';

export const reviewsLine = (until: string): string =>
  `Неделю, до ${dayTitle(until)}, ты и ментор можете написать отзывы друг о друге.`;
