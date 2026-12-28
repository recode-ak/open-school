/**
 * Школа в памяти вкладки: выдуманные данные и действия над ними.
 * Перезагрузка и «Начать заново» возвращают исходное.
 */
import { mockData } from '../../data/mock.ts';
import type {
  CompletedStep,
  ModuleInfo,
  Person,
  SessionClosing,
  StudentRecord,
  StudySession,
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

export type ActionResult = 'done' | 'not-recorded';

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const moment = (ms: number) => new Date(ms).toISOString();

/** В программе название шага — markdown: «Пуш прямо в `main`». Экраны показывают его текстом. */
const modules = mockData.modules.map((module) => ({
  ...module,
  projects: module.projects.map((project) => ({
    ...project,
    lessons: project.lessons.map((lesson) => ({
      ...lesson,
      steps: lesson.steps.map((step) => ({ ...step, title: step.title.replaceAll('`', '') })),
    })),
  })),
}));

class School {
  /** «Сейчас» макета: идёт только во время занятия, начатого здесь. */
  now = $state(Date.parse(mockData.now));
  #records = $state.raw(mockData.records);
  /** Когда занятие вернули или продлили «Продолжаю»: ключ — запись. */
  #resumedAt = $state.raw<Readonly<Record<string, number>>>({});

  // --- Состояния, которые включает полоса «Макет» ---
  nextActionFails = $state(false);
  unavailable = $state(false);
  loading = $state(false);

  readonly timeZone = mockData.schoolTimeZone;
  #personId: string | null = null;

  person(id: string): Person | null {
    return mockData.people.find((person) => person.id === id) ?? null;
  }

  /** Учёба, которая идёт у человека сейчас. */
  recordOf(personId: string): StudentRecord | null {
    return (
      this.#records.find(
        (record) => record.personId === personId && record.status === 'active',
      ) ?? null
    );
  }

  moduleOf(record: StudentRecord): ModuleInfo {
    const stream = mockData.streams.find(({ id }) => id === record.streamId);
    const module = modules.find(({ id }) => id === stream?.moduleId);
    if (!module) throw new Error(`Нет модуля потока ${record.streamId}`);
    return module;
  }

  studyOf(record: StudentRecord) {
    return studyOf(record, this.now, this.#resumedAt[record.id] ?? null);
  }

  /**
   * Человек открыл свой путь. Другой человек начинает с исходного: иначе час,
   * промотанный у Тимура, съедал бы срок, до которого Аружан может вернуться.
   */
  enter(personId: string) {
    if (personId === this.#personId) return;
    this.#personId = personId;
    this.reset();
    this.load(350);
  }

  // --- Действия человека ---

  start(record: StudentRecord) {
    const session: StudySession = {
      id: `${record.id}-${record.sessions.length + 1}`,
      startedAt: moment(this.now),
      closed: null,
      completed: [],
    };
    this.#save({
      ...record,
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
    await pause(180);
    // Пока ответ шёл, запись могла измениться: берём нынешнюю.
    const record = this.#records.find(({ id }) => id === asked.id) ?? asked;
    if (this.nextActionFails) {
      this.nextActionFails = false;
      return 'not-recorded';
    }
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
    this.now = Date.parse(mockData.now);
    this.#records = mockData.records;
    this.#resumedAt = {};
    this.nextActionFails = false;
    this.unavailable = false;
    this.loading = false;
  }

  // --- Внутри ---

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
    this.#records = this.#records.map((record) =>
      record.id === saved.id ? saved : record,
    );
  }
}

export const school = new School();
