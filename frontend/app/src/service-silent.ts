import type { DomainError } from 'dmg-core';
import { Silence } from './silence';

/**
 * Бросок вклада, за чтением которого молчит сервис. Отказа у вклада нет — только
 * показ, «задачи нет» и бросок; по этому броску хозяин места отличает молчание
 * от дефекта и отвечает отказом `refusal`. Обход, пока вклад `dmg-ui` не вправе
 * вернуть отказ.
 *
 * @see ./service-silent.test.ts
 */
export class ServiceSilent extends Error {
  private constructor(
    readonly refusal: DomainError,
    message: string,
  ) {
    super(message);
  }

  /**
   * Что вкладу бросить на отказ чтения: сервис молчит — `ServiceSilent`, иначе
   * дефект. `where` — вклад и чтение: код отказа добавляется к тексту.
   */
  static faultOf(error: DomainError, where: string): Error {
    const message = `${where} ${error.code}`;
    return Silence.is(error)
      ? new ServiceSilent(error, message)
      : new Error(message);
  }
}
