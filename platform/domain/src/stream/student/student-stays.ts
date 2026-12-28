import type { Timestamp } from 'dmg-core';
import type { StudentState, StudentStay } from './student.state';

/**
 * Периоды участия записи: когда человек пришёл в поток и когда ушёл. По ним
 * участие в потоке передаётся в polis. У записей до появления поля период
 * восстанавливается по тому, что запись помнит, — один, последний:
 * `came: 'unknown'` отличает его от настоящих. Запись меняет только агрегат,
 * класс отдаёт новый список.
 */
export class StudentStays {
  constructor(private readonly state: StudentState) {}

  /** Все периоды от старых к новым; у заявки и отказа их нет. */
  all(): readonly StudentStay[] {
    return this.state.stays ?? this.restored();
  }

  /** Периоды с новым, начатым в `from`; id в polis — из «начатого». */
  started(from: Timestamp, came: 'self' | 'accepted'): StudentStay[] {
    const periodId = this.state.begun?.periodId;
    return [...this.all(), { from, came, ...(periodId && { periodId }) }];
  }

  /** Периоды, где открытый последний кончился уходом `gone`. */
  ended(gone: NonNullable<StudentStay['gone']>): StudentStay[] {
    return this.all().map((stay) =>
      stay.gone === undefined ? { ...stay, gone } : stay,
    );
  }

  private restored(): StudentStay[] {
    const { status, enrolledAt, abandonDetails } = this.state;
    if (status === 'requested' || status === 'declined') return [];
    const stay: StudentStay = { from: enrolledAt, came: 'unknown' };
    if (status !== 'abandoned') return [stay];
    const by = abandonDetails?.who ?? 'unknown';
    return [{ ...stay, gone: { at: this.restoredLeftAt(), by } }];
  }

  /**
   * День ухода прежней записи: запомненный просьбой вернуться, иначе — концом
   * паузы или занятия, которые закрыл уход, иначе — последняя перемена записи.
   * Следы не позже последнего возврата (`activeSince`) — от прошлого ухода.
   * Занятие закрывает и исход, поэтому уход — последняя из отметок.
   */
  private restoredLeftAt(): Timestamp {
    const { returnRequest, pauses, studySessions, updatedAt } = this.state;
    if (returnRequest !== undefined) return returnRequest.leftAt;
    const since = this.state.activeSince ?? this.state.enrolledAt;
    const marks: Timestamp[] = [];
    for (const { ended } of pauses ?? []) {
      if (ended?.by === 'left') marks.push(ended.at);
    }
    for (const { endedAt, closedBy } of studySessions ?? []) {
      if (closedBy === 'record_closed' && endedAt !== undefined) {
        marks.push(endedAt);
      }
    }
    const own = marks.filter((at) => at > since);
    return own.length === 0 ? updatedAt : Math.max(...own);
  }
}
