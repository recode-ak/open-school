import type {
  ModuleOutcome,
  StreamMembersView,
  StudyEnding,
} from '@o-scl/domain/stream/contract';
import type {
  FateKind,
  StudentLeftBy,
  StudentOutcome,
} from '../shared/campaign-fields';

/** Состав потока — из ответа `GetStreamMembersUcDef`, поток найден. */
export type FateMembers = Pick<
  NonNullable<StreamMembersView>,
  'mentorId' | 'students'
>;

/**
 * Проекция судьбы студента: исход субъекта, адресуемые соученики и снимок
 * «как кончилась учёба» — итог модуля («завершил») или кто закончил («ушёл»).
 */
export type StudentFate = {
  readonly outcome: StudentOutcome;
  readonly participantIds: string[];
  readonly moduleOutcome?: ModuleOutcome;
  readonly leftBy?: StudentLeftBy;
};

/** Чьё окно и о чём: поток, студент, вид судьбы. */
export type FateKey = {
  readonly scopeId: string;
  readonly subjectId: string;
  readonly fateKind: FateKind;
};

/**
 * DQS: проекция события судьбы студента и состава потока в данные кампании.
 * Только читает.
 */
export class StudentFateDqs {
  constructor(private readonly members: FateMembers) {}

  /** Ключ окна: одно каждого вида судьбы на студента потока. */
  static keyOf({ kind, streamId, userId }: StudyEnding): FateKey {
    const fateKind = kind === 'completed' ? 'completed' : 'left';
    return { scopeId: streamId, subjectId: userId, fateKind };
  }

  /** Судьба по тому, чем кончилась учёба. */
  of(ending: StudyEnding): StudentFate {
    return ending.kind === 'completed'
      ? this.forCompleted(ending)
      : this.forAbandoned(ending);
  }

  /**
   * «Завершил»: исход — из события (`advanced` → прошёл, остальные исходы
   * модуля — не прошёл), итог модуля — как в событии; адресаты —
   * завершившиеся и ещё учащиеся соученики, без субъекта и без ушедших.
   */
  forCompleted(event: {
    readonly userId: string;
    readonly outcome: ModuleOutcome;
  }): StudentFate {
    return {
      outcome:
        event.outcome === 'advanced'
          ? 'completed_passed'
          : 'completed_not_passed',
      moduleOutcome: event.outcome,
      participantIds: this.members.students
        .filter((s) => s.userId !== event.userId && s.status !== 'abandoned')
        .map((s) => s.userId),
    };
  }

  /**
   * Запись события ухода в прочитанном составе всё ещё «ушёл». Нет — запись
   * уже снова «зачислен» или «учится»: событие повторной записи в наборе или
   * возврата ментором обогнало создание окна (реакции идут не дожидаясь
   * друг друга), и окно «ушёл» открывать не о чем. Записи нет в составе —
   * «ушёл», как прежде (окно «забросил»).
   */
  stillLeft(event: { readonly studentId: string }): boolean {
    const record = this.members.students.find(
      (s) => s.studentId === event.studentId,
    );
    return record === undefined || record.status === 'abandoned';
  }

  /**
   * Студент снова в потоке: есть его запись, и она не «ушёл». Круг знает
   * студента, а не запись, поэтому смотрим все его записи.
   */
  hasReturned(userId: string): boolean {
    return this.members.students.some(
      (s) => s.userId === userId && s.status !== 'abandoned',
    );
  }

  /**
   * «Ушёл»: исход — «не начинал» (`neverStarted`), иначе «забросил»
   * (субъекта нет в составе — тоже «забросил»); адресат только ментор. Кто
   * закончил: `who: 'self'` — сам, остальные (платформа, прежний ментор) —
   * «перестал учиться», как признак `stopped_studying` записи.
   */
  forAbandoned(event: {
    readonly userId: string;
    readonly who: string;
  }): StudentFate {
    const subject = this.members.students.find(
      (s) => s.userId === event.userId,
    );
    return {
      outcome: subject?.neverStarted ? 'never_started' : 'dropped',
      leftBy: event.who === 'self' ? 'self' : 'stopped',
      participantIds: [],
    };
  }
}
