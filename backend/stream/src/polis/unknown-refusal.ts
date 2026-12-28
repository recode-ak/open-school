import { CoreErrors, type DomainError } from 'dmg-core';

/**
 * Отказ polis, которого школа не знает: новый код или знакомый с другими
 * полями. Ядро отдаёт его своим `SERVICE_REFUSED` (D-181), а код polis кладёт
 * внутрь. Записалось ли действие, такой отказ не говорит: спрашивает разбор.
 */
export class UnknownRefusal {
  private constructor() {}

  static is({ code }: DomainError): boolean {
    return code === CoreErrors.SERVICE_REFUSED.code;
  }

  /** Код, которым ответил polis, — для журнала и сверки. */
  static codeOf({ code, payload }: DomainError): string {
    const { SERVICE_REFUSED } = CoreErrors;
    if (code !== SERVICE_REFUSED.code) return code;
    return SERVICE_REFUSED.restore(payload)?.payload.code ?? code;
  }
}
