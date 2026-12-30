/**
 * Вход `testing` модуля `stream` для тестов вне модуля (TST-07). Здесь —
 * только то, чего нет в контракте (`…/stream/contract`): формы записей
 * потока и студента на диске (`StreamStatus` — в контракте, не дублируется),
 * хелперы занятия в записи студента, состояние паузы без пауз и планы шагов
 * в polis.
 */

/** Миры бота: запись потока на диске (`streams.json`). */
export type { GroupParticipantState } from './group-participant/group-participant.state';
export type { StreamState } from './stream/stream.state';
/** Тесты потребителей: полис потока и состав потока целиком (`getStreamMembers`). */
export {
  streamMembersOf,
  streamPolisOf,
} from './stream/stream-members.fixture';
/** Тесты сборки: школьная половина потока на диске (`stream-records.json`). */
export type { StreamRecordState } from './stream/stream-record.types';
/**
 * Миры бота: занятие в записи студента — открытое и закрытое. Тесты UI и
 * миры: состояние паузы без пауз — обязательное поле ответов
 * `getStudentProgress` и `getStudentIdle`.
 */
export {
  closedSession,
  NO_PAUSE,
  openSession,
} from './student/student.fixture';
/** Миры бота: запись студента на диске (`students.json`). */
export type { StudentState } from './student/student.state';
/** Тесты сборки: планы шагов в polis — чтобы дописать к ним свои шаги. */
export { StudentPolisSteps } from './student/student-polis-steps';
/** Тесты сборки: школьная половина записи на диске (`student-records.json`). */
export type { StudentRecordState } from './student/student-record.types';
