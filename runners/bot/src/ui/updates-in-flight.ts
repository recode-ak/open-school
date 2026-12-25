/**
 * Принятое, но не законченное: по одной записи на апдейт. Остановка ждёт
 * `idle`, а не дождалась — пишет в лог `size`.
 */
export class UpdatesInFlight {
  private readonly works = new Set<Promise<void>>();

  get size(): number {
    return this.works.size;
  }

  /** Запись живёт до конца работы, удачного или нет. */
  add(work: Promise<void>): void {
    const done = () => {
      this.works.delete(tracked);
    };
    const tracked: Promise<void> = work.then(done, done);
    this.works.add(tracked);
  }

  /** Ждёт, пока не останется ничего, и добавленное за время ожидания тоже. */
  async idle(): Promise<void> {
    while (this.works.size > 0) await Promise.all(this.works);
  }
}
