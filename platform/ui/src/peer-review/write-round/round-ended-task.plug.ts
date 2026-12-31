import { REVIEW_ROUND_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { NOT_RECEIVED } from '../../not-received';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { roundMoment } from '../shared/review-round-data';
import { ReviewWordsScreenDef } from '../shared/review-words.screen';
import { ReviewRoundsScreenDef } from '../write-round-reviews/review-rounds.screen';

/** Ментору о студенте и студенту о себе — первая строка без окончания. */
const MENTOR = '✍️ {name} — учёба в потоке «{streamTitle}» закончилась';
const STUDENT = '✍️ Учёба в потоке «{streamTitle}» закончилась';

/** Карточка окна отзывов: одна на «закончил» и «ушёл», ментору и студенту. */
export const ROUND_TASK_CARD = {
  socket: TaskKindSocketDef,
  reads: [GetMyAnswerUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    askedId: F.uuid('строки спрошенного — адрес окна'),
    firstId: v.optional(
      F.uuid('того, о ком пишут первым; polis молчит — поля нет'),
    ),
    streamTitle: v.pipe(
      v.string(),
      v.description('Название потока; не прочитано — слова об этом'),
    ),
    heading: v.optional(
      v.pipe(
        v.picklist([
          'mentor',
          'mentor_advanced',
          'mentor_not_advanced',
          'mentor_unfinished',
          'mentor_self',
          'mentor_stopped',
          'subject',
          'subject_advanced',
          'subject_not_advanced',
          'subject_unfinished',
          'subject_self',
          'subject_stopped',
        ]),
        v.description(
          'Кто пишет и чем кончилась учёба; polis молчит — поля нет',
        ),
      ),
    ),
    whom: v.optional(
      v.pipe(
        v.picklist(['student', 'mentor', 'everyone']),
        v.description('Кому писать; polis молчит — поля нет'),
      ),
    ),
    name: v.optional(
      v.pipe(
        v.string(),
        v.description('Имя студента — ментору; профиля нет — «Студент»'),
      ),
    ),
    until: v.optional(roundMoment('Когда окно закроется')),
  }),
  texts: {
    title: {
      by: 'heading',
      cases: {
        mentor: MENTOR,
        mentor_advanced: `${MENTOR}: модуль пройден`,
        mentor_not_advanced: `${MENTOR}: модуль пройден, но не освоен`,
        mentor_unfinished: `${MENTOR}: модуль не пройден`,
        mentor_self: `${MENTOR}: студент покинул учёбу`,
        mentor_stopped: `${MENTOR}: студент перестал учиться`,
        subject: STUDENT,
        subject_advanced: `${STUDENT}: модуль пройден`,
        subject_not_advanced: `${STUDENT}: модуль пройден, но не освоен`,
        subject_unfinished: `${STUDENT}: модуль не пройден`,
        subject_self: '✍️ Ты покинул учёбу в потоке «{streamTitle}»',
        subject_stopped: '✍️ Ты перестал учиться в потоке «{streamTitle}»',
      },
      else: `✍️ Отзывы по потоку «{streamTitle}»: ${NOT_RECEIVED}`,
    },
    lines: [
      {
        by: 'whom',
        cases: {
          student: 'Напиши, что получалось и над чем стоит поработать.',
          mentor: 'Напиши ментору, что было полезно и что мешало.',
          everyone:
            'Напиши ментору и тем, кто учился с тобой, что было полезно и что мешало. Можно написать не всем.',
        },
      },
    ],
    facts: [{ when: 'until', text: '📅 Окно закроется: {until}' }],
    // Без точки: «Новая задача» ставит свою точку в конце строки.
    notice: {
      by: 'whom',
      cases: {
        student: 'отзыв о студенте — {name}, окно закроется: {until}',
        mentor:
          'учёба в потоке «{streamTitle}» закончилась — напиши отзыв ментору, окно закроется: {until}',
        everyone:
          'учёба в потоке «{streamTitle}» закончилась — напиши отзывы, окно закроется: {until}',
      },
      else: 'отзывы по потоку «{streamTitle}»',
    },
  },
  variants: {
    write: {
      label: '✍️ Написать отзыв',
      description:
        'Открывает ввод отзыва: студенту — о менторе, ментору — о студенте; не прочитано, о ком, — «Мои отзывы».',
      hint: 'Написать отзыв или пропустить',
      effect: 'откроется ввод отзыва',
      to: (): readonly AnyScreenDef[] => [
        ReviewWordsScreenDef,
        ReviewRoundsScreenDef,
      ],
    },
  },
} as const;

/**
 * Окно отзывов в «На мне», когда студент закончил учёбу: дело ментора и
 * студента. Уходит, когда ответ закончен, и по сроку.
 */
export const RoundEndedTaskPlugDef = PlugDef.define({
  name: 'roundEndedTask',
  label: 'Отзывы: учёба закончена',
  description:
    'Задача «На мне»: учёба студента закончилась, окно отзывов открыто — написать или пропустить.',
  key: REVIEW_ROUND_TASK_KINDS.ended,
  ...ROUND_TASK_CARD,
});
