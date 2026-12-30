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
  DerivedPolisIds,
  DeterministicId,
  EnrollmentAttemptJsonRepo,
  ExampleStreamJsonRepo,
  ExampleStudentJsonRepo,
  GroupParticipantJsonRepo,
  GroupReviewJsonRepo,
  GroupSetupJsonRepo,
  GroupSetupSlot,
  type SchoolPolis,
  type StreamDeps,
  StreamExamples,
  StreamNumeratorJsonRepo,
  StreamPolisReader,
  StreamRecordJsonRepo,
  StreamTopicsSlot,
  StudentRecordJsonRepo,
  StudentReportJsonRepo,
  StudyDayJsonRepo,
} from '@o-scl/be-stream';
import {
  createTaskModule,
  TaskMarkJsonRepo,
  type TaskMarkRepo,
} from '@o-scl/be-task';
import { createWishModule, WishJsonRepo, type WishRepo } from '@o-scl/be-wish';
import { OpenSchoolAgentManifest, OpenSchoolAppDef } from '@o-scl/domain';
import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { DossierModuleDef } from '@o-scl/domain/dossier/contract';
import {
  MemberModuleDef,
  type OpenSchoolSubject,
} from '@o-scl/domain/member/contract';
import {
  ExpiryHours,
  PEER_REVIEW_TASK_KINDS,
  PeerReviewModuleDef,
} from '@o-scl/domain/peer-review/contract';
import type { TaskTurns } from '@o-scl/domain/projects/contract';
import {
  QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS,
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  ListOwnStudentsUcDef,
  STREAM_SELF_TOUCHED_TASK_KINDS,
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { TaskModuleDef } from '@o-scl/domain/task/contract';
import { WishModuleDef } from '@o-scl/domain/wish/contract';
import { LocalZone } from '@o-scl/kernel';
import type { AnyModuleDef, Identified, Timestamp } from 'dmg-core';
import { AgentModuleDef } from 'dmg-core/agent';
import {
  type AgentModel,
  createAgentModule,
  TalkMemoryRepo,
} from 'dmg-core/agent/app';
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
  type Trace,
} from 'dmg-core/app';
import {
  type OpenPolisSource,
  polis,
  projects,
  reports,
} from 'open-polis/connect';
import { type UsersSource, users } from 'open-users/connect';
import { AgentUsage } from './agent/agent-usage';
import type { AgentAsker, AgentTokens } from './agent/agent-usage.types';
import { AgentUsageFile } from './agent/agent-usage-file';
import { AgentWatch } from './agent/agent-watch';
import { AgentWeekLog } from './agent/agent-week-log';
import { DeepSeekBalance } from './agent/deepseek-balance';
import { DeepSeekModel } from './agent/deepseek-model';
import { DisabledModel } from './agent/disabled-model';
import { OPEN_SCHOOL_AGENT_PROMPT } from './agent/open-school-agent.prompt';
import {
  REQUESTS_PER_QUESTION,
  SchoolAgentModel,
} from './agent/school-agent-model';
import { SchoolOperationTools } from './agent/school-operation-tools';
import { appClock } from './app-clock';
import { ConsoleLogger } from './console-logger';
import {
  AGENT_USAGE_FILE,
  AGENT_WEEK_FILE,
  DATA_FILES,
  JOB_RUNS_FILE,
  OPLOG_DIR,
  STREAM_EXAMPLES_FILE,
  STREAM_RECORDS_FILE,
  STUDENT_EXAMPLES_FILE,
  STUDENT_GOAL_REPORTS_FILE,
  STUDENT_RECORDS_FILE,
} from './data-layout';
import { ExampleTaskNotices } from './examples/example-task-notices';
import { PolisExamples } from './examples/polis-examples';
import { JobRunJsonRepo } from './infra/job-run-json-repo';
import { LockTaskTurns } from './infra/lock-task-turns';
import type { Logger } from './logger';
import type {
  OpenSchoolAppEnv,
  OpenSchoolAppPorts,
  OpenSchoolAppResolver,
} from './open-school-app.types';
import { OpenSchoolCallerResolver } from './open-school-caller-resolver';
import { PolisFeed } from './polis-feed';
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

  /** Модель агента; `stop()` — новых вопросов не брать. */
  readonly agent: SchoolAgentModel;

  /** Счёт вопросов и расхода агента. */
  private readonly agentUsage: AgentUsageFile;
  private readonly agentWeekLog: AgentWeekLog;
  /** Баланс и отчёт недели; модели DeepSeek нет — нет и его. */
  private readonly agentWatch: AgentWatch | undefined;
  /** Модель агента без ключа — о ней говорит `start()`. */
  private readonly agentOff: DisabledModel | undefined;
  /** Задания модулей по расписанию (D-71): запускает `start()`, снимает `stop()`. */
  private readonly scheduler: InProcJobScheduler;
  /** Вести polis; шины нет — нет и их. */
  private readonly polisFeed: PolisFeed | undefined;
  /** Сервис polis есть, а шины нет: «Новая задача» не придёт. */
  private readonly isDeaf: boolean;
  /** Снимает реакции модулей с шины; обещание — после начатых. */
  private readonly unsubscribeReactions: () => Promise<void>;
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
    if (env.mode === 'production' && ports.model) {
      throw new Error('Порт model в production: модель агента — DeepSeek');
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

    // ══ Полис: без сервиса и своих примеров — примеры по файлам каталога ══
    const { polis } = school;
    const examples = OpenSchoolApp.needsExamples(env)
      ? new PolisExamples(dbDir, school, polis)
      : undefined;
    const openPolis = examples?.source(env.openPolis) ?? env.openPolis;

    // ══ Peer-review: репозитории кампаний и отзывов (DMG) ══
    const reviewCampaignRepo = new ReviewCampaignJsonRepo(
      `${dbDir}/${DATA_FILES['review-campaign']}`,
    );
    const reviewRepo = new ReviewJsonRepo(`${dbDir}/${DATA_FILES.review}`);

    // Держатель порта тем: адаптер бота привяжется после сборки мессенджера.
    const streamTopics = new StreamTopicsSlot();
    // Держатель порта настроек группы: адаптер бота привяжется там же.
    const groupSetup = new GroupSetupSlot();

    // ══ Агент: модель по ключу или порту ══
    const schoolZone = LocalZone.of(school.timeZone);
    const agentUsage = new AgentUsageFile(
      `${dbDir}/${AGENT_USAGE_FILE}`,
      logger,
    );
    const usage = new AgentUsage({
      file: agentUsage,
      clock,
      zone: schoolZone,
      logger,
      callers: () => this.callers,
      studies: (caller, trace) => this.studies(caller, trace),
    });
    const agentWeekLog = new AgentWeekLog({
      path: `${dbDir}/${AGENT_WEEK_FILE}`,
      clock,
      logger,
    });
    const model =
      ports.model ??
      OpenSchoolApp.agentModel(env.agent?.apiKey, (tokens, signal) => {
        void usage.spent(tokens);
        agentWeekLog.spent(tokens, signal);
      });
    const agent =
      model instanceof DisabledModel
        ? new SchoolAgentModel(model)
        : new SchoolAgentModel(model, usage);
    // Снаружи всего: записан тот ответ, который увидит человек.
    const answering =
      model instanceof DisabledModel ? agent : agentWeekLog.over(agent);

    // ══ DMG: модули по `dependsOn` — каждый на своих репозиториях ══
    const context = OpenSchoolApp.dmgContext(env, bus, clock, logger);
    const dmg = OpenSchoolApp.dmgApp(context, {
      people: env.users,
      openPolis,
      members: new MemberJsonRepo(`${dbDir}/${DATA_FILES.member}`),
      courses: new CourseJsonRepo(`${dbDir}/${DATA_FILES.course}`),
      modules: new ModuleJsonRepo(`${dbDir}/${DATA_FILES.module}`),
      lessons: new LessonJsonRepo(`${dbDir}/${DATA_FILES.lesson}`),
      steps: new StepJsonRepo(`${dbDir}/${DATA_FILES.step}`),
      wishes: new WishJsonRepo(`${dbDir}/${DATA_FILES.wish}`),
      taskMarks: new TaskMarkJsonRepo(`${dbDir}/${DATA_FILES['task-mark']}`),
      questionnaires: new QuestionnaireJsonRepo(
        `${dbDir}/${DATA_FILES.questionnaire}`,
      ),
      campaigns: reviewCampaignRepo,
      reviews: reviewRepo,
      streaming: (facades) =>
        OpenSchoolApp.streaming(
          {
            dbDir,
            isExample: examples !== undefined,
          },
          { facades, polis, logger },
        ),
      attempts: new EnrollmentAttemptJsonRepo(
        `${dbDir}/${DATA_FILES['enrollment-attempt']}`,
      ),
      participants: new GroupParticipantJsonRepo(
        `${dbDir}/${DATA_FILES['group-participant']}`,
      ),
      groupReviews: new GroupReviewJsonRepo(
        `${dbDir}/${DATA_FILES['group-review']}`,
      ),
      studyDays: new StudyDayJsonRepo(`${dbDir}/${DATA_FILES['study-day']}`),
      studentReports: new StudentReportJsonRepo({
        projectDays: `${dbDir}/${DATA_FILES['student-report']}`,
        studentGoals: `${dbDir}/${STUDENT_GOAL_REPORTS_FILE}`,
      }),
      groupSetups: new GroupSetupJsonRepo(
        `${dbDir}/${DATA_FILES['group-setup']}`,
      ),
      streamNumerators: new StreamNumeratorJsonRepo(
        `${dbDir}/${DATA_FILES['stream-numerator']}`,
      ),
      schoolId: school.id,
      school: roster,
      // День старта потока — день школы: зона приходит из сборки.
      schoolZone,
      // Срок жизни темы завершённого потока — свойство школы.
      topicLifetimeDays: school.topicLifetimeDays,
      // Срок пересмотра выпускника — тоже свойство школы.
      alumniReviewMonths: school.alumniReviewMonths,
      // Последний номер потока «до системы»: первый новый поток школы — 10.
      streamNumberBase: school.streamNumberBase,
      polis,
      topics: streamTopics,
      groupSetup,
      taskTurns: new LockTaskTurns(),
      agent: answering,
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
    this.agent = agent;
    this.agentUsage = agentUsage;
    this.agentWeekLog = agentWeekLog;
    this.agentWatch =
      env.agent && model instanceof DeepSeekModel
        ? new AgentWatch({
            file: agentUsage,
            clock,
            zone: schoolZone,
            logger,
            balance: new DeepSeekBalance({ ...env.agent, logger }),
            notify: ports.notifyAdmins,
          })
        : undefined;
    this.agentOff = model instanceof DisabledModel ? model : undefined;

    this.isDeaf = 'url' in env.openPolis && env.feed === undefined;
    this.polisFeed =
      env.feed &&
      new PolisFeed(dmg.api, {
        app: OpenSchoolAppDef.name,
        context,
        feed: env.feed,
        dbDir,
      });

    // Реакции модулей — на шину до первого `dispatch` (события UC идут в outbox).
    this.unsubscribeReactions = dmg.api.subscribe();
  }

  /**
   * Запускает периодические задания модулей (D-71), чтение вестей polis и
   * проверку баланса агента. Зовут один раз, после подписок уведомлений:
   * весть, прочитанная раньше, до людей не дойдёт. Агент в production без
   * годного ключа — запись `error`: приложение работает, ответов нет.
   */
  start(): void {
    this.stopping = false;
    if (this.agentOff && this.appResolver.mode === 'production') {
      this.appResolver.logger.error(
        'open-school-app',
        'Агент не отвечает: проверь DEEPSEEK_API_KEY',
        { reason: this.agentOff.reason },
      );
    }
    if (this.isDeaf) {
      this.appResolver.logger.warn(
        'open-school-app',
        'polis — сервис, а шины нет: «Новая задача» и «Окно закрылось» не придут, задай FEED_URL',
      );
    }
    this.agentWatch?.start();
    this.scheduler.start();
    this.polisFeed?.start();
  }

  /**
   * Останавливает вести polis, задания и проверку баланса: новых прогонов нет, обещание — после идущих
   * прогонов и записи их истории (D-149). Перевзвод после неё не идёт.
   */
  async stop(): Promise<void> {
    this.stopping = true;
    this.agentWatch?.stop();
    await this.polisFeed?.stop();
    await this.rescheduling;
    await this.scheduler.stop();
  }

  /**
   * Снимает реакции модулей с шины; обещание — после начатых. Пауза перед
   * повтором обрывается: ждущая реакция получает последнюю попытку. Своего
   * срока нет — его держит вызывающий. Зовут один раз, после `stop()` и конца
   * начатых обработок; из `stop()` нельзя: `start()` реакций не вернёт.
   */
  unsubscribe(): Promise<void> {
    return this.unsubscribeReactions();
  }

  /**
   * Дожидается идущей проверки баланса и дописывает счёт агента. Зовут после
   * `stop()` и конца начатых ответов.
   */
  async settled(): Promise<void> {
    await this.agentWatch?.settled();
    await this.agentUsage.settled();
    await this.agentWeekLog.settled();
  }

  /** Есть ли у человека живая запись в потоке; отказ чтения — исключение. */
  private async studies(caller: AgentAsker, trace: Trace): Promise<boolean> {
    const own = await this.apiApp.dispatch(
      StreamModuleDef,
      ListOwnStudentsUcDef.command({}),
      caller,
      trace,
    );
    if (!own.ok) throw new Error(`stream.listOwnStudents: ${own.error.code}`);
    return own.value.some(({ student }) => student.inProgress);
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

  /** Источник — пустая память процесса: в production её отвергает сам polis. */
  private static needsExamples({ mode, openPolis }: OpenSchoolAppEnv): boolean {
    return (
      mode !== 'production' &&
      'companies' in openPolis &&
      openPolis.companies.length === 0
    );
  }

  /** Потоки и студенты: школьные половины — в файлах, остальное — в polis. */
  private static streaming(
    about: {
      readonly dbDir: string;
      readonly isExample: boolean;
    },
    from: {
      readonly facades: StreamDeps['facades'];
      readonly polis: SchoolPolis;
      readonly logger: Logger;
    },
  ): Pick<StreamDeps, 'streams' | 'students'> {
    const { dbDir, isExample } = about;
    const { facades, logger } = from;
    const schoolPolisId = from.polis.id;
    const reader = new StreamPolisReader(facades, schoolPolisId);
    const polis = { reader, schoolPolisId, logger };
    if (!isExample) {
      return {
        streams: new StreamRecordJsonRepo(
          `${dbDir}/${STREAM_RECORDS_FILE}`,
          polis,
        ),
        students: new StudentRecordJsonRepo(
          `${dbDir}/${STUDENT_RECORDS_FILE}`,
          polis,
        ),
      };
    }
    const streams = {
      from: `${dbDir}/${DATA_FILES.stream}`,
      halves: `${dbDir}/${STREAM_EXAMPLES_FILE}`,
    };
    const students = {
      from: `${dbDir}/${DATA_FILES.student}`,
      halves: `${dbDir}/${STUDENT_EXAMPLES_FILE}`,
    };
    const examples = new StreamExamples({
      streams,
      students,
      schoolPolisId,
      facades,
      logger,
    });
    return {
      streams: new ExampleStreamJsonRepo(streams.halves, polis, examples),
      students: new ExampleStudentJsonRepo(students.halves, polis, examples),
    };
  }

  /** Модель по ключу; ключа нет или он негоден — выключенная. */
  private static agentModel(
    apiKey: string | undefined,
    spent: (tokens: AgentTokens, signal: AbortSignal) => void,
  ): AgentModel {
    if (apiKey === undefined) return new DisabledModel('no_key');
    if (!DeepSeekModel.accepts(apiKey)) return new DisabledModel('bad_key');
    return new DeepSeekModel({ apiKey, spent });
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
   * на своих репозиториях, собранные `ApiApp` пакета (D-50); `user` — внешний,
   * из пакета `open-users` по источнику `people`; `polis` и `projects` — тоже,
   * из `open-polis` по источнику `openPolis`. `modules` — их
   * Def для планировщика заданий (D-71).
   */
  private static dmgApp(
    context: AppContext,
    repos: {
      readonly people: UsersSource;
      readonly openPolis: OpenPolisSource;
      readonly members: MemberRepo;
      readonly courses: CourseRepo;
      readonly modules: ModuleRepo;
      readonly lessons: LessonRepo;
      readonly steps: StepRepo;
      readonly wishes: WishRepo;
      readonly taskMarks: TaskMarkRepo;
      readonly questionnaires: QuestionnaireRepo;
      readonly campaigns: ReviewCampaignRepo;
      readonly reviews: ReviewRepo;
      readonly streaming: (
        facades: StreamDeps['facades'],
      ) => Pick<StreamDeps, 'streams' | 'students'>;
      readonly participants: StreamDeps['participants'];
      readonly groupReviews: StreamDeps['groupReviews'];
      readonly streamNumerators: StreamDeps['streamNumerators'];
      readonly studyDays: StreamDeps['studyDays'];
      readonly studentReports: StreamDeps['studentReports'];
      readonly attempts: StreamDeps['attempts'];
      readonly schoolId: string;
      readonly school: StreamDeps['school'];
      readonly schoolZone: StreamDeps['schoolZone'];
      readonly topicLifetimeDays: StreamDeps['topicLifetimeDays'];
      readonly alumniReviewMonths: StreamDeps['alumniReviewMonths'];
      readonly streamNumberBase: StreamDeps['streamNumberBase'];
      readonly polis: StreamDeps['polis'];
      readonly topics: StreamDeps['topics'];
      readonly groupSetups: StreamDeps['groupSetups'];
      readonly groupSetup: StreamDeps['groupSetup'];
      readonly taskTurns: TaskTurns;
      readonly agent: AgentModel;
    },
  ) {
    const factories: ModuleFactory<Identified>[] = [
      users(repos.people),
      polis(repos.openPolis),
      // Полисы в памяти вестей о делах не шлют — за них это делает сборка.
      'companies' in repos.openPolis
        ? new ExampleTaskNotices(
            OpenSchoolAppDef.name,
            projects(repos.openPolis),
          ).factory()
        : projects(repos.openPolis),
      reports(repos.openPolis),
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
            taskTurns: repos.taskTurns,
            schoolPolisId: repos.polis.id,
          }),
      },
      {
        def: StreamModuleDef,
        create: (deps) =>
          createStreamModule({
            ...deps,
            ...repos.streaming(deps.facades),
            participants: repos.participants,
            groupReviews: repos.groupReviews,
            streamNumerators: repos.streamNumerators,
            studyDays: repos.studyDays,
            studentReports: repos.studentReports,
            attempts: repos.attempts,
            schoolId: repos.schoolId,
            school: repos.school,
            schoolZone: repos.schoolZone,
            topicLifetimeDays: repos.topicLifetimeDays,
            alumniReviewMonths: repos.alumniReviewMonths,
            streamNumberBase: repos.streamNumberBase,
            polis: repos.polis,
            topics: repos.topics,
            groupSetups: repos.groupSetups,
            groupSetup: repos.groupSetup,
            taskTurns: repos.taskTurns,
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
            taskTurns: repos.taskTurns,
            expiryHours: new ExpiryHours(repos.schoolZone),
            polisOf: (streamId) =>
              new DerivedPolisIds(repos.polis.id, streamId).polisId,
            // Адрес в данных: менять строку нельзя — повтор завёл бы второе окно
            windowId: ({ scopeId, subjectId, fateKind }) =>
              new DeterministicId(
                `review-window:${scopeId}:${subjectId}:${fateKind}`,
              ).uuid(),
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
            marks: repos.taskMarks,
            taskTurns: repos.taskTurns,
            // Вид, которого здесь нет, модуль не видит (D-OS-19).
            kinds: [
              ...Object.values(STREAM_TASK_KINDS),
              ...Object.values(QUESTIONNAIRE_TASK_KINDS),
              ...Object.values(PEER_REVIEW_TASK_KINDS),
            ],
            // Виды со своей цепочкой касаний объявляют их владельцы (D-OS-19).
            selfTouchedKinds: [
              ...STREAM_SELF_TOUCHED_TASK_KINDS,
              ...QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS,
            ],
          }),
      },
      {
        def: AgentModuleDef,
        create: (deps) =>
          createAgentModule<OpenSchoolSubject>({
            ...deps,
            model: repos.agent,
            prompt: OPEN_SCHOOL_AGENT_PROMPT,
            manifest: OpenSchoolAgentManifest,
            limits: { requests: REQUESTS_PER_QUESTION },
            sets: [
              new SchoolOperationTools({
                app: OpenSchoolAppDef,
                manifest: OpenSchoolAgentManifest,
                api: () => api,
              }),
            ],
            asker: (caller) => {
              const person = caller.subject();
              return {
                ...(person === undefined ? {} : { name: person.name() }),
                timeZone: person?.timeZone() ?? repos.schoolZone.name,
              };
            },
            // Разговор — в памяти: перезапуск его забывает.
            talks: new TalkMemoryRepo(),
          }),
      },
    ];
    const api = new ApiApp<Identified>(context, factories);
    return {
      api,
      modules: factories.map((f) => f.def),
    };
  }
}
