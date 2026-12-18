import type {
  AlumniCandidate,
  GroupBasisFacts,
  GroupOutsiderCandidate,
  GroupParticipantAr,
  GroupPersonFacts,
  StudentAr,
  TopicLeaverCandidate,
} from '@o-scl/domain/stream';
import type { ReadonlyAr } from 'dmg-core';
import type { StreamDeps } from '../stream.module';
import { GroupParticipantId } from './group-participant-id';

/** Что нужно сборщику из резолвера модуля. */
export type GroupFactsDeps = Pick<
  StreamDeps,
  'schoolId' | 'school' | 'streams' | 'students' | 'participants'
>;

/** Человек: его записи студента и все факты оснований. */
export type PersonBasis = {
  readonly records: readonly StudentAr[];
  readonly facts: GroupBasisFacts;
};

/**
 * Запись из события и её человек: все его записи и факты оснований; записи
 * нет — пустые записи и факты без человека.
 */
export type RecordBasis = {
  readonly left: StudentAr | undefined;
  readonly userRecords: readonly StudentAr[];
  readonly facts: GroupBasisFacts;
};

/** Участник группы без основания с его записями студента и фактами оснований. */
export type OutsiderLoaded = GroupOutsiderCandidate & {
  readonly participant: GroupParticipantAr;
  readonly records: readonly StudentAr[];
  readonly facts: GroupBasisFacts;
};

/**
 * Сборщик фактов человека группы студентов: единственное место
 * прикладного слоя, где из портов собираются роли школы, потоки с удалённой
 * темой и решение организатора о заявке. UC группы и query исключения по потоку
 * берут факты здесь; основания по ним решает `GroupBasesDqs`.
 *
 * Потоки с удалённой темой — только у выпускников: идущему студенту тема не
 * основание. Один запрос на все потоки человека (`findByIds`): размеры — десятки.
 *
 * @see group-participant/group-facts.collector.test.ts — ветки сборки
 */
export class GroupFactsCollector {
  constructor(private readonly deps: GroupFactsDeps) {}

  /**
   * Факты человека, которых нет в его записях студента. `userId` нет — у записи
   * нет человека: ролей и потоков тоже нет.
   */
  async person(
    userId: string | undefined,
    records: readonly ReadonlyAr<StudentAr>[],
  ): Promise<GroupPersonFacts> {
    return {
      schoolRoles: userId === undefined ? [] : this.deps.school.rolesOf(userId),
      removedTopicStreamIds: await this.removedTopicStreamIds(records),
    };
  }

  /** Все факты оснований: факты человека и решение организатора о заявке. */
  async basis(
    userId: string | undefined,
    records: readonly ReadonlyAr<StudentAr>[],
    participant: ReadonlyAr<GroupParticipantAr> | undefined,
  ): Promise<GroupBasisFacts> {
    return {
      ...(await this.person(userId, records)),
      admittedByOrganizer: participant?.isAdmittedByOrganizer() === true,
    };
  }

  /**
   * Записи и все факты оснований человека по id: запись участника и записи
   * студента читаются вместе. Одна загрузка для своих чтений о группе —
   * ссылки в группу и основания остаться.
   */
  async ofPerson(userId: string): Promise<PersonBasis> {
    const [participant, records] = await Promise.all([
      this.participantOf(userId),
      this.deps.students.findByUser(userId),
    ]);
    return {
      records,
      facts: await this.basis(userId, records, participant),
    };
  }

  /**
   * Запись по id, все записи её человека и факты оснований — одна загрузка
   * для запросов вывода по событию записи (исключение и получатели сообщения
   * о выводе).
   */
  async ofRecord(studentId: string): Promise<RecordBasis> {
    const left = await this.deps.students.findById(studentId);
    const userId = left?.view().userId;
    if (userId === undefined) {
      return {
        left,
        userRecords: [],
        facts: await this.basis(undefined, [], undefined),
      };
    }
    const { records, facts } = await this.ofPerson(userId);
    return { left, userRecords: records, facts };
  }

  /**
   * Кандидаты на исключение после удаления темы потока: его выпускники — по
   * одному на человека, со всеми его записями и фактами.
   */
  async leaverCandidates(streamId: string): Promise<TopicLeaverCandidate[]> {
    const graduates = (await this.deps.students.findByStream(streamId)).filter(
      (record) => record.isGraduate(),
    );
    const userIds = [...new Set(graduates.map((r) => r.view().userId))];
    const candidates: TopicLeaverCandidate[] = [];
    for (const userId of userIds) {
      const records = await this.deps.students.findByUser(userId);
      candidates.push({
        userId,
        records,
        facts: await this.basis(
          userId,
          records,
          await this.participantOf(userId),
        ),
      });
    }
    return candidates;
  }

  /**
   * Кандидаты на пересмотр выпускников: все завершённые записи — по
   * одному кандидату на человека, со всеми его записями и фактами. Запрос на
   * каждого — N+1: выпускников десятки–сотни, как у кандидатов темы.
   */
  async alumniCandidates(): Promise<AlumniCandidate[]> {
    const graduates = await this.deps.students.findGraduates();
    const userIds = [...new Set(graduates.map((r) => r.view().userId))];
    const candidates: AlumniCandidate[] = [];
    for (const userId of userIds) {
      const records = await this.deps.students.findByUser(userId);
      candidates.push({
        userId,
        records,
        facts: await this.basis(
          userId,
          records,
          await this.participantOf(userId),
        ),
      });
    }
    return candidates;
  }

  /**
   * Участник без основания по id — с его записями студента и всеми фактами
   * оснований (роли, удалённые темы, решение организатора). `undefined` —
   * записи нет. Одна загрузка для карточки, «Оставить» и «Исключить».
   */
  async outsiderCandidate(
    participantId: string,
  ): Promise<OutsiderLoaded | undefined> {
    const participant = await this.deps.participants.findById(participantId);
    return participant && this.outsiderOf(participant);
  }

  /**
   * Кандидаты в участники без основания: каждый с записью о входе в обход — с
   * его записями студента и фактами. Запрос на каждого — N+1: десятки, как у
   * экрана «Участники без основания». Кто виден в списке, решает
   * `GroupOutsidersDqs`.
   */
  async outsiderCandidates(): Promise<OutsiderLoaded[]> {
    const outsiders = await this.deps.participants.findOutsiders();
    const candidates: OutsiderLoaded[] = [];
    for (const participant of outsiders) {
      candidates.push(await this.outsiderOf(participant));
    }
    return candidates;
  }

  private async outsiderOf(
    participant: GroupParticipantAr,
  ): Promise<OutsiderLoaded> {
    const userId = participant.personId();
    const records = await this.deps.students.findByUser(userId);
    return {
      participant,
      records,
      facts: await this.basis(userId, records, participant),
    };
  }

  /** Потоки, тему которых удалил бот, — среди потоков выпускника. */
  private async removedTopicStreamIds(
    records: readonly ReadonlyAr<StudentAr>[],
  ): Promise<ReadonlySet<string>> {
    const ids = new Set(
      records
        .filter((record) => record.isGraduate())
        .map((record) => record.view().streamId),
    );
    if (ids.size === 0) return new Set();
    const streams = await this.deps.streams.findByIds([...ids]);
    return new Set(
      streams.filter((stream) => stream.isTopicRemoved()).map((s) => s.uuid),
    );
  }

  private participantOf(
    userId: string,
  ): Promise<GroupParticipantAr | undefined> {
    return this.deps.participants.findById(
      GroupParticipantId.of(this.deps.schoolId, userId),
    );
  }
}
