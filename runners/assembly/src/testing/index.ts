/** Кто: мир `organizer-tasks` в `runners/bot/tests/worlds`. Зачем: строит id участника группы и читает посеянный файл; раннер не импортирует backend (ARC-08, ARC-14). */
/** Кто: `streamTasksOf` тестов бота. Зачем: задачи потока лежат в его полисе. */
export {
  DerivedPolisIds,
  GroupParticipantId,
  GroupParticipantJsonRepo,
} from '@o-scl/be-stream';
export {
  STREAM_EXAMPLES_FILE,
  STREAM_RECORDS_FILE,
  STUDENT_EXAMPLES_FILE,
  STUDENT_RECORDS_FILE,
} from '../data-layout';
/** Кто: мир бота с молчащим polis (`OpenSchoolWorld`). Зачем: у школы с сервисом polis полис называет сборка. */
export { PolisExamples } from '../examples/polis-examples';
export { TestOpenSchoolApp } from './test-open-school-app';
