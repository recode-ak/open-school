// Кто: сборщики миров тестов (`runners/bot/tests/worlds`). Зачем: id записи участника в мире — по правилу прикладного слоя, формулу не копируют.

// Кто: контрольное чтение каталога данных (`DataDirAudit` в сборке). Зачем: записи половин — не агрегаты, их схем в `StreamModuleDef` нет.
export { StreamRecordState, StudentRecordState } from '@o-scl/domain/stream';
// Кто: сборка (`@o-scl/assembly`). Зачем: id окна отзывов — тем же выводом из ключа, что у записей потоков.
export { DeterministicId } from './deterministic-id';
// Кто: сборка (`@o-scl/assembly`). Зачем: примеры потоков и участия в мире без сервиса polis.
export { ExampleStreamJsonRepo } from './examples/example-stream.json-repo';
export { ExampleStudentJsonRepo } from './examples/example-student.json-repo';
export { StreamExamples } from './examples/stream-examples';
export { GroupParticipantId } from './group-participant/group-participant-id';
export { GroupSetupSlot } from './group-setup/group-setup.slot';
export type {
  GroupSetupFailure,
  GroupSetupPort,
} from './group-setup/group-setup.types';
export * from './infra';
export { DerivedPolisIds } from './polis/derived-polis-ids';
export type { SchoolPolis } from './polis/school-polis.types';
export { StreamPolisReader } from './polis/stream-polis-reader';
export { StreamPolisSteps } from './polis/stream-polis-steps';
// Кто: перенос прошлых потоков (`scripts/polis-past.ts`). Зачем: разовая команда, в домене ей не место; уборка — D-DEBT-64.
export type { StepsOutcome } from './polis/stream-polis-steps.types';
// Кто: перенос учёбы (`scripts/study-past.ts`). Зачем: разовая команда, в домене ей не место; уборка — D-DEBT-71.
export { UnknownRefusal } from './polis/unknown-refusal';
export { PastStreams } from './polis-past/past-streams';
export type {
  PastDay,
  PastIds,
  PastNow,
  PastPlan,
  PastStep,
  PastStreamAbout,
} from './polis-past/polis-past.types';
// Кто: переход на половины и откат (`scripts/streams-switch.ts`). Зачем: разовая команда, в домене ей не место; уборка — D-DEBT-64.
export { PolisSwitch } from './polis-switch/polis-switch';
export type {
  HalfFiles,
  StreamHalves,
  StreamRows,
  SwitchComparison,
  SwitchDifference,
  SwitchDifferenceKind,
} from './polis-switch/polis-switch.types';
// DMG: модуль stream
export * from './stream.module';
export { StudyPast } from './study-past/study-past';
export type {
  StudyPastCall,
  StudyPastCount,
  StudyPastLinked,
  StudyPastLinks,
  StudyPastPlan,
  StudyPastSource,
  StudyPastVersion,
} from './study-past/study-past.types';
export { StudyPastRecords } from './study-past/study-past-records';
export { StreamTopicsFake } from './topics/stream-topics.fake';
export { StreamTopicsSlot } from './topics/stream-topics.slot';
export type {
  StreamTopicsPort,
  TopicFailure,
  TopicOutcome,
} from './topics/stream-topics.types';
