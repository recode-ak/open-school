import { isDeepStrictEqual } from 'node:util';
import {
  type StreamState,
  StudentAr,
  type StudentState,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import { pastDay } from '../polis-past/past-day';
import type {
  StreamRows,
  SwitchComparison,
  SwitchDifference,
  SwitchDifferenceKind,
  SwitchPolis,
  SwitchRead,
  SwitchSource,
} from './polis-switch.types';

type Stay = ReturnType<StudentAr['stays']>[number];
type Participant = NonNullable<
  ReturnType<SwitchPolis['participants']['get']>
>[number];
type Period = Participant['periods'][number];

const STUDENT_OWN_FIELDS: ReadonlySet<string> = new Set([
  'stays',
  'firstOutcomeAt',
]);
/** Поля, у которых своё сравнение; остальные обязаны совпасть. */
const STREAM_OWN_FIELDS: ReadonlySet<string> = new Set([
  'completedAt',
  'launchedBy',
  'completedBy',
]);

const FINISHED: ReadonlySet<StreamState['status']> = new Set([
  'completed',
  'archived',
]);

/**
 * Прежние записи против прочитанных новыми репозиториями — поле за полем, а дни
 * участия и исхода — ещё и против дней polis. Отличие либо известно заранее
 * (`SwitchDifferenceKind`), либо помеха.
 */
export class SwitchCompare {
  private readonly differences: SwitchDifference[] = [];
  private readonly problems: string[] = [];

  constructor(
    private readonly source: Pick<SwitchSource, 'zone'>,
    private readonly polis: SwitchPolis,
  ) {}

  run(prior: StreamRows, read: SwitchRead): SwitchComparison {
    const streams = new Map(read.streams.map((it) => [it.uuid, it]));
    const students = new Map(read.students.map((it) => [it.uuid, it]));
    const unread: string[] = [];
    for (const row of prior.streams) {
      const now = streams.get(row.uuid);
      if (now === undefined) unread.push(row.uuid);
      else this.stream(row, now);
    }
    for (const row of prior.students) {
      const now = students.get(row.uuid);
      if (now === undefined) unread.push(row.uuid);
      else this.student(row, now);
    }
    const lost = unread.map((id) => `${id}: вместе с polis не читается`);
    return {
      differences: this.differences,
      // Чего не собрать, уже сказали половины.
      problems: [...new Set([...read.problems, ...this.problems, ...lost])],
    };
  }

  private stream(row: StreamState, now: StreamState): void {
    const { uuid } = row;
    this.fields(uuid, row, now, STREAM_OWN_FIELDS);
    if (row.completedAt !== now.completedAt) {
      const isSet = row.completedAt === undefined && FINISHED.has(row.status);
      if (isSet) this.differ('completed_at', uuid);
      else this.refuse(uuid, 'другое поле completedAt');
    }
    if (row.launchedBy !== undefined || row.completedBy !== undefined) {
      this.differ('authors', uuid);
    }
  }

  private student(row: StudentState, now: StudentState): void {
    const { uuid, streamId, userId } = row;
    this.fields(uuid, row, now, STUDENT_OWN_FIELDS);
    if (row.firstOutcomeAt !== now.firstOutcomeAt) {
      if (row.firstOutcomeAt === undefined) this.differ('first_outcome', uuid);
      else this.refuse(uuid, 'другое поле firstOutcomeAt');
    }
    const participant = this.polis.participants
      .get(streamId)
      ?.find(({ person }) => person.personId === userId);
    this.stays(row, now, participant);
    this.outcomeDay(row, participant);
  }

  private fields(
    uuid: string,
    row: object,
    now: object,
    except: ReadonlySet<string>,
  ): void {
    const [one, other] = [new Map(Object.entries(row)), Object.entries(now)];
    const known = new Map(other);
    for (const name of new Set([...one.keys(), ...known.keys()])) {
      if (except.has(name)) continue;
      if (!isDeepStrictEqual(one.get(name), known.get(name))) {
        this.refuse(uuid, `другое поле ${name}`);
      }
    }
  }

  private stays(
    row: StudentState,
    now: StudentState,
    participant: Participant | undefined,
  ): void {
    const { uuid } = row;
    const was = StudentAr.restore(row).stays();
    const stays = StudentAr.restore(now).stays();
    if (was.length !== stays.length) {
      const counts = `в школе ${was.length}, с polis ${stays.length}`;
      this.refuse(uuid, `периодов участия: ${counts}`);
      return;
    }
    for (const [i, stay] of was.entries()) {
      const other = stays[i];
      if (other === undefined) continue;
      this.stay(uuid, stay, other);
      const { periodId } = other;
      const period = participant?.periods.find(
        (it) => it.periodId === periodId,
      );
      this.days(uuid, stay, period);
    }
  }

  private stay(uuid: string, was: Stay, now: Stay): void {
    const moments = ({ from, gone }: Stay) => [from, gone?.at, gone?.idleDays];
    if (!isDeepStrictEqual(moments(was), moments(now))) {
      this.refuse(uuid, 'другие моменты участия');
    }
    const isRestored = was.came === 'unknown';
    if (isRestored) this.differ('came', uuid);
    else if (was.came !== now.came) {
      this.refuse(uuid, `приход: в школе ${was.came}, в polis ${now.came}`);
    }
    const [by, byNow] = [was.gone?.by, now.gone?.by];
    if (by === byNow) return;
    if (isRestored) this.differ('gone_by', uuid);
    else this.refuse(uuid, `уход: в школе ${by}, в polis ${byNow}`);
  }

  /**
   * Примерный день прихода polis взял из начала потока, день ухода прошлого
   * периода — из прежних копий: оба вернее школьных. Точный обязан совпасть.
   */
  private days(uuid: string, stay: Stay, period: Period | undefined): void {
    const [came, gone] = [period?.came, period?.gone];
    if (came !== undefined) {
      const isKnown = came.happened?.approximate === true;
      this.day(uuid, 'прихода', stay.from, came, isKnown && 'came_day');
    }
    if (gone !== undefined && stay.gone !== undefined) {
      const isKnown = stay.came === 'unknown';
      this.day(uuid, 'ухода', stay.gone.at, gone, isKnown && 'gone_day');
    }
  }

  /** `known` — каким известным отличием будет другой день; нет — помеха. */
  private day(
    uuid: string,
    what: string,
    at: Timestamp,
    { happened, at: written }: NonNullable<Period['came'] | Period['gone']>,
    known: SwitchDifferenceKind | false,
  ): void {
    const { day } = pastDay(at);
    const inPolis = happened?.day ?? pastDay(written).day;
    if (day === inPolis) return;
    if (known) this.differ(known, uuid, { school: day, polis: inPolis });
    else {
      this.refuse(uuid, `день ${what}: в школе ${day}, в polis ${inPolis}`);
    }
  }

  private outcomeDay(
    { uuid, completedAt }: StudentState,
    participant: Participant | undefined,
  ): void {
    const outcome = participant?.outcome;
    if (completedAt === undefined || outcome === undefined) return;
    const { day } = pastDay(completedAt);
    const inPolis = outcome.happened?.day ?? pastDay(outcome.at).day;
    if (day !== inPolis) {
      this.refuse(uuid, `день исхода: в школе ${day}, в polis ${inPolis}`);
    } else if (this.source.zone.dayOf(completedAt) !== day) {
      this.differ('outcome_zone', uuid);
    }
  }

  private differ(
    kind: SwitchDifferenceKind,
    id: string,
    days?: SwitchDifference['days'],
  ): void {
    this.differences.push({ kind, id, ...(days && { days }) });
  }

  private refuse(id: string, problem: string): void {
    this.problems.push(`${id}: ${problem}`);
  }
}
