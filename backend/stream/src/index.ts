// Кто: сборщики миров тестов (`runners/bot/tests/worlds`). Зачем: id записи участника в мире — по правилу прикладного слоя, формулу не копируют.
export { GroupParticipantId } from './group-participant/group-participant-id';
export { GroupSetupSlot } from './group-setup/group-setup.slot';
export type {
  GroupSetupFailure,
  GroupSetupPort,
} from './group-setup/group-setup.types';
export * from './infra';
export type { SchoolPolis } from './polis/school-polis.types';
// DMG: модуль stream
export * from './stream.module';
export { StreamTopicsFake } from './topics/stream-topics.fake';
export { StreamTopicsSlot } from './topics/stream-topics.slot';
export type {
  StreamTopicsPort,
  TopicFailure,
  TopicOutcome,
} from './topics/stream-topics.types';
