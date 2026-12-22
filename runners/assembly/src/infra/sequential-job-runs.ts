import { type JobRunApi, Lock } from 'dmg-core/app';

/**
 * Прогоны заданий по одному, в порядке запуска. Планировщик пакета запускает
 * каждое задание своим таймером, и на догоне после простоя просроченные идут
 * разом: сверка и «день старта» открывали одно дело дважды, а сводка
 * срывалась на `VERSION_CONFLICT` с делом, которое закрывала сверка. Следующий
 * прогон читает уже записанное прошлым. Отказ и исключение прогона очередь не
 * рвут; зависший прогон держит следующие. Действия людей и реакции на события
 * идут мимо очереди.
 *
 * @see ./sequential-job-runs.test.ts
 */
export class SequentialJobRuns implements JobRunApi {
  private readonly queue = new Lock();

  constructor(private readonly api: JobRunApi) {}

  readonly runJob: JobRunApi['runJob'] = (...run) =>
    this.queue.run(() => this.api.runJob(...run));
}
