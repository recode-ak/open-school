import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewStreamStudentsStoryDef } from '../../streams/view-stream-students/view-stream-students.story';
import { StudentOutcomeScreenDef } from './student-outcome.screen';
// gen:imports

/**
 * Итог студента: один экран. Любое действие — после успеха или возврата —
 * ведёт к карточке студентов потока (`viewStreamStudents`, связь `leads`).
 * Вход — «🎯 Итог» на прогрессе студента, на карточке студентов и `/link`.
 */
export const SetStudentOutcomeStoryDef = StoryDef.define({
  name: 'setStudentOutcome',
  label: 'Итог студента',
  description:
    'Ментор потока ставит студенту итог по модулю или меняет его; каждое решение подтверждается, студент получает сообщение.',
  hint: 'Поставь итог по модулю',
  callers: ['user'],
  goal: 'чтобы зафиксировать результат студента, а студент о нём узнал',
  start: StudentOutcomeScreenDef,
  screens: [
    StudentOutcomeScreenDef,
    // gen:screens
  ],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [ViewStreamStudentsStoryDef],
});
