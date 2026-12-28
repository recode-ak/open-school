/** Что пробуют: запись или поток — по id. */
type Attempted = { readonly uuid: string };

/**
 * Порядок попыток задания: кого ещё не пробовали — вперёд, за ними давние.
 * Живёт в памяти задания: после перезапуска порядок складывается заново.
 * Доведённых не забывает — это десятки id за жизнь процесса.
 *
 * @see ./finish-polis-steps.job.test.ts
 */
export class AttemptQueue {
  /** От давних попыток к недавним: `Set` хранит порядок добавления. */
  private readonly tried = new Set<string>();

  sorted<T extends Attempted>(items: readonly T[]): T[] {
    const order = [...this.tried];
    // Кого не пробовали, у того -1; равные остаются в порядке хранилища
    return items.toSorted(
      (a, b) => order.indexOf(a.uuid) - order.indexOf(b.uuid),
    );
  }

  note({ uuid }: Attempted): void {
    this.tried.delete(uuid);
    this.tried.add(uuid);
  }
}
