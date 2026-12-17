import type { ReadonlyAr } from 'dmg-core';
import type { StudentAr } from './student/student.ar';

/**
 * DQS «своя запись в потоке» (DOM-07, API-01): единственное место выбора записи
 * пользователя в потоке — самая новая по `enrolledAt` — и порядка показа всех
 * его записей (`ordered`). Записи пользователя уже отобраны вызывающим
 * (`findByUser`), статус не важен: у потока бывает и ушедший, и зачисленный
 * заново. Запись в потоке спрашивают выбор «что дальше» и чтение для карточки,
 * чтобы оба видели одну запись. Только читает (DOM-14).
 */
export class OwnStudentDqs<R extends ReadonlyAr<StudentAr>> {
  constructor(private readonly records: readonly R[]) {}

  /** Самая новая по `enrolledAt` запись в потоке; нет записи — `undefined`. */
  inStream(streamId: string): R | undefined {
    let newest: R | undefined;
    for (const record of this.records) {
      if (!record.belongsToStream(streamId)) continue;
      if (
        newest === undefined ||
        record.view().enrolledAt > newest.view().enrolledAt
      ) {
        newest = record;
      }
    }
    return newest;
  }

  /**
   * Все записи пользователя в порядке показа: живые (`isInProgress`) первыми,
   * затем по `enrolledAt` убыванию (свежие сверху), при равенстве — по `uuid`
   * (порядок не зависит от порядка входа). Законченные итогом или уходом
   * включены: «мои записи» — история учёбы, а не только текущая. Только читает
   * (DOM-14).
   */
  ordered(): R[] {
    return [...this.records].sort((a, b) => {
      const liveA = a.isInProgress();
      const liveB = b.isInProgress();
      if (liveA !== liveB) return liveA ? -1 : 1;
      const first = a.view();
      const second = b.view();
      if (first.enrolledAt !== second.enrolledAt) {
        return second.enrolledAt - first.enrolledAt;
      }
      if (first.uuid === second.uuid) return 0;
      return first.uuid < second.uuid ? -1 : 1;
    });
  }
}
