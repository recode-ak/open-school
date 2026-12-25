import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewStreamStudentsStoryDef } from '../../streams/view-stream-students/view-stream-students.story';
import { StudentOutcomeScreenDef } from './student-outcome.screen';
// gen:imports

/**
 * Итог студента: один экран. После итога — туда, откуда пришёл, с заметкой
 * (исход `decided`); итоги подряд — карточка следующего студента, «⬅️ К
 * студенту» — карточка студентов потока (`viewStreamStudents`, связь
 * `leads`). Вход — «🎯 Итог» на прогрессе студента и карточке студентов,
 * вариант «🏁 Поставить итог» задачи «Пора поставить итог» в «Моих задачах»
 * (вклад `outcomeDueTask`) и `/link`.
 */
export const SetStudentOutcomeStoryDef = StoryDef.define({
  name: 'setStudentOutcome',
  label: 'Итог студента',
  description:
    'Ментор потока ставит студенту итог по модулю или меняет его; каждое решение подтверждается, студент получает сообщение. После итога — туда, откуда пришёл; итоги подряд — карточка следующего.',
  hint: 'Поставь итог по модулю',
  callers: ['user'],
  goal: 'чтобы зафиксировать результат студента, а студент о нём узнал',
  start: StudentOutcomeScreenDef,
  screens: [
    StudentOutcomeScreenDef,
    // gen:screens
  ],
  outcomes: {
    decided: {
      label: 'Итог поставлен',
      description:
        'Ментор поставил или сменил итог: возврат туда, откуда пришёл, с заметкой итога.',
      exits: [
        StudentOutcomeScreenDef.exits.set,
        StudentOutcomeScreenDef.exits.changed,
      ],
    },
  },
  leads: (): readonly AnyStoryDef[] => [ViewStreamStudentsStoryDef],
});
