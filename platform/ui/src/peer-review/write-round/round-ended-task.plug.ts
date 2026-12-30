import { REVIEW_ROUND_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { NOT_RECEIVED } from '../../not-received';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { reviewCount } from '../shared/review-data';
import { ReviewRoundScreenDef } from '../shared/review-round.screen';
import { roundMoment } from '../shared/review-round-data';

/** Ментору о студенте и студенту о себе — первая строка без окончания. */
const MENTOR = '✍️ {name} — учёба в потоке «{streamTitle}» закончилась';
const STUDENT = '✍️ Учёба в потоке «{streamTitle}» закончилась';

/** Карточка окна отзывов: одна на «закончил» и «ушёл», ментору и студенту. */
export const ROUND_TASK_CARD = {
  socket: TaskKindSocketDef,
  reads: [GetMyAnswerUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    askedId: F.uuid('строки спрошенного — адрес окна'),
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
        v.description('Кому писать; написано всем — поля нет'),
      ),
    ),
    name: v.optional(
      v.pipe(
        v.string(),
        v.description('Имя студента — ментору; профиля нет — «Студент»'),
      ),
    ),
    written: v.optional(
      v.pipe(
        v.boolean(),
        v.description('Записан хоть один отзыв, а «Готово» не нажато'),
      ),
    ),
    done: v.optional(reviewCount('Сколько отзывов записано')),
    total: v.optional(reviewCount('О скольких спрашивают')),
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
      {
        when: 'written',
        text: '📝 Отзыв записан, но ещё не отправлен. Когда закончишь — нажми «Готово».',
        else: 'Отзывы сможет прочесть любой в школе.',
      },
    ],
    facts: [
      { when: 'until', text: '✍️ Написано: {done} из {total}' },
      { when: 'until', text: '📅 Окно закроется: {until}' },
    ],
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
        'Открывает окно отзывов: кому написать, что записано и «Готово».',
      hint: 'Выбрать, кому написать, и нажать «Готово»',
      effect: 'откроется окно отзывов этого потока',
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
  },
} as const;

/**
 * Окно отзывов в «На мне», когда студент закончил учёбу: дело ментора и
 * студента. Уходит с «Готово», по сроку и когда ответили все.
 */
export const RoundEndedTaskPlugDef = PlugDef.define({
  name: 'roundEndedTask',
  label: 'Отзывы: учёба закончена',
  description:
    'Задача «На мне»: учёба студента закончилась, окно отзывов открыто — написать и нажать «Готово».',
  key: REVIEW_ROUND_TASK_KINDS.ended,
  ...ROUND_TASK_CARD,
});
