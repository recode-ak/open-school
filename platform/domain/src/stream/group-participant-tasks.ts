import type { AppTask } from '@o-scl/domain/projects/contract';
import type { ReadonlyAr } from 'dmg-core';
import { GroupOutsidersDqs } from './group-outsiders.dqs';
import type { GroupOutsiderCandidate } from './group-outsiders.types';
import type { GroupParticipantAr } from './group-participant/group-participant.ar';
import { STREAM_TASK_KINDS } from './stream-tasks.const';

/**
 * Правило «что ждёт» по группе студентов — одно для команд и сверки: ждущая
 * заявка и участник без основания ждут решения организаторов школы. Дела лежат
 * в полисе школы, текст видят все — имён в нём нет. Организаторов нет — ждать
 * некого.
 *
 * @see ./group-participant-tasks.test.ts
 */
export class GroupParticipantTasks {
  constructor(
    private readonly schoolPolisId: string,
    private readonly organizerIds: readonly string[],
  ) {}

  /** Всё, чего ждёт участник: решение по нему может снять оба дела сразу. */
  waiting(candidate: GroupOutsiderCandidate): AppTask[] {
    return [
      ...this.request(candidate.participant),
      ...this.outsider(candidate),
    ];
  }

  request(participant: ReadonlyAr<GroupParticipantAr>): AppTask[] {
    const request = participant.joinRequest();
    if (request?.status !== 'pending') return [];
    return this.task(participant, {
      kind: STREAM_TASK_KINDS.groupJoinRequest,
      text: 'Разобрать заявку в группу студентов',
      since: request.requestedAt,
    });
  }

  outsider(candidate: GroupOutsiderCandidate): AppTask[] {
    const outsiders = new GroupOutsidersDqs([candidate]).outsiders();
    return outsiders.flatMap(({ since }) =>
      this.task(candidate.participant, {
        kind: STREAM_TASK_KINDS.groupOutsider,
        text: 'Решить, оставить ли участника в группе студентов',
        since,
      }),
    );
  }

  private task(
    participant: ReadonlyAr<GroupParticipantAr>,
    about: Pick<AppTask, 'kind' | 'text' | 'since'>,
  ): AppTask[] {
    if (this.organizerIds.length === 0) return [];
    const { uuid } = participant;
    return [
      {
        ...about,
        key: uuid,
        refs: { participantId: uuid, userId: participant.personId() },
        personIds: [...this.organizerIds],
        polisId: this.schoolPolisId,
      },
    ];
  }
}
