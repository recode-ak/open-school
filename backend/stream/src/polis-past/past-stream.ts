import {
  type StreamPolisNow,
  StreamPolisResult,
  type StreamPolisStep,
} from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';
import { pastDay } from './past-day';
import { PastRecord } from './past-record';
import type { PastDay, PastPlan, PastSource } from './polis-past.types';

type Participant = StreamPolisNow['participants'][number];

/**
 * Перенос прошлого одного потока в polis: что внести, какими днями и что
 * мешает. Закрывает только то, что завершилось до появления авторов; остальное
 * досылает сверка (`StreamPolisDcs`) — для неё перенос и заводит полис.
 */
export class PastStream {
  private readonly records: readonly PastRecord[];

  /** `now` нет — polis потока не знает. */
  constructor(
    private readonly source: PastSource,
    private readonly now: StreamPolisNow | undefined,
  ) {
    const launchedAt = this.launchedAt();
    this.records = source.students.map(
      (student) => new PastRecord(source, student, launchedAt),
    );
  }

  plan(): PastPlan {
    const founded = this.founded();
    const closed = this.closed();
    const known = this.known();
    const people = this.records.flatMap((it) => it.person() ?? []);
    const isForeignEnd =
      this.now?.polis.closed !== undefined && !this.source.stream.isFinished();
    const about = { founded, people, ...(closed && { closed }) };
    if (isForeignEnd) {
      const problems = ['в polis поток закрыт, а в школе идёт'];
      return { ...about, steps: [], problems };
    }
    return {
      ...about,
      steps: [
        ...this.found(founded),
        ...this.participants(known),
        ...this.complete(closed),
      ],
      problems: this.problems(known, founded, closed),
    };
  }

  private known(): ReadonlyMap<string, Participant> {
    const people = this.now?.participants ?? [];
    return new Map(people.map((it) => [it.person.personId, it]));
  }

  private problems(
    known: ReadonlyMap<string, Participant>,
    founded: PastDay,
    closed?: PastDay,
  ): readonly string[] {
    const { completedAt, status } = this.source.stream.view();
    const userIds = this.records.flatMap((it) => it.person()?.userId ?? []);
    const twice = userIds.filter((it, i) => userIds.indexOf(it) !== i);
    const today = pastDay(this.source.at).day;
    const days = [
      founded,
      ...(closed ? [closed] : []),
      ...this.records.flatMap((it) => it.days()),
    ];
    const future = days.find(({ day }) => day > today);
    return [
      ...(future ? [`день ещё не наступил: ${future.day}`] : []),
      // Архивация сдвигает `updatedAt`: завершение по нему уже не узнать.
      ...(closed && status === 'archived' && completedAt === undefined
        ? ['день закрытия неизвестен: поток в архиве']
        : []),
      ...[...new Set(twice)].map((it) => `${it}: две записи в потоке`),
      ...this.records.flatMap((it) =>
        it.problems(closed, known.get(it.person()?.userId ?? '')),
      ),
    ];
  }

  private found(happened: PastDay): StreamPolisStep[] {
    const { stream, ids, name, moverId: by } = this.source;
    const { polisId, parentId, projectId } = ids;
    const steps: StreamPolisStep[] = [];
    const leaderId = stream.mentorId();
    if (this.now === undefined) {
      const input = {
        polisId,
        parentId,
        kind: 'project' as const,
        name,
        leaderId,
        ...(leaderId !== by && { organizerIds: [by] }),
        basis: 'Перенос прошлого потока из школы',
        ownerApp: 'open-school' as const,
        happened,
      };
      steps.push({ name: 'foundPolis', by, input });
    }
    if (this.now?.project === undefined) {
      const result = new StreamPolisResult(stream).text();
      const place = { projectId, polisId: parentId, ownPolisId: polisId };
      const input = { ...place, name, result, happened };
      steps.push({ name: 'createProject', by, input });
    }
    return steps;
  }

  /** Приходы и уходы — от старых к новым, затем исходы. */
  private participants(
    known: ReadonlyMap<string, Participant>,
  ): StreamPolisStep[] {
    const own = this.records.flatMap((record) => {
      const userId = record.person()?.userId;
      return userId === undefined ? [] : [{ record, it: known.get(userId) }];
    });
    // Устойчива: уход в день прихода остаётся после него.
    const moves = own
      .flatMap(({ record, it }) => record.moves(it))
      .sort((a, b) => a.day.localeCompare(b.day));
    const outcomes = own.flatMap(
      ({ record, it }) => record.outcomeStep(it) ?? [],
    );
    return [...moves.map(({ step }) => step), ...outcomes];
  }

  private complete(happened: PastDay | undefined): StreamPolisStep[] {
    if (happened === undefined) return [];
    if (this.now?.project?.state === 'completed') return [];
    const { stream, ids, moverId: by } = this.source;
    const words = new StreamPolisResult(stream).text();
    const input = { projectId: ids.projectId, words, happened };
    return [{ name: 'completeProject', by, input }];
  }

  /** Заведён не позже, чем пришёл первый: прежние записи бывают старше потока. */
  private founded(): PastDay {
    const { createdAt } = this.source.stream.view();
    const first = this.records
      .flatMap((it) => it.person()?.came.day ?? [])
      .sort()[0];
    const created = pastDay(createdAt);
    if (first === undefined || first >= created.day) return created;
    return { day: first, approximate: true, imported: true };
  }

  /** Нет — закрывать не переносу: поток идёт или завершение помнит автора. */
  private closed(): PastDay | undefined {
    const { stream } = this.source;
    if (!stream.isFinished() || stream.completedBy() !== undefined) {
      return undefined;
    }
    const { completedAt, updatedAt } = stream.view();
    if (completedAt !== undefined) return pastDay(completedAt);
    const { day } = pastDay(updatedAt);
    const last = this.records
      .flatMap((it) => it.outcomeDay()?.day ?? [])
      .reduce((a, b) => (b > a ? b : a), day);
    return { day: last, approximate: true, imported: true };
  }

  /** Запуск потоки помнят с 2026-12-19, прошлые старше: он — первый выданный шаг. */
  private launchedAt(): Timestamp | undefined {
    const issued = this.source.students.flatMap(
      (it) => it.view().steps[0]?.issuedAt ?? [],
    );
    return issued.length === 0 ? undefined : Math.min(...issued);
  }
}
