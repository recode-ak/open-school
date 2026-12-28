import type { StreamPolisReader } from '@o-scl/be-stream';

/**
 * Участие там, где сервис polis есть, а полис школы (`School.polis`) не назван:
 * чтение студентов — ошибка. Молча пустое участие выглядело бы так, будто
 * студентов у школы нет.
 */
export class UnsetSchoolPolis
  implements Pick<StreamPolisReader, 'participants'>
{
  async participants(): Promise<never> {
    throw new Error(
      'POLIS_URL задан, а полис школы (School.polis) — нет: участие студентов читать неоткуда',
    );
  }
}
