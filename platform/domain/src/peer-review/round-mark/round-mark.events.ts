import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { StudentOutcomeSchema } from '../shared/campaign-fields';

/** Кто сказал: человек и кем он приходится адресату. Слов здесь нет. */
const AuthorVo = v.object({
  personId: F.uuid('автора'),
  relation: F.picklist(
    ['mentor', 'student', 'classmate'],
    'Кем автор приходится адресату: ментор, студент или соученик',
  ),
});

/**
 * События отметки о круге. Уходят одной записью с отметкой, поэтому второго о том
 * же круге нет.
 */
export const RoundMarkEvents = EventDef.define('peer-review.round-mark', {
  told: {
    label: 'О человеке сказали в круге отзывов',
    description:
      'Круг отзывов в polis закрылся, и об этом человеке в нём кто-то написал. Одно событие на человека, сколько бы ни было авторов; самих слов в событии нет, они в polis. Потребителя пока нет: будет сообщение «Новый отзыв».',
    payload: v.object({
      roundId: F.uuid('круга в polis'),
      recipientId: F.uuid('того, о ком сказали'),
      authors: v.pipe(v.array(AuthorVo), v.description('Кто о нём сказал')),
      streamId: F.uuid('потока'),
      subjectId: F.uuid('студента, о чьей учёбе круг'),
      subjectOutcome: StudentOutcomeSchema,
    }),
  },
});
