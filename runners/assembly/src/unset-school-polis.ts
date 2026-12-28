import type { StreamPolisReader } from '@o-scl/be-stream';

/**
 * Потоки и участие там, где сервис polis есть, а полис школы (`School.polis`)
 * не назван: чтение — ошибка. Молча пустой ответ выглядел бы так, будто потоков
 * и студентов у школы нет.
 */
export class UnsetSchoolPolis
  implements
    Pick<StreamPolisReader, 'polises' | 'participants' | 'participations'>
{
  async polises(): Promise<never> {
    return UnsetSchoolPolis.fail('потоки');
  }

  async participants(): Promise<never> {
    return UnsetSchoolPolis.fail('участие студентов');
  }

  async participations(): Promise<never> {
    return this.participants();
  }

  private static fail(what: string): never {
    throw new Error(
      `POLIS_URL задан, а полис школы (School.polis) — нет: ${what} читать неоткуда`,
    );
  }
}
