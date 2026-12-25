import { LocalZone } from '@o-scl/kernel';

const DAY_MS = 86_400_000;

/**
 * Сколько дней задача ждёт: календарные дни по зоне человека от момента «ждёт
 * с» до часов `now` — разница местных дней, а не полных суток. Одна мера для
 * «⏳ Ждёт» «Моих задач» и «ждёт N дн.» утренней сводки.
 */
export class WaitingDays {
  private readonly zone: LocalZone;

  constructor(
    timeZone: string,
    private readonly now: number,
  ) {
    this.zone = LocalZone.of(timeZone);
  }

  /** Дни от `since` до сегодня по зоне; тот же местный день — 0. */
  since(since: number): number {
    return (
      (Date.parse(this.zone.dayOf(this.now)) -
        Date.parse(this.zone.dayOf(since))) /
      DAY_MS
    );
  }
}
