import {
  type StreamPolisNow,
  type StreamPolisStep,
  type StudentAr,
  StudentArDef,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import { pastDay } from './past-day';
import type { PastDay, PastPerson, PastSource } from './polis-past.types';

type Participant = StreamPolisNow['participants'][number];

/**
 * Прошлое одной записи потока: приход, уход, исход и шаги, которых polis ещё
 * не знает. Периоды с известным приходом и исходы с автором досылает сверка.
 */
export class PastRecord {
  private readonly view;
  private readonly stay;

  constructor(
    private readonly source: PastSource,
    private readonly student: StudentAr,
    /** Запуск потока, нет — не выдано ни одного шага. */
    private readonly launchedAt: Timestamp | undefined,
  ) {
    this.view = student.view();
    this.stay = student.stays().find(({ came }) => came === 'unknown');
  }

  /** Нет — прошлого у записи нет: заявка, отказ или всё уже помнит школа. */
  person(): PastPerson | undefined {
    if (this.stay === undefined) return undefined;
    const gone = this.gone();
    const outcome = this.outcome();
    const outcomeDay = this.outcomeDay();
    return {
      userId: this.view.userId,
      came: this.came(),
      ...(gone && { gone }),
      ...(outcome && { outcome }),
      ...(outcomeDay && { outcomeDay }),
    };
  }

  /** Почему эту запись переносить рано; `closed` — день закрытия потока. */
  problems(
    closed: PastDay | undefined,
    participant: Participant | undefined,
  ): readonly string[] {
    const person = this.person();
    if (person === undefined) return [];
    const { stream, moverId, leftAt } = this.source;
    const { userId, came, gone, outcome, outcomeDay } = person;
    const found = [
      userId === stream.mentorId() && 'студент сам ведёт поток',
      userId === moverId && 'студент сам переносит поток',
      this.isForeign(participant) && 'в polis другой период этого человека',
      gone && !leftAt.has(this.view.uuid) && 'день ухода не подтверждён',
      closed && came.day > closed.day && `приход позже закрытия: ${came.day}`,
      gone && gone.day < came.day && `уход раньше прихода: ${gone.day}`,
      gone &&
        closed &&
        gone.day > closed.day &&
        `уход позже закрытия: ${gone.day}`,
      outcome && !outcomeDay && 'дня исхода нет',
      outcomeDay &&
        outcomeDay.day < came.day &&
        `исход раньше прихода: ${outcomeDay.day}`,
    ];
    return found
      .filter((it): it is string => typeof it === 'string')
      .map((it) => `${userId}: ${it}`);
  }

  /** Все дни записи — проверить, что уже наступили. */
  days(): readonly PastDay[] {
    return [this.came(), this.gone(), this.outcomeDay()].filter(
      (it) => it !== undefined,
    );
  }

  /** Недостающие приход и уход с днём, по которому выстраиваются шаги всех. */
  moves(
    participant: Participant | undefined,
  ): readonly { day: string; step: StreamPolisStep }[] {
    if (this.stay === undefined) return [];
    const { ids } = this.source;
    const periodId = ids.periodId(this.view.uuid, this.stay);
    const period = participant?.periods.find((it) => it.periodId === periodId);
    // Помеха, см. `problems`: второго периода не заводим.
    if (this.isForeign(participant)) return [];
    const about = {
      polisId: ids.polisId,
      personId: this.view.userId,
      periodId,
    };
    const came = this.came();
    const gone = this.gone();
    const moves: { day: string; step: StreamPolisStep }[] = [];
    if (period === undefined) {
      const input = { ...about, happened: came };
      moves.push({ day: came.day, step: { name: 'addParticipant', input } });
    }
    if (gone !== undefined && period?.gone === undefined) {
      const input = { ...about, happened: gone };
      moves.push({ day: gone.day, step: { name: 'endParticipation', input } });
    }
    return moves;
  }

  /** В polis есть периоды человека, но не этот: их завёл не перенос. */
  private isForeign(participant: Participant | undefined): boolean {
    if (this.stay === undefined || participant === undefined) return false;
    const { periods } = participant;
    const mine = this.source.ids.periodId(this.view.uuid, this.stay);
    return periods.length > 0 && !periods.some((it) => it.periodId === mine);
  }

  outcomeStep(
    participant: Participant | undefined,
  ): StreamPolisStep | undefined {
    const outcome = this.outcome();
    const happened = this.outcomeDay();
    if (outcome === undefined || happened === undefined) return undefined;
    if (participant?.outcome?.text === outcome) return undefined;
    const { polisId } = this.source.ids;
    const personId = this.view.userId;
    return {
      name: 'setOutcome',
      input: { polisId, personId, outcome, happened },
    };
  }

  /** Исход без автора: с автором его поставили уже при новой версии. */
  private outcome(): string | undefined {
    const mine = this.student.outcome();
    if (mine === undefined || mine.by !== undefined) return undefined;
    return StudentArDef.statuses[mine.outcome].label;
  }

  outcomeDay(): PastDay | undefined {
    const { completedAt } = this.view;
    if (this.outcome() === undefined || completedAt === undefined) {
      return undefined;
    }
    return pastDay(completedAt);
  }

  /**
   * День записи. Первый шаг раньше неё — учился до записи, позже запуска —
   * принят в идущий поток по заявке: тогда верен день шага. Шаг после ухода —
   * уже следующего периода. `enrolledAt` новая запись переписывает, поэтому
   * день — из периода.
   */
  private came(): PastDay {
    const { enrolledAt, steps } = this.view;
    const enrolled = pastDay(this.stay?.from ?? enrolledAt);
    const issuedAt = steps[0]?.issuedAt;
    if (issuedAt === undefined || this.launchedAt === undefined)
      return enrolled;
    const issued = pastDay(issuedAt);
    const gone = this.gone();
    if (gone !== undefined && issued.day > gone.day) return enrolled;
    if (issued.day < enrolled.day) return pastDay(issuedAt, true);
    if (issued.day === enrolled.day) return enrolled;
    return issued.day > pastDay(this.launchedAt).day
      ? pastDay(issuedAt, true)
      : enrolled;
  }

  private gone(): PastDay | undefined {
    if (this.stay?.gone === undefined) return undefined;
    const at = this.source.leftAt.get(this.view.uuid) ?? this.stay.gone.at;
    return pastDay(at, true);
  }
}
