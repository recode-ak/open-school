import { CoreErrors, type DomainError } from 'dmg-core';

/**
 * Отказ чтения, за которым молчит сервис: есть ли данные — неизвестно, и
 * показать «ничего нет» нельзя.
 *
 * @see ./silence.test.ts
 */
export class Silence {
  private constructor() {}

  static is(error: DomainError): boolean {
    return error.code === CoreErrors.SERVICE_UNAVAILABLE.code;
  }
}
