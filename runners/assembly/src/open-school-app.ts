import {
  CourseJsonRepo,
  type CourseRepo,
  createCourseModule,
  LessonJsonRepo,
  type LessonRepo,
  ModuleJsonRepo,
  type ModuleRepo,
  StepJsonRepo,
  type StepRepo,
} from '@o-scl/be-course';
import { createDossierModule } from '@o-scl/be-dossier';
import {
  createMemberModule,
  MemberJsonRepo,
  type MemberRepo,
} from '@o-scl/be-member';
import {
  createPeerReviewModule,
  ReviewCampaignJsonRepo,
  type ReviewCampaignRepo,
  ReviewJsonRepo,
  type ReviewRepo,
} from '@o-scl/be-peer-review';
import {
  createQuestionnaireModule,
  QuestionnaireJsonRepo,
  type QuestionnaireRepo,
} from '@o-scl/be-questionnaire';
import {
  createStreamModule,
  EnrollmentAttemptJsonRepo,
  GroupParticipantJsonRepo,
  GroupReviewJsonRepo,
  GroupSetupJsonRepo,
  GroupSetupSlot,
  type StreamDeps,
  StreamJsonRepo,
  StreamNumeratorJsonRepo,
  StreamTopicsSlot,
  StudentJsonRepo,
} from '@o-scl/be-stream';
import { createTaskModule, TaskJsonRepo, type TaskRepo } from '@o-scl/be-task';
import { createUserModule, UserJsonRepo, type UserRepo } from '@o-scl/be-user';
import { createWishModule, WishJsonRepo, type WishRepo } from '@o-scl/be-wish';
import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { DossierModuleDef } from '@o-scl/domain/dossier/contract';
import { MemberModuleDef } from '@o-scl/domain/member/contract';
import { PeerReviewModuleDef } from '@o-scl/domain/peer-review/contract';
import {
  QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS,
  QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  STREAM_SELF_TOUCHED_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { TaskModuleDef } from '@o-scl/domain/task/contract';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { WishModuleDef } from '@o-scl/domain/wish/contract';
import { LocalZone } from '@o-scl/kernel';
import type { AnyModuleDef, Identified, Timestamp } from 'dmg-core';
import {
  ApiApp,
  type AppContext,
  type Clock,
  type EventBus,
  InProcEventBus,
  InProcInbox,
  InProcJobScheduler,
  InProcOutbox,
  InProcReplayStore,
  JsonlOperationLog,
  type ModuleFactory,
} from 'dmg-core/app';
import { appClock } from './app-clock';
import { ConsoleLogger } from './console-logger';
import { DATA_FILES, JOB_RUNS_FILE, OPLOG_DIR } from './data-layout';
import { JobRunJsonRepo } from './infra/job-run-json-repo';
import type { Logger } from './logger';
import type {
  OpenSchoolAppEnv,
  OpenSchoolAppPorts,
  OpenSchoolAppResolver,
} from './open-school-app.types';
import { OpenSchoolCallerResolver } from './open-school-caller-resolver';
import { createSchool, type School } from './school';
import { SchoolRoster } from './school/school-roster';

/**
 * Приложение open-school — корень сборки (D-50): по окружению строит
 * репозитории `<dbDir>/…`, приложение DMG (все модули по `dependsOn` на своих
 * репозиториях), шину DMG, планировщик заданий модулей и держатель порта тем
 * (`streamTopics`). Наружу отдаёт приложение DMG (`apiApp`), шину DMG
 * (`eventBus`), школу и резолвер `callers`. Контроллеры и транспорт строит
 * раннер.
 */
export class OpenSchoolApp {
  /** Приложение DMG — единственный вход в модули (D-49). */
  readonly apiApp: ApiApp<Identified>;
  /** Шина DMG: подписка по Def, публикация конвертов. */
  readonly eventBus: EventBus;
  readonly school: School;
  /** Часы приложения: по ним идут модули, задания и экраны. */
  readonly now: Clock;
  /** Модули приложения: их задания — `jobs` Def. */
  readonly modules: readonly AnyModuleDef[];
  readonly appResolver: OpenSchoolAppResolver;
  readonly callers: OpenSchoolCallerResolver;
  /**
   * Порт тем группы студентов: раннер привязывает адаптер бота после
   * сборки мессенджера; до привязки вызовы отказывают — поток без темы.
   */
  readonly streamTopics: StreamTopicsSlot;
  /**
   * Порт настроек группы студентов: раннер привязывает адаптер бота; до
   * привязки проверка группы молчит (сборка без бота).
   */
  readonly groupSetup: GroupSetupSlot;

  /** Задания модулей по расписанию (D-71): запускает `start()`, снимает `stop()`. */
  private readonly scheduler: InProcJobScheduler;
  /** История прогонов заданий: точка отсчёта расписания после перевода часов. */
  private readonly jobRuns: JobRunJsonRepo;
  /** Имена заданий модулей — ключи истории прогонов. */
  private readonly jobNames: readonly string[];
  /** Очередь перевзводов: каждый ждёт предыдущий. */
  private rescheduling: Promise<void> = Promise.resolve();
  /** `stop()` вызван — перевзвод не запускает планировщик снова. */
  private stopping = false;

  constructor(env: OpenSchoolAppEnv, ports: OpenSchoolAppPorts = {}) {
    const { dbDir } = env;

    if (env.mode === 'production' && ports.school) {
      throw new Error(
        'Порт school в production: списки школы задаёт статика сборки',
      );
    }
    if (env.mode === 'production' && ports.eventBus) {
      throw new Error('Порт eventBus в production: шину создаёт сборка');
    }
    if (env.mode === 'production' && ports.clock) {
      throw new Error('Порт clock в production: часы — системные');
    }

    const school = createSchool({
      communityGroup: env.communityGroup,
      studentGroup: env.studentGroup,
      ...ports.school,
    });
    const roster = new SchoolRoster(
      school.mentors,
      school.organizers,
      school.studentGroup.inviteUrl,
    );

    const logger = ports.logger ?? new ConsoleLogger();
    const bus = ports.eventBus ?? new InProcEventBus(logger);
    const clock = ports.clock ?? appClock;
    const appResolver: OpenSchoolAppResolver = {
      logger,
      mode: env.mode,
      eventBus: bus,
      school,
    };

    // ══ Peer-review: репозитории кампаний и отзывов (DMG) ══
    const reviewCampaignRepo = new ReviewCampaignJsonRepo(
      `${dbDir}/${DATA_FILES['review-campaign']}`,
    );
    const reviewRepo = new ReviewJsonRepo(`${dbDir}/${DATA_FILES.review}`);

    // Держатель порта тем: адаптер бота привяжется после сборки мессенджера.
    const streamTopics = new StreamTopicsSlot();
    // Держатель порта настроек группы: адаптер бота привяжется там же.
    const groupSetup = new GroupSetupSlot();

    // ══ DMG: модули по `dependsOn` — каждый на своих репозиториях ══
    const context = OpenSchoolApp.dmgContext(env, bus, clock, logger);
    const dmg = OpenSchoolApp.dmgApp(context, {
      users: new UserJsonRepo(`${dbDir}/${DATA_FILES.user}`),
      members: new MemberJsonRepo(`${dbDir}/${DATA_FILES.member}`),
      courses: new CourseJsonRepo(`${dbDir}/${DATA_FILES.course}`),
      modules: new ModuleJsonRepo(`${dbDir}/${DATA_FILES.module}`),
      lessons: new LessonJsonRepo(`${dbDir}/${DATA_FILES.lesson}`),
      steps: new StepJsonRepo(`${dbDir}/${DATA_FILES.step}`),
      wishes: new WishJsonRepo(`${dbDir}/${DATA_FILES.wish}`),
      tasks: new TaskJsonRepo(`${dbDir}/${DATA_FILES.task}`),
      questionnaires: new QuestionnaireJsonRepo(
        `${dbDir}/${DATA_FILES.questionnaire}`,
      ),
      campaigns: reviewCampaignRepo,
      reviews: reviewRepo,
      streams: new StreamJsonRepo(`${dbDir}/${DATA_FILES.stream}`),
      students: new StudentJsonRepo(`${dbDir}/${DATA_FILES.student}`),
      attempts: new EnrollmentAttemptJsonRepo(
        `${dbDir}/${DATA_FILES['enrollment-attempt']}`,
      ),
      participants: new GroupParticipantJsonRepo(
        `${dbDir}/${DATA_FILES['group-participant']}`,
      ),
      groupReviews: new GroupReviewJsonRepo(
        `${dbDir}/${DATA_FILES['group-review']}`,
      ),
      groupSetups: new GroupSetupJsonRepo(
        `${dbDir}/${DATA_FILES['group-setup']}`,
      ),
      streamNumerators: new StreamNumeratorJsonRepo(
        `${dbDir}/${DATA_FILES['stream-numerator']}`,
      ),
      schoolId: school.id,
      school: roster,
      // День старта потока — день школы: зона приходит из сборки.
      schoolZone: LocalZone.of(school.timeZone),
      // Срок жизни темы завершённого потока — свойство школы.
      topicLifetimeDays: school.topicLifetimeDays,
      // Срок пересмотра выпускника — тоже свойство школы.
      alumniReviewMonths: school.alumniReviewMonths,
      // Последний номер потока «до системы»: первый новый поток школы — 10.
      streamNumberBase: school.streamNumberBase,
      topics: streamTopics,
      groupSetup,
    });

    const startDelayMs = ports.jobStartDelayMs;

    this.jobRuns = new JobRunJsonRepo(`${dbDir}/${JOB_RUNS_FILE}`, logger);
    this.jobNames = dmg.modules.flatMap((m) => m.jobs.map((j) => j.name));
    this.scheduler = new InProcJobScheduler({
      api: dmg.api,
      modules: dmg.modules,
      clock,
      logger,
      store: this.jobRuns,
      ...(startDelayMs === undefined ? {} : { startDelayMs }),
    });

    this.apiApp = dmg.api;
    this.eventBus = bus;
    this.school = school;
    this.now = clock;
    this.modules = dmg.modules;
    this.appResolver = appResolver;
    this.callers = new OpenSchoolCallerResolver(dmg.api, roster);
    this.streamTopics = streamTopics;
    this.groupSetup = groupSetup;

    // Реакции модулей — на шину до первого `dispatch` (события UC идут в outbox).
    dmg.api.subscribe();
  }

  /** Запускает периодические задания модулей (D-71). */
  start(): void {
    this.stopping = false;
    this.scheduler.start();
  }

  /**
   * Останавливает задания: новых прогонов нет, обещание — после идущих
   * прогонов и записи их истории (D-149). Перевзвод после неё не идёт.
   */
  async stop(): Promise<void> {
    this.stopping = true;
    await this.rescheduling;
    await this.scheduler.stop();
  }

  /**
   * Перевзводит задания после перевода часов тестового мира (dev `/clock`):
   * таймер прогона идёт по реальному времени, и скачок часов его не приближает.
   * Задание без истории прогонов получает точку отсчёта `before` — момент до
   * перевода, иначе ему не от чего считать упущенный запуск. Перезапуск
   * планировщика догоняет каждое упущенное задание одним прогоном через
   * стартовую задержку. Вызовы — по очереди: следующий ждёт предыдущий
   * (`stop()` планировщика ждёт идущие прогоны, D-149); после `stop()`
   * сборки перевзвода нет. В проде часы не переводятся — метод не вызывается.
   */
  rescheduleJobs(before: Timestamp): Promise<void> {
    const run = this.rescheduling.then(() => this.reschedule(before));
    // Очередь не рвётся на отказе: его получает вызывающий.
    this.rescheduling = run.catch(() => {});
    return run;
  }

  private async reschedule(before: Timestamp): Promise<void> {
    if (this.stopping) return;
    for (const name of this.jobNames) {
      if ((await this.jobRuns.getLastRunAt(name)) === undefined) {
        await this.jobRuns.setLastRunAt(name, before);
      }
    }
    await this.scheduler.stop();
    if (!this.stopping) this.scheduler.start();
  }

  /**
   * Контекст приложения для модулей DMG: шина DMG, outbox и inbox в процессе
   * (D-47), часы корня сборки, логгер приложения, JSONL-лог операций
   * `<dbDir>/oplog`, отсев повторов команд (D-56) — переданный или в памяти.
   */
  private static dmgContext(
    env: OpenSchoolAppEnv,
    bus: EventBus,
    clock: Clock,
    logger: Logger,
  ): AppContext {
    return {
      bus,
      outbox: new InProcOutbox(bus),
      inbox: new InProcInbox(),
      clock,
      logger,
      mode: env.mode,
      oplog: new JsonlOperationLog(`${env.dbDir}/${OPLOG_DIR}`, {
        retainDays: 90,
      }),
      replay: env.replay ?? new InProcReplayStore({ clock }),
    };
  }

  /**
   * Приложение DMG: все модули по `dependsOn` — `user`, `member`, `course`,
   * `wish`, `peer-review` (кампании), `questionnaire`, `stream`, `dossier`, `task` —
   * на своих репозиториях, собранные `ApiApp` пакета (D-50). `modules` — их
   * Def для планировщика заданий (D-71).
   */
  private static dmgApp(
    context: AppContext,
    repos: {
      readonly users: UserRepo;
      readonly members: MemberRepo;
      readonly courses: CourseRepo;
      readonly modules: ModuleRepo;
      readonly lessons: LessonRepo;
      readonly steps: StepRepo;
      readonly wishes: WishRepo;
      readonly tasks: TaskRepo;
      readonly questionnaires: QuestionnaireRepo;
      readonly campaigns: ReviewCampaignRepo;
      readonly reviews: ReviewRepo;
      readonly streams: StreamDeps['streams'];
      readonly students: StreamDeps['students'];
      readonly participants: StreamDeps['participants'];
      readonly groupReviews: StreamDeps['groupReviews'];
      readonly streamNumerators: StreamDeps['streamNumerators'];
      readonly attempts: StreamDeps['attempts'];
      readonly schoolId: string;
      readonly school: StreamDeps['school'];
      readonly schoolZone: StreamDeps['schoolZone'];
      readonly topicLifetimeDays: StreamDeps['topicLifetimeDays'];
      readonly alumniReviewMonths: StreamDeps['alumniReviewMonths'];
      readonly streamNumberBase: StreamDeps['streamNumberBase'];
      readonly topics: StreamDeps['topics'];
      readonly groupSetups: StreamDeps['groupSetups'];
      readonly groupSetup: StreamDeps['groupSetup'];
    },
  ) {
    const factories: ModuleFactory<Identified>[] = [
      {
        def: UserModuleDef,
        create: (deps) => createUserModule({ ...deps, users: repos.users }),
      },
      {
        def: MemberModuleDef,
        create: (deps) =>
          createMemberModule({ ...deps, members: repos.members }),
      },
      {
        def: CourseModuleDef,
        create: (deps) =>
          createCourseModule({
            ...deps,
            courses: repos.courses,
            modules: repos.modules,
            lessons: repos.lessons,
            steps: repos.steps,
          }),
      },
      {
        def: QuestionnaireModuleDef,
        create: (deps) =>
          createQuestionnaireModule({
            ...deps,
            questionnaires: repos.questionnaires,
          }),
      },
      {
        def: StreamModuleDef,
        create: (deps) =>
          createStreamModule({
            ...deps,
            streams: repos.streams,
            students: repos.students,
            participants: repos.participants,
            groupReviews: repos.groupReviews,
            streamNumerators: repos.streamNumerators,
            attempts: repos.attempts,
            schoolId: repos.schoolId,
            school: repos.school,
            schoolZone: repos.schoolZone,
            topicLifetimeDays: repos.topicLifetimeDays,
            alumniReviewMonths: repos.alumniReviewMonths,
            streamNumberBase: repos.streamNumberBase,
            topics: repos.topics,
            groupSetups: repos.groupSetups,
            groupSetup: repos.groupSetup,
          }),
      },
      {
        def: WishModuleDef,
        create: (deps) => createWishModule({ ...deps, wishes: repos.wishes }),
      },
      {
        def: PeerReviewModuleDef,
        create: (deps) =>
          createPeerReviewModule({
            ...deps,
            campaigns: repos.campaigns,
            reviews: repos.reviews,
          }),
      },
      {
        def: DossierModuleDef,
        create: (deps) => createDossierModule(deps),
      },
      {
        def: TaskModuleDef,
        create: (deps) =>
          createTaskModule({
            ...deps,
            tasks: repos.tasks,
            // Виды со своей цепочкой касаний объявляют их владельцы (D-OS-19).
            selfTouchedKinds: [
              ...STREAM_SELF_TOUCHED_TASK_KINDS,
              ...QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS,
            ],
          }),
      },
    ];
    return {
      api: new ApiApp<Identified>(context, factories),
      modules: factories.map((f) => f.def),
    };
  }
}
