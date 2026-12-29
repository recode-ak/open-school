import type { ContentSnapshot } from '@o-scl/domain/course/contract';
import type { ReadonlyAr } from 'dmg-core';
import { CountedWord } from './counted-word';
import { LeavingWords } from './leaving-words';
import { PolisText } from './stream/polis-text';
import type { StudentAr } from './student/student.ar';

type SnapshotLesson = ContentSnapshot[number]['lessons'][number];

const LESSONS = new CountedWord({
  one: 'урок',
  few: 'урока',
  many: 'уроков',
});
const PROJECTS = new CountedWord({
  one: 'учебный проект',
  few: 'учебных проекта',
  many: 'учебных проектов',
});
const NAMELESS = 'Без имени';
/** Предел строки в polis — 500; остаток — под номер «(2)» и слова вокруг. */
const TITLE_LIMIT = 450;

/**
 * Часть программы и сколько из неё прошёл студент — словами для polis: чем
 * кончить цель и чем закрыта. Уроки без шагов в счёт не идут: пройти их нельзя.
 *
 * @see ./study-goals.dcs.test.ts
 */
export class StudyWords {
  private readonly lessons: readonly SnapshotLesson[];

  /** `part` — вся программа или один её проект. */
  constructor(
    private readonly part: ContentSnapshot,
    private readonly student: ReadonlyAr<StudentAr>,
  ) {
    this.lessons = part
      .flatMap(({ lessons }) => lessons)
      .filter(({ stepIds }) => stepIds.length > 0);
  }

  /** Имя цели студента. */
  static studentGoal(name: string | undefined): string {
    const line = new PolisText(name ?? '').line(TITLE_LIMIT);
    return `${line || NAMELESS} — учёба`;
  }

  static title(text: string): string {
    return new PolisText(text).line(TITLE_LIMIT);
  }

  static lesson(title: string): string {
    return `Урок «${StudyWords.title(title)}»`;
  }

  /** Урок есть в этой части, и все его шаги пройдены. */
  hasPassed(lessonId: string): boolean {
    const lesson = this.lessons.find((it) => it.lessonId === lessonId);
    return lesson !== undefined && this.isPassed(lesson);
  }

  /** Пройдены все уроки части; нет ни одного — не пройдена. */
  isDone(): boolean {
    return this.lessons.length > 0 && this.passed() === this.lessons.length;
  }

  /** Чем кончится цель студента. */
  programResult(): string {
    const projects = PROJECTS.of(this.part.length);
    return `Пройти программу потока: ${projects}, ${this.count()}`;
  }

  /** Чем кончится цель проекта. */
  projectResult(title: string): string {
    return `Пройти учебный проект «${StudyWords.title(title)}», ${this.count()}`;
  }

  programDone(): string {
    return `Программа пройдена, ${this.count()}`;
  }

  projectDone(): string {
    return `Проект пройден, ${this.count()}`;
  }

  /** Почему остановлено и сколько пройдено; уроков нет — без счёта. */
  stopped(): string {
    const total = this.lessons.length;
    const reason = this.reason();
    if (total === 0) return reason;
    const passed = this.passed();
    const verb = LESSONS.form(passed) === 'урок' ? 'пройден' : 'пройдено';
    return `${reason}, ${verb} ${LESSONS.of(passed)} из ${total}`;
  }

  /** Ещё учится, а цель закрывают — изменилась сама программа. */
  private reason(): string {
    const { student } = this;
    if (student.isInProgress()) return 'Программу обновили';
    if (student.outcome() !== undefined) return 'Поток завершён';
    const gone = student.stays().at(-1)?.gone ?? { by: 'unknown' as const };
    return new LeavingWords(gone).text();
  }

  private count(): string {
    return LESSONS.of(this.lessons.length);
  }

  private passed(): number {
    return this.lessons.filter((it) => this.isPassed(it)).length;
  }

  private isPassed({ stepIds }: SnapshotLesson): boolean {
    return stepIds.every((stepId) => this.student.hasCompleted(stepId));
  }
}
