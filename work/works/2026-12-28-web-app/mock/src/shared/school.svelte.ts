/**
 * Школа в памяти вкладки: выдуманные данные и действия над ними.
 * Перезагрузка и «Начать заново» возвращают исходное.
 */
import { mockData } from '../../data/mock.ts';
import type {
  CompletedStep,
  EnrollmentRequest,
  ModuleInfo,
  Person,
  QuestionnaireAnswer,
  Review,
  SessionClosing,
  Stream,
  StudentRecord,
  StudySession,
  Task,
} from '../../data/mock.types.ts';
import {
  IDLE_LIMIT,
  lastActionAt,
  lastSession,
  progressOf,
  REMIND_BEFORE,
  RETURN_WINDOW,
  studyOf,
} from './facts.ts';
import {
  askBack,
  canLeave,
  inStudentGroup,
  leave,
  type Return,
  returnOf,
  reviewsUntil,
} from './leaving.ts';
import { takePause } from './pause.ts';
import { streamGroups } from './stream.ts';
import {
  type Decision,
  type DecisionTerms,
  decide,
  decidedText,
  tasksOf,
  type World,
} from './tasks.ts';
import { daysAgo } from './time.ts';

export type ActionResult = 'done' | 'not-recorded';

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const moment = (ms: number) => new Date(ms).toISOString();

/** В программе название шага — markdown: «Пуш прямо в `main`». Экраны показывают его текстом. */
const modules: readonly ModuleInfo[] = mockData.modules.map((module) => ({
  ...module,
  projects: module.projects.map((project) => ({
    ...project,
    lessons: project.lessons.map((lesson) => ({
      ...lesson,
      steps: lesson.steps.map((step) => ({ ...step, title: step.title.replaceAll('`', '') })),
    })),
  })),
}));

const initial: World = {
  records: mockData.records,
  requests: mockData.requests,
  tasks: mockData.tasks,
  reminders: {},
  refusals: {},
};

/** Решённая задача: о ком и что решено. */
export type Decided = { readonly personId: string; readonly text: string };

class School {
  /** «Сейчас» макета: идёт только во время занятия, начатого здесь. */
  now = $state(Date.parse(mockData.now));
  #world = $state.raw<World>(initial);
  /** Когда занятие вернули или продлили «Продолжаю»: ключ — запись. */
  #resumedAt = $state.raw<Readonly<Record<string, number>>>({});

  // --- Состояния, которые включает полоса «Макет» ---
  nextActionFails = $state(false);
  unavailable = $state(false);
  loading = $state(false);
  /** Ход и пройденное школа берёт у polis: он не ответил. */
  partMissing = $state(false);

  /** Решено за этот присест, по порядку. */
  decided = $state.raw<readonly Decided[]>([]);
  /** Гость вошёл — нарисованным входом. */
  #signedIn = $state(false);

  readonly timeZone = mockData.schoolTimeZone;
  readonly modules = modules;
  readonly streams = mockData.streams;
  #personId: string | null = null;
  /** Студент и его ментор на одну и ту же школу: что сделал один, видит другой. */
  #pair = $state.raw<readonly string[]>([]);

  person(id: string): Person | null {
    return mockData.people.find((person) => person.id === id) ?? null;
  }

  /** Без профиля и входа: смотрит, но не записан. */
  isGuest(personId: string): boolean {
    return this.person(personId)?.hasProfile === false && !this.#signedIn;
  }

  /** Ни учёбы, ни заявки, ни своего потока: показываем, что за школа. */
  isNewcomer(personId: string): boolean {
    return (
      this.recordsOf(personId).length === 0 &&
      this.requestOf(personId) === null &&
      this.mentoredBy(personId) === null
    );
  }

  /** Вопросы анкеты — те, на которые уже отвечали. */
  get questions(): readonly string[] {
    return (mockData.requests[0]?.questionnaire ?? []).map(({ question }) => question);
  }

  get #records(): readonly StudentRecord[] {
    return this.#world.records;
  }

  record(id: string | null): StudentRecord | null {
    return this.#records.find((record) => record.id === id) ?? null;
  }

  /** Вся учёба человека, новая первой. */
  recordsOf(personId: string): readonly StudentRecord[] {
    return this.#records
      .filter((record) => record.personId === personId)
      .toSorted((a, b) => Date.parse(b.enrolledAt) - Date.parse(a.enrolledAt));
  }

  /** Учёба, которая идёт у человека сейчас. */
  recordOf(personId: string): StudentRecord | null {
    return (
      this.#records.find(
        (record) => record.personId === personId && record.status === 'active',
      ) ?? null
    );
  }

  /** Записан, но поток ещё не начался. */
  enrolledOf(personId: string): StudentRecord | null {
    return this.recordsOf(personId).find(({ status }) => status === 'enrolled') ?? null;
  }

  /** Учёба, из которой человек ушёл, — если с тех пор он нигде не учится и не просится. */
  leftOf(personId: string): StudentRecord | null {
    const records = this.recordsOf(personId);
    if (records.some(canLeave)) return null;
    if (this.requestOf(personId)?.state.status === 'requested') return null;
    return records.find(({ left }) => left !== null) ?? null;
  }

  /** Как ушедшему вернуться и что с его просьбой. */
  returnOf(record: StudentRecord): Return {
    return returnOf(this.#world, record, this.streamOf(record).status);
  }

  /** Может записаться или попроситься в этот поток как новичок. */
  canEnroll(personId: string, stream: Stream): boolean {
    if (this.isNewcomer(personId)) return true;
    const left = this.leftOf(personId);
    if (!left || this.returnOf(left).kind === 'asked') return false;
    // Из идущего потока ушёл — обратно не записываются, а просятся.
    return stream.status === 'enrolling' || left.streamId !== stream.id;
  }

  /** Ушёл сегодня: слова прощания ещё новость. */
  leftToday({ left }: StudentRecord): boolean {
    return left !== null && daysAgo(Date.parse(left.at), this.now, this.timeZone) === 0;
  }

  /** По какой день ушедший и ментор пишут отзывы друг о друге. */
  reviewsUntil(record: StudentRecord) {
    return reviewsUntil(record, this.now, this.timeZone);
  }

  /** Есть ли основание быть в группе студентов в Telegram. */
  inStudentGroup(personId: string): boolean {
    return inStudentGroup(personId, this.#records, mockData.streams);
  }

  module(id: string | null): ModuleInfo | null {
    return modules.find((module) => module.id === id) ?? null;
  }

  stream(id: string | null): Stream | null {
    return mockData.streams.find((stream) => stream.id === id) ?? null;
  }

  streamOf(record: StudentRecord): Stream {
    const stream = this.stream(record.streamId);
    if (!stream) throw new Error(`Нет потока ${record.streamId}`);
    return stream;
  }

  moduleOf(record: StudentRecord): ModuleInfo {
    const module = this.module(this.streamOf(record).moduleId);
    if (!module) throw new Error(`Нет модуля потока ${record.streamId}`);
    return module;
  }

  /** Поток, который человек ведёт сейчас. */
  mentoredBy(personId: string): Stream | null {
    return (
      mockData.streams.find(
        (stream) => stream.mentorId === personId && stream.status === 'running',
      ) ?? null
    );
  }

  groupsOf(stream: Stream) {
    return streamGroups(stream.id, this.#world);
  }

  tasksOf(personId: string): readonly Task[] {
    return tasksOf(this.#world.tasks, personId);
  }

  request(id: string | null): EnrollmentRequest | null {
    return this.#world.requests.find((request) => request.id === id) ?? null;
  }

  requestOf(personId: string): EnrollmentRequest | null {
    return (
      this.#world.requests.find((request) => request.personId === personId) ?? null
    );
  }

  /** «Напомнить позже»: день, `null` — не напоминать, `undefined` — не решали. */
  reminderOf(recordId: string) {
    return this.#world.reminders[recordId];
  }

  reviewsAbout(personId: string): readonly Review[] {
    return mockData.reviews
      .filter(({ subjectId }) => subjectId === personId)
      .toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }

  /** Страницу человека рисует users; в макете она есть не у всех. */
  hasUsersPage(personId: string): boolean {
    return mockData.personPages.some((page) => page.personId === personId);
  }

  studyOf(record: StudentRecord) {
    return studyOf(record, this.now, this.#resumedAt[record.id] ?? null);
  }

  /**
   * Человек открыл свой путь. Другой человек начинает с исходного: иначе час,
   * промотанный у Тимура, съедал бы срок, до которого Аружан может вернуться.
   * Пара «студент и его ментор» — в одной школе: см. `lookAs`.
   */
  enter(personId: string) {
    if (personId === this.#personId) return;
    this.#personId = personId;
    if (this.#pair.includes(personId)) this.decided = [];
    else this.reset();
    this.load(350);
  }

  /** Чьими глазами ещё можно посмотреть на то же самое: ментор студента и обратно. */
  counterpartOf(personId: string): Person | null {
    const other = this.#pair.find((id) => id !== personId);
    if (other !== undefined && this.#pair.includes(personId)) return this.person(other);
    const record = this.recordOf(personId) ?? this.leftOf(personId);
    const stream = record && this.streamOf(record);
    return stream?.status === 'running' ? this.person(stream.mentorId) : null;
  }

  /** Перейти к другому, не начиная школу заново. */
  lookAs(other: Person) {
    if (this.#personId) this.#pair = [this.#personId, other.id];
  }

  /** Вышли на вход макета: следующий путь начинается с исходного. */
  forgetPair() {
    this.#pair = [];
  }

  // --- Действия человека ---

  start(record: StudentRecord) {
    this.#closeTasks((task) => task.kind === 'study-stalled' && task.recordId === record.id);
    const session: StudySession = {
      id: `${record.id}-${record.sessions.length + 1}`,
      startedAt: moment(this.now),
      closed: null,
      completed: [],
    };
    this.#save({
      ...record,
      idle: null,
      lastStudiedAt: session.startedAt,
      sessions: [...record.sessions, session],
      pauses: this.#pausesEndedByStudy(record),
    });
  }

  /** Вернуть занятие, закрытое по таймеру: перерыв входит в него. */
  returnTo(record: StudentRecord) {
    this.#resume(record);
    this.#saveSession(
      {
        ...record,
        idle: null,
        lastStudiedAt: moment(this.now),
        pauses: this.#pausesEndedByStudy(record),
      },
      (session) => ({ ...session, closed: null }),
    );
  }

  /** «Продолжаю»: час без действий считается заново. */
  keepGoing(record: StudentRecord) {
    this.#resume(record);
  }

  finish(record: StudentRecord) {
    this.#close(record, { by: 'self', at: moment(this.now) });
  }

  async completeStep(asked: StudentRecord): Promise<ActionResult> {
    if (!(await this.#answered())) return 'not-recorded';
    // Пока ответ шёл, запись могла измениться: берём нынешнюю.
    const record = this.record(asked.id) ?? asked;
    const { current, following } = progressOf(
      this.moduleOf(record),
      record.currentStepId,
    );
    if (!current) return 'done';
    const done: CompletedStep = { stepId: current.step.id, at: moment(this.now) };
    this.#saveSession(
      {
        ...record,
        lastStudiedAt: done.at,
        currentStepId: following?.step.id ?? null,
      },
      (session) => ({
        ...session,
        completed: [...session.completed, done],
        closed: following ? null : { by: 'program_end', at: done.at },
      }),
    );
    return 'done';
  }

  async takePause(record: StudentRecord, days: number): Promise<ActionResult> {
    if (!(await this.#answered())) return 'not-recorded';
    const { idleTermDays } = this.streamOf(record);
    this.#save(takePause(record, days, idleTermDays, this.now, this.timeZone));
    this.#closeTasks((task) => task.kind === 'study-stalled' && task.recordId === record.id);
    return 'done';
  }

  /** Покинуть учёбу: ментор больше не сопровождает, пройденное остаётся. */
  async leave(record: StudentRecord): Promise<ActionResult> {
    if (!(await this.#answered())) return 'not-recorded';
    this.#world = leave(this.#world, record.id, this.now);
    return 'done';
  }

  /** Попроситься обратно в идущий поток: решает ментор. */
  async askBack(record: StudentRecord): Promise<ActionResult> {
    if (!(await this.#answered())) return 'not-recorded';
    const { mentorId } = this.streamOf(record);
    this.#world = askBack(this.#world, record.id, mentorId, this.now);
    return 'done';
  }

  async decide(task: Task, decision: Decision): Promise<ActionResult> {
    if (!(await this.#answered())) return 'not-recorded';
    const record = 'recordId' in task ? this.record(task.recordId) : null;
    const request = 'requestId' in task ? this.request(task.requestId) : null;
    const terms: DecisionTerms = {
      now: this.now,
      timeZone: this.timeZone,
      byId: task.assigneeId,
      firstStepId: this.#firstStepOf(request?.streamId ?? record?.streamId ?? null),
    };
    this.#world = decide(this.#world, task.id, decision, terms);
    this.decided = [
      ...this.decided,
      {
        personId: request?.personId ?? record?.personId ?? '',
        text: decidedText(task, decision, terms),
      },
    ];
    return 'done';
  }

  /** Вход нарисован: ни пароля, ни кода макет не спрашивает. */
  signIn() {
    this.#signedIn = true;
  }

  /** В наборе человек записан сразу; в идущий поток — заявка, решает ментор. */
  async enroll(
    personId: string,
    stream: Stream,
    questionnaire: readonly QuestionnaireAnswer[],
  ): Promise<ActionResult> {
    if (!(await this.#answered())) return 'not-recorded';
    const id = `${personId}-${stream.id}`;
    const at = moment(this.now);
    if (stream.status === 'enrolling') {
      const record: StudentRecord = {
        id,
        personId,
        streamId: stream.id,
        status: 'enrolled',
        enrolledAt: at,
        standing: null,
        lastStudiedAt: null,
        currentStepId: this.#firstStepOf(stream.id),
        sessions: [],
        pauses: [],
        idle: null,
        left: null,
        outcome: null,
      };
      // Ушёл из этого же набора — запись та же, а не вторая.
      this.#world = {
        ...this.#world,
        records: [...this.#records.filter((other) => other.id !== id), record],
      };
      return 'done';
    }
    this.#world = {
      ...this.#world,
      requests: [
        ...this.#world.requests,
        {
          id,
          personId,
          streamId: stream.id,
          requestedAt: at,
          state: { status: 'requested' },
          questionnaire,
        },
      ],
      tasks: [
        ...this.#world.tasks,
        {
          id: `task-${id}`,
          assigneeId: stream.mentorId,
          openedAt: at,
          kind: 'enrollment-request',
          requestId: id,
        },
      ],
    };
    return 'done';
  }

  // --- Время ---

  /** Прошло `ms` занятия; час без действий закрывает его сам. */
  advance(record: StudentRecord, ms: number) {
    this.now += ms;
    this.#closeIfIdle(record);
  }

  /** Событие макета: до закрытия осталось десять минут. */
  jumpToReminder(record: StudentRecord) {
    this.now = this.#lastAction(record) + IDLE_LIMIT - REMIND_BEFORE;
  }

  /** Событие макета: прошёл час без действий. */
  jumpToTimeout(record: StudentRecord) {
    this.now = this.#lastAction(record) + IDLE_LIMIT;
    this.#closeIfIdle(record);
  }

  // --- Загрузка и сбои ---

  async load(ms: number) {
    this.loading = true;
    await pause(ms);
    this.loading = false;
  }

  async retry() {
    this.unavailable = false;
    await this.load(500);
  }

  reset() {
    this.#pair = [];
    this.now = Date.parse(mockData.now);
    this.#world = initial;
    this.decided = [];
    this.#signedIn = false;
    this.partMissing = false;
    this.#resumedAt = {};
    this.nextActionFails = false;
    this.unavailable = false;
    this.loading = false;
  }

  // --- Внутри ---

  /** Ответ школы на действие; сбой включают в полосе «Макет», он на один раз. */
  async #answered(): Promise<boolean> {
    await pause(180);
    const failed = this.nextActionFails;
    this.nextActionFails = false;
    return !failed;
  }

  #firstStepOf(streamId: string | null): string {
    const module = this.module(this.stream(streamId)?.moduleId ?? null);
    const step = module?.projects[0]?.lessons[0]?.steps[0];
    if (!step) throw new Error(`Нет программы потока ${streamId}`);
    return step.id;
  }

  #closeTasks(isDone: (task: Task) => boolean) {
    this.#world = {
      ...this.#world,
      tasks: this.#world.tasks.filter((task) => !isDone(task)),
    };
  }

  /** Начал заниматься — пауза кончилась в этот момент. */
  #pausesEndedByStudy(record: StudentRecord): StudentRecord['pauses'] {
    return record.pauses.map((pause) =>
      pause.ended
        ? pause
        : { ...pause, ended: { at: moment(this.now), by: 'study' } },
    );
  }

  #lastAction(record: StudentRecord): number {
    const session = lastSession(record);
    if (!session) throw new Error(`У записи ${record.id} нет занятий`);
    return lastActionAt(session, this.#resumedAt[record.id] ?? null);
  }

  #closeIfIdle(record: StudentRecord) {
    const session = lastSession(record);
    if (!session || session.closed) return;
    const last = this.#lastAction(record);
    if (this.now < last + IDLE_LIMIT) return;
    this.#close(record, {
      by: 'timer',
      at: moment(last),
      returnUntil: moment(last + IDLE_LIMIT + RETURN_WINDOW),
    });
  }

  #resume(record: StudentRecord) {
    this.#resumedAt = { ...this.#resumedAt, [record.id]: this.now };
  }

  #close(record: StudentRecord, closed: SessionClosing) {
    this.#saveSession(record, (session) => ({ ...session, closed }));
  }

  #saveSession(
    record: StudentRecord,
    change: (session: StudySession) => StudySession,
  ) {
    const session = lastSession(record);
    if (!session) return;
    this.#save({
      ...record,
      sessions: [...record.sessions.slice(0, -1), change(session)],
    });
  }

  #save(saved: StudentRecord) {
    this.#world = {
      ...this.#world,
      records: this.#records.map((record) =>
        record.id === saved.id ? saved : record,
      ),
    };
  }
}

export const school = new School();
