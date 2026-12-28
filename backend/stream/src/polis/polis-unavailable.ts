/**
 * polis не ответил, а без него запись студента не прочитать. Исключение, а не
 * отказ: порт репозитория отказов не знает.
 */
export class PolisUnavailable extends Error {
  constructor(readonly service: string) {
    super(`Сервис «${service}» не ответил`);
    this.name = 'PolisUnavailable';
  }
}
