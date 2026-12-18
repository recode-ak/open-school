import type { ReadonlyAr } from 'dmg-core';
import { GroupBasesDqs } from './group-bases.dqs';
import type { StudentAr } from './student/student.ar';
import { STUDENT_GROUP_KEY } from './student-group.const';
import type { GroupBasisFacts, GroupMemberTarget } from './student-group.types';

/**
 * DQS «кого исключить из группы студентов» (DOM-07): ушёл с потока — исключают
 * пользователя его записи, если у него нет основания остаться. Основания
 * решает `GroupBasesDqs`; цель берётся из записи, поэтому устаревшее событие не
 * исключает вернувшегося. «Убрать» при пересмотре выпускников даёт событие на
 * каждую запись человека, а вывод один (П-7): цель — только у записи, которую
 * убрали последней (тот же момент — меньший id), — по ней же уходит одно
 * сообщение о выводе.
 */
export class GroupExclusionsDqs {
  private readonly bases: GroupBasesDqs;

  /**
   * @param left запись, чей владелец пересматривается (из события ухода или
   * смены выбора); `undefined` — её уже нет.
   * @param userRecords все записи её пользователя.
   * @param facts роли школы и потоки с удалённой темой.
   */
  constructor(
    private readonly left: ReadonlyAr<StudentAr> | undefined,
    private readonly userRecords: readonly ReadonlyAr<StudentAr>[],
    private readonly facts: GroupBasisFacts,
  ) {
    this.bases = new GroupBasesDqs(userRecords, facts);
  }

  /** Цели исключения; пусто — исключать некого. */
  exclusions(): GroupMemberTarget[] {
    if (this.left === undefined) return [];
    if (this.bases.hasBasis()) return [];
    if (!this.decides(this.left)) return [];
    return [{ community: STUDENT_GROUP_KEY, person: this.left.view().userId }];
  }

  /**
   * Цели вывода, который случился из-за удаления темы потока записи: те же
   * `exclusions()`, но только если тема её потока удалена. Повод — смена
   * выбора «что дальше»: у убранного при пересмотре выпускника тема может
   * быть жива, и сообщение «тема удалена» было бы неправдой (V1 ревью Ф4).
   */
  afterTopicRemoval(): GroupMemberTarget[] {
    if (this.left === undefined) return [];
    if (!this.facts.removedTopicStreamIds.has(this.left.view().streamId)) {
      return [];
    }
    return this.exclusions();
  }

  /**
   * Запись решает вывод: не убрана при пересмотре (уход, смена выбора) или
   * убрана последней среди убранных записей человека; в один момент — с
   * меньшим id.
   */
  private decides(record: ReadonlyAr<StudentAr>): boolean {
    const at = record.alumniRemovedAt();
    if (at === undefined) return true;
    return this.userRecords.every((other) => {
      const otherAt = other.alumniRemovedAt();
      if (otherAt === undefined || other.uuid === record.uuid) return true;
      return at > otherAt || (at === otherAt && record.uuid < other.uuid);
    });
  }
}
