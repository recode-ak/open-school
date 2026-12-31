import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { DossierModuleDef } from '@o-scl/domain/dossier/contract';
import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { TaskModuleDef } from '@o-scl/domain/task/contract';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { WishModuleDef } from '@o-scl/domain/wish/contract';

/** Модули приложения, чьи агрегаты хранятся в `DB_DIR` (у `dossier` агрегатов нет). */
export const DATA_MODULES = [
  UserModuleDef,
  MemberModuleDef,
  CourseModuleDef,
  WishModuleDef,
  PeerReviewModuleDef,
  StreamModuleDef,
  DossierModuleDef,
  TaskModuleDef,
] as const;

/**
 * Раскладка каталога данных `DB_DIR`: где лежит каждый файл относительно него.
 * Единый источник путей для `OpenSchoolApp` (репозитории) и `DataDirAudit` (контрольное
 * чтение); ключи `DATA_FILES` — имена агрегатов из `*ModuleDef.aggregates`.
 */
export const DATA_FILES = {
  user: 'users/users.json',
  member: 'members/members.json',
  course: 'courses/courses.json',
  module: 'courses/modules.json',
  lesson: 'courses/lessons.json',
  step: 'courses/steps.json',
  // Сами анкеты — в polis; прежний `questionnaires/` не читает и не пишет никто.
  wish: 'wish/wishes.json',
  'review-campaign': 'peer-review/campaigns.json',
  review: 'peer-review/reviews.json',
  // Сами круги — в polis.
  'round-mark': 'peer-review/round-marks.json',
  stream: 'streams/streams.json',
  student: 'streams/students.json',
  'enrollment-attempt': 'streams/enrollment-attempts.json',
  'group-participant': 'streams/group-participants.json',
  'group-review': 'streams/group-reviews.json',
  'group-setup': 'streams/group-setups.json',
  'stream-numerator': 'streams/stream-numerators.json',
  'study-day': 'streams/study-days.json',
  'student-report': 'streams/student-reports.json',
  // Сами задачи — в polis, прежний файл — `OLD_TASKS_FILE`.
  'task-mark': 'task/marks.json',
} as const satisfies Readonly<Record<string, string>>;

/**
 * Прежние задачи школы. Приложение файл не пишет, а `DataDirGuard` смотрит, был
 * ли он: нужен откату (`tasks-move.ts back` из `v0.43.1`). Уборка — D-DEBT-73.
 */
export const OLD_TASKS_FILE = 'task/tasks.json';

/**
 * Отметка, что прежние задачи перенесены в polis: её поставил `tasks-move.ts`,
 * снимает откат. Имя ищет в `runners` гейт `scripts/deploy.sh`, и прежний тоже:
 * убрать его — закрыть себе выкатку. Уборка — D-DEBT-73.
 */
export const TASKS_MOVED_FILE = 'task/moved-to-polis.json';

/**
 * Прежние отзывы и анкеты школы: сами круги — в polis. По этим файлам идёт
 * перенос (`scripts/rounds-move.ts`), и с ними же откат на `v0.43.1`: до уборки
 * их не правят и не удаляют. Уборка — D-DEBT-82.
 */
export const OLD_ROUND_FILES = {
  windows: 'peer-review/campaigns.json',
  reviews: 'peer-review/reviews.json',
  questionnaires: 'questionnaires/questionnaires.json',
} as const;

/**
 * Отметка, что они перенесены: её ставит `rounds-move.ts mark`, снимает `unmark`.
 * Имя ищет в `runners` гейт `scripts/deploy.sh`: убрать его — закрыть себе
 * выкатку. Уборка — D-DEBT-82.
 */
export const ROUNDS_MOVED_FILE = 'peer-review/rounds-moved.json';

/**
 * Школьные половины потоков; кто ведёт и на каком этапе — в polis. Файл `stream`
 * с потоками целиком читают только примеры мира без сервиса polis.
 */
export const STREAM_RECORDS_FILE = 'streams/stream-records.json';

/** Половины потоков-примеров — как у студентов, см. `STUDENT_EXAMPLES_FILE`. */
export const STREAM_EXAMPLES_FILE = 'streams/stream-examples.json';

/**
 * Школьные половины записей студентов; участие и исход — в polis. Файл `student`
 * с записями целиком читают только примеры мира без сервиса polis.
 */
export const STUDENT_RECORDS_FILE = 'streams/student-records.json';

/**
 * Половины примеров, когда сервиса polis нет: каждый запуск делает их заново из
 * файла `student`, поэтому с записями школы они не смешаны.
 */
export const STUDENT_EXAMPLES_FILE = 'streams/student-examples.json';

/**
 * Отметки о записях в целях студентов — второй файл агрегата `student-report`: в
 * его главном файле запись без учебного проекта уронила бы `v0.40.0` чтение
 * всех. Уборка — D-DEBT-80.
 */
export const STUDENT_GOAL_REPORTS_FILE = 'streams/student-goal-reports.json';

/**
 * Файлы, без которых каталог не годен к работе (людей — пока они в каталоге, а не в
 * сервисе): людей бот завёл бы с первой
 * записью заново и потери не заметил, без участников не узнал бы никого (хранилище
 * отказывает). Остальных у новой установки ещё нет.
 */
export const REQUIRED_FILES = [
  'user',
  'member',
] as const satisfies readonly (keyof typeof DATA_FILES)[];

/**
 * Место в шине polis, до которого школа прочла вести (`FeedReader`). Потеря не
 * страшна: первым делом читатель сверит все дела.
 */
export const POLIS_FEED_FILE = 'feed/polis.json';

/** Манифест тестового мира: его пишет посев (`seed:fixtures`), в живых данных его нет. */
export const WORLD_FILE = 'world.json';

/** История прогонов заданий (`JobRunJsonRepo`) — не агрегат. */
export const JOB_RUNS_FILE = 'jobs/last-runs.json';

/** Счёт вопросов и расхода агента (`AgentUsageFile`) — не агрегат. */
export const AGENT_USAGE_FILE = 'agent/usage.json';

/**
 * Запись вопросов первой недели (`AgentWeekLog`), уборка — D-DEBT-63. Каталог
 * свой: бэкап его не берёт (`EXCLUDE` в `scripts/backup.sh`).
 */
export const AGENT_WEEK_FILE = 'agent-week/questions.jsonl';

/**
 * Копия людей бота на случай сбоя сервиса: её пишет подключение `open-users`, не
 * агрегат. Файл — одному процессу: скриптам этот путь не давать.
 */
export const USERS_COPY_FILE = 'users/users-copy.json';

/** Каталог JSONL-лога операций DMG. */
export const OPLOG_DIR = 'oplog';
