/** Кто: мир `organizer-tasks` в `runners/bot/tests/worlds`. Зачем: строит id участника группы и читает посеянный файл; раннер не импортирует backend (ARC-08, ARC-14). */
export {
  GroupParticipantId,
  GroupParticipantJsonRepo,
} from '@o-scl/be-stream';
export { SettlingEventBus } from './settling-event-bus';
export { TestOpenSchoolApp } from './test-open-school-app';
