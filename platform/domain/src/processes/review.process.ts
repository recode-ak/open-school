import { ProcessDef } from 'dmg-core';
import { OpenSchoolActors } from '../open-school.actors';
import {
  CloseLeftRoundErDef,
  CloseReturnedRoundsJobDef,
  OpenMissedRoundsJobDef,
  OpenReviewRoundErDef,
  RemindLastDayJobDef,
  TellMissedRoundsJobDef,
  TellNightRoundsJobDef,
  TellRoundErDef,
} from '../peer-review/contract';

/**
 * Окно отзывов. Сами отзывы — круг в polis: пишут и отправляют их его
 * операциями, а на этап операцию внешнего модуля не поставить (MAN-17), поэтому
 * здесь — что делает школа.
 */
export const ReviewProcessDef = ProcessDef.define({
  name: 'review',
  label: 'Отзывы',
  description: 'Открыто сказать друг другу, как прошла учёба.',
  actors: OpenSchoolActors,
  outcomes: { closed: 'Окно отзывов закрылось' },
  stages: {
    opened: {
      label: 'Открывается окно отзывов',
      description:
        'После итога и после ухода. Об одном уходе из потока окно бывает один раз: ушёл снова — второго нет.',
      who: ['program'],
      operations: [OpenReviewRoundErDef, OpenMissedRoundsJobDef],
      next: [{ when: 'студенту и ментору пришла задача', to: 'writing' }],
    },
    writing: {
      label: 'Пишут отзывы',
      description:
        'После итога студент пишет ментору и соученикам, после ухода — только ментору; ментор пишет студенту. Отзыв можно не писать; написанный — переписать до «Готово». Кто не нажал «Готово», тому в последний день приходит напоминание.',
      who: ['student', 'mentor', 'program'],
      operations: [
        RemindLastDayJobDef,
        CloseLeftRoundErDef,
        CloseReturnedRoundsJobDef,
      ],
      next: [
        { when: 'оба нажали «Готово»', to: 'told' },
        { when: 'прошло 3 дня', to: 'told' },
        { when: 'ушедший вернулся раньше', to: 'told' },
      ],
    },
    told: {
      label: 'Отзывы открыты',
      description:
        'Отправленные отзывы видят все. Тому, о ком написали, приходит сообщение; кто не успел до срока, узнаёт, что окно закрылось. Ночью сообщений нет — они приходят утром.',
      who: ['program'],
      operations: [
        TellRoundErDef,
        TellNightRoundsJobDef,
        TellMissedRoundsJobDef,
      ],
      next: [{ when: 'всем сказано', outcome: 'closed' }],
    },
  },
});
