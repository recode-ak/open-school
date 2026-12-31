import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { StudentOutcomeSchema } from '../shared/campaign-fields';

const RelationField = F.picklist(
  ['mentor', 'student', 'classmate'],
  'Кем автор приходится адресату: ментор, студент или соученик',
);

/** Кто сказал: человек и кем он приходится адресату. Слов здесь нет. */
const AuthorVo = v.object({
  personId: F.uuid('автора'),
  relation: RelationField,
});

/**
 * События отметки о круге. Уходят одной записью с отметкой, поэтому второго о том
 * же круге нет.
 */
export const RoundMarkEvents = EventDef.define('peer-review.round-mark', {
  told: {
    label: 'О человеке сказали в круге отзывов',
    description:
      'Круг отзывов в polis закрылся, и об этом человеке в нём кто-то написал. Одно событие на человека, сколько бы ни было авторов; самих слов в событии нет, они в polis. Потребитель — сообщение «Новый отзыв».',
    payload: v.object({
      roundId: F.uuid('круга в polis'),
      recipientId: F.uuid('того, о ком сказали'),
      authors: v.pipe(v.array(AuthorVo), v.description('Кто о нём сказал')),
      streamId: F.uuid('потока'),
      subjectId: F.uuid('студента, о чьей учёбе круг'),
      subjectOutcome: StudentOutcomeSchema,
    }),
  },
  missed: {
    label: 'Круг отзывов закрылся, а отзыва нет',
    description:
      'У круга отзывов вышел срок, а этот человек не написал и не пропустил. Одно событие на человека, той же записью, что и `told`; круг, который закрыла школа, его не даёт. Потребитель — сообщение «Окно закрылось».',
    payload: v.object({
      roundId: F.uuid('круга в polis'),
      askedId: F.uuid('строки спрошенного: по ней открывают его ответ'),
      personId: F.uuid('того, кто не написал'),
      closedAt: F.timestamp('когда круг закрылся'),
      streamId: F.uuid('потока'),
      subjectId: F.uuid('студента, о чьей учёбе круг'),
    }),
  },
  lastDay: {
    label: 'Последний день круга отзывов',
    description:
      'До конца круга отзывов осталось не больше суток, а этот человек ещё не написал и не пропустил. Одно событие на человека за круг, только днём; самих слов в событии нет. Потребитель — сообщение «Остался один день».',
    payload: v.object({
      roundId: F.uuid('круга в polis'),
      askedId: F.uuid('строки спрошенного: по ней открывают его ответ'),
      personId: F.uuid('того, кому напоминают'),
      expiresAt: F.timestamp('когда круг закроется'),
      streamId: F.uuid('потока'),
      subjectId: F.uuid('студента, о чьей учёбе круг'),
    }),
  },
  revised: {
    label: 'Отзыв изменён',
    description:
      'Автор исправил отзыв в закрытом круге или написал его впервые (`isFirst`). Одно событие — тому, чей отзыв правили, хотя в ответе автора сказано и о других; самих слов в событии нет. Только днём: ночная правка ждёт утра в отметке, и сколько бы их ни было, событие одно.',
    payload: v.object({
      roundId: F.uuid('круга в polis'),
      recipientId: F.uuid('того, чей отзыв изменён'),
      authorId: F.uuid('автора отзыва'),
      relation: RelationField,
      streamId: F.uuid('потока'),
      isFirst: v.optional(
        F.boolean(
          'Отзыва автора об этом человеке не было: он новый; нет — исправлен прежний',
        ),
      ),
    }),
  },
  ownWord: {
    label: 'Рядом с отзывом дописали своё',
    description:
      'Человек, о ком сказали в закрытом круге, дописал рядом своё или изменил его. По событию каждому, кто о нём сказал; самих слов в событии нет. Только днём, как и `revised`.',
    payload: v.object({
      roundId: F.uuid('круга в polis'),
      recipientId: F.uuid('автора отзыва: ему и сообщают'),
      personId: F.uuid('того, кто дописал'),
      streamId: F.uuid('потока'),
    }),
  },
});
