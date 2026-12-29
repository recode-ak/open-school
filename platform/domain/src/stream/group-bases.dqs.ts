import type { ReadonlyAr } from 'dmg-core';
import type { StudentAr } from './student/student.ar';
import type { GroupBasis, GroupBasisFacts } from './student-group.types';

/**
 * DQS «основания членства в группе студентов школы» (DOM-07): по записям
 * пользователя и фактам решает, есть ли основание остаться в группе. Порядок
 * оснований фиксирован и не зависит от порядка записей. Ушёл из потока, куда
 * пришёл после выпуска, — прошлый выпуск не держит ни темой, ни выбором
 * «дальше». Только читает (DOM-14): ни часов, ни репозиториев.
 *
 * @see group-bases.dqs.test.ts — ветки оснований
 */
export class GroupBasesDqs {
  constructor(
    private readonly records: readonly ReadonlyAr<StudentAr>[],
    private readonly facts: GroupBasisFacts,
  ) {}

  /**
   * Все найденные основания в фиксированном порядке: `studying`,
   * `wants_to_continue`, `graduate`, `school_role`, `organizer_decision`.
   */
  bases(): GroupBasis[] {
    const bases: GroupBasis[] = [];
    if (this.records.some((record) => record.isInProgress())) {
      bases.push('studying');
    }
    const holding = this.records.filter((record) => !this.isLeftBehind(record));
    if (holding.some((record) => record.wantsToContinue())) {
      bases.push('wants_to_continue');
    }
    if (holding.some((record) => this.isGraduate(record))) {
      bases.push('graduate');
    }
    if (this.facts.schoolRoles.length > 0) bases.push('school_role');
    if (this.facts.admittedByOrganizer) bases.push('organizer_decision');
    return bases;
  }

  /** Основание есть — из группы не исключают. */
  hasBasis(): boolean {
    return this.bases().length > 0;
  }

  /**
   * Выпускник, чью тему ещё не удалил бот и которого организатор не убрал при
   * пересмотре: тема удалена или запись убрана — основание `graduate`
   * пропадает. Пока тем у потоков нет — набор пуст.
   */
  private isGraduate(record: ReadonlyAr<StudentAr>): boolean {
    return (
      record.holdsAlumniBasis() &&
      !this.facts.removedTopicStreamIds.has(record.view().streamId)
    );
  }

  /**
   * Прошлый ли это выпуск: после него человек пришёл в другой поток и ушёл из
   * него. «Пришёл» — начало последнего периода участия: он бывает и новым
   * периодом той же записи (вернулся). Пришёл раньше выпуска — выпуск держит,
   * когда бы ни ушёл.
   */
  private isLeftBehind(graduate: ReadonlyAr<StudentAr>): boolean {
    const graduatedAt = graduate.firstGraduatedAt();
    if (graduatedAt === undefined) return false;
    return this.records.some((record) => {
      const cameAt = record.stays().at(-1)?.from;
      return (
        GroupBasesDqs.isLeft(record) &&
        cameAt !== undefined &&
        cameAt > graduatedAt
      );
    });
  }

  /**
   * Ушёл ли с учёбы: шаг выдан строго раньше ухода. Первый шаг выдают запуск
   * потока и приём в идущий; запуск выдаёт его и тому, кто отменил запись до
   * старта, — позже ухода, а у прежней записи без периодов днём ухода
   * становится сама эта выдача. Отмена — не уход; занимался ли человек, не
   * важно.
   */
  private static isLeft(record: ReadonlyAr<StudentAr>): boolean {
    if (record.outcomeCategory() !== 'abandoned') return false;
    const leftAt = record.stays().at(-1)?.gone?.at;
    if (leftAt === undefined) return false;
    return record.view().steps.some(({ issuedAt }) => issuedAt < leftAt);
  }
}
