import {
  type StreamAr,
  type StreamPolisIds,
  type StreamPolisNow,
  StreamPolisResult,
  type StreamPolisStep,
  type StudentAr,
} from '@o-scl/domain/stream';
import { AccruedPerson } from './accrued-person';
import { pastDay } from './past-day';
import type { AccruedDiff, AccruedGap } from './polis-past.types';

/** Поток школы, как его сравнивают с polis. */
type Source = {
  readonly stream: StreamAr;
  readonly students: readonly StudentAr[];
  readonly ids: StreamPolisIds;
  /** Имя полиса и проекта — нужно только при заведении. */
  readonly name: string;
};

/**
 * Накопленное: что прежняя версия записала в файлы школы после переноса, а polis
 * ещё не знает. Шаги его дописывают, расхождения шагом не закрыть. Сделанное в
 * самом polis не отменяется, кроме исхода и набора: закрытый в polis набор
 * неотличим от заведения, оборванного до его открытия. Дни настоящие: приход и
 * уход — днём с причиной, остальное — «перенесено». Оборванное досылает
 * следующее сравнение, а у сошедшегося потока шагов нет.
 */
export class AccruedStream {
  private readonly steps: StreamPolisStep[] = [];
  private readonly gaps: AccruedGap[] = [];
  /** Кто уже может вести полис: организаторы и вошедшие этими же шагами. */
  private readonly organizers: Set<string>;

  /** `now` нет — polis потока не знает. */
  constructor(
    private readonly source: Source,
    private readonly now: StreamPolisNow | undefined,
  ) {
    const members = now?.polis.members ?? [];
    this.organizers = new Set(
      members
        .filter(({ organizerSince }) => organizerSince !== undefined)
        .map(({ person }) => person.personId),
    );
    if (now === undefined) this.organizers.add(source.stream.mentorId());
  }

  diff(): AccruedDiff {
    if (this.now === undefined && this.hasPast()) {
      return { steps: [], gaps: [{ kind: 'past_stream' }] };
    }
    if (this.isClosedOutside()) {
      return { steps: [], gaps: [{ kind: 'closed_in_polis' }] };
    }
    const people = this.people();
    const isOpen = this.now?.polis.closed === undefined;
    this.found();
    if (isOpen) {
      this.openEnrollment();
      this.moveParticipants(people);
      this.closeEnrollment();
    }
    this.setOutcomes(people);
    this.complete();
    return { steps: this.steps, gaps: this.gaps };
  }

  /**
   * Школа не помнит, кто запустил или завершил, либо периодов участия. Такой
   * поток заводит `PastStream`: прошлые дни называют сразу при заведении.
   */
  hasPast(): boolean {
    const { stream, students } = this.source;
    return (
      students.some((it) => it.stays().some((s) => s.came === 'unknown')) ||
      (stream.isConducted() && stream.launchedBy() === undefined) ||
      (stream.isFinished() && stream.completedBy() === undefined)
    );
  }

  /** Закрыт в самом polis: в школе поток ещё не завершён или проект остановлен. */
  private isClosedOutside(): boolean {
    if (this.now === undefined) return false;
    const { polis, project } = this.now;
    if (project?.state === 'stopped') return true;
    const isClosed = polis.closed !== undefined;
    return isClosed && !this.source.stream.isFinished();
  }

  private found(): void {
    const { stream, ids, name } = this.source;
    const by = stream.mentorId();
    const { polisId, parentId, projectId } = ids;
    const happened = pastDay(stream.view().createdAt);
    if (this.now === undefined) {
      this.steps.push({
        name: 'foundPolis',
        by,
        input: {
          polisId,
          parentId,
          kind: 'project',
          name,
          leaderId: by,
          basis: 'Поток открыт в школе',
          ownerApp: 'open-school',
          happened,
        },
      });
    }
    if (this.now?.project === undefined) {
      const result = this.result();
      this.steps.push({
        name: 'createProject',
        by,
        input: {
          projectId,
          polisId: parentId,
          ownPolisId: polisId,
          name,
          result,
          happened,
        },
      });
    }
  }

  /** Набор открывает и поток, запущенный раньше, чем о нём узнал polis. */
  private openEnrollment(): void {
    if (this.now?.polis.enrollmentOpen) return;
    const { stream, ids } = this.source;
    if (this.now !== undefined && !stream.isEnrolling()) return;
    const by = this.organizer(stream.mentorId());
    this.steps.push({
      name: 'openEnrollment',
      by,
      input: { polisId: ids.polisId },
    });
  }

  private closeEnrollment(): void {
    const { stream, ids } = this.source;
    if (!this.isEnrollmentOpen() || stream.isEnrolling()) return;
    const launchedBy = stream.launchedBy();
    if (launchedBy === undefined) {
      this.gaps.push({ kind: 'past_stream' });
      return;
    }
    this.steps.push({
      name: 'closeEnrollment',
      by: this.organizer(launchedBy),
      input: { polisId: ids.polisId },
    });
  }

  /** Приходы и уходы всех людей — от старых к новым. */
  private moveParticipants(people: readonly AccruedPerson[]): void {
    const mentorId = this.source.stream.mentorId();
    const isEnrollmentOpen = this.isEnrollmentOpen();
    const moves = people.flatMap((person) => {
      const { moves, gaps } = person.participation(isEnrollmentOpen, mentorId);
      this.gaps.push(...gaps);
      return moves;
    });
    // Сортировка устойчива: у одного человека конец периода остаётся раньше
    // начала следующего, даже если момент у них один.
    for (const { step } of moves.sort((a, b) => a.at - b.at)) {
      if (step.name === 'addParticipant' && step.by !== undefined) {
        this.organizer(step.by);
      }
      this.steps.push(step);
    }
  }

  private setOutcomes(people: readonly AccruedPerson[]): void {
    const known = new Set(
      this.steps.flatMap((step) => {
        if (step.name === 'joinPolis') return step.by ?? [];
        return step.name === 'addParticipant' ? step.input.personId : [];
      }),
    );
    for (const person of people) {
      const { step, gap } = person.outcome(known.has(person.userId));
      if (gap !== undefined) this.gaps.push(gap);
      if (step === undefined) continue;
      if (step.by !== undefined) this.organizer(step.by);
      this.steps.push(step);
    }
  }

  /** Закрытый полис прошлых периодов не примет — с ними проект ждёт переноса. */
  private complete(): void {
    const { stream, ids } = this.source;
    if (!stream.isFinished() || this.now?.project?.state === 'completed')
      return;
    if (this.gaps.some(({ kind }) => kind === 'past_period')) return;
    const completedBy = stream.completedBy();
    if (completedBy === undefined) {
      this.gaps.push({ kind: 'past_stream' });
      return;
    }
    const { completedAt } = stream.view();
    if (completedAt === undefined) {
      this.gaps.push({ kind: 'no_day' });
      return;
    }
    this.steps.push({
      name: 'completeProject',
      by: this.organizer(completedBy),
      input: {
        projectId: ids.projectId,
        words: this.result(),
        happened: pastDay(completedAt),
      },
    });
  }

  /** Открыт ли набор к этому шагу — уже в polis или предыдущим шагом. */
  private isEnrollmentOpen(): boolean {
    return (
      this.now?.polis.enrollmentOpen === true ||
      this.steps.some(({ name }) => name === 'openEnrollment')
    );
  }

  /** `by` как организатор полиса: ещё не организатор — сначала входит. */
  private organizer(by: string): string {
    if (!this.organizers.has(by)) {
      this.organizers.add(by);
      this.steps.push({
        name: 'enterPolis',
        by,
        input: {
          polisId: this.source.ids.polisId,
          basis: 'Ведёт поток вместе с ментором',
        },
      });
    }
    return by;
  }

  private result(): string {
    return new StreamPolisResult(this.source.stream).text();
  }

  /** Люди потока: и записанные в школе, и известные только polis. */
  private people(): readonly AccruedPerson[] {
    const { students, ids } = this.source;
    const records = new Map<string, StudentAr[]>();
    for (const student of students) {
      const { userId } = student.view();
      records.set(userId, [...(records.get(userId) ?? []), student]);
    }
    const participants = new Map(
      this.now?.participants.map((it) => [it.person.personId, it]),
    );
    const members = new Set(
      this.now?.polis.members.map(({ person }) => person.personId),
    );
    const userIds = new Set([...records.keys(), ...participants.keys()]);
    return [...userIds].map(
      (userId) =>
        new AccruedPerson({
          userId,
          ids,
          records: records.get(userId) ?? [],
          participant: participants.get(userId),
          isMember: members.has(userId),
        }),
    );
  }
}
