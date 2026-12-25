import { rename } from 'node:fs/promises';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import type { Logger } from '../logger';
import { AGENT_LOG } from './agent-log';
import { AgentUsageState } from './agent-usage.types';

/**
 * Файл счёта агента: читается один раз, лениво, — один экземпляр на файл в
 * процессе. Шаг `change` синхронный, поэтому одновременные вопросы видят счёт
 * друг друга; записи идут по очереди. Ошибок не бросает: сбой диска — `error`
 * в лог, а счёт продолжается в памяти.
 */
export class AgentUsageFile {
  private readonly file: JsonFile;
  private opened: Promise<AgentUsageState> | undefined;
  private writing: Promise<void> = Promise.resolve();
  /** В памяти есть то, чего нет на диске. */
  private dirty = false;
  /** Прошлая запись сорвалась: о полосе сбоев пишем один раз. */
  private failing = false;
  /** Файл не прочитан и не отложен: запись затёрла бы его. */
  private untouchable = false;

  constructor(
    path: string,
    private readonly logger: Logger,
  ) {
    this.file = new JsonFile(path);
  }

  async read<T>(look: (state: Readonly<AgentUsageState>) => T): Promise<T> {
    return look(await this.open());
  }

  /** Меняет счёт; к концу вызова изменение на диске, если диск исправен. */
  async change<T>(step: (state: AgentUsageState) => T): Promise<T> {
    const result = step(await this.open());
    this.dirty = true;
    await this.save();
    return result;
  }

  /** Дописывает начатое и то, что раньше не записалось. */
  async settled(): Promise<void> {
    if (this.opened === undefined) return;
    await this.opened;
    await this.save();
  }

  private save(): Promise<void> {
    this.writing = this.writing.then(() => this.write());
    return this.writing;
  }

  private async write(): Promise<void> {
    // Очередная запись уже унесла и это изменение.
    if (!this.dirty || this.untouchable) return;
    this.dirty = false;
    try {
      await this.file.write(await this.opened);
      this.failing = false;
    } catch (error) {
      this.dirty = true;
      if (!this.failing) this.report('Счёт не записан, идёт в памяти', error);
      this.failing = true;
    }
  }

  private open(): Promise<AgentUsageState> {
    this.opened ??= this.load();
    return this.opened;
  }

  private async load(): Promise<AgentUsageState> {
    const fresh: AgentUsageState = {
      version: 1,
      days: {},
      balance: 'enough',
      reported: false,
    };
    let found: unknown;
    try {
      found = await this.file.read();
    } catch (error) {
      if (error instanceof SyntaxError) await this.putAside();
      else this.leave('Файл счёта не читается', error);
      return fresh;
    }
    if (found === undefined) return fresh;
    if (v.is(AgentUsageState, found)) return found;
    await this.putAside();
    return fresh;
  }

  /** Негодный файл — рядом под другим именем: по нему счёт можно восстановить. */
  private async putAside(): Promise<void> {
    const aside = `${this.file.path}.broken-${Date.now()}`;
    try {
      await rename(this.file.path, aside);
      this.logger.error(AGENT_LOG, 'Файл счёта негоден, счёт начат заново', {
        aside,
      });
    } catch (error) {
      this.leave('Негодный файл счёта не отложить', error);
    }
  }

  private leave(what: string, error: unknown): void {
    this.untouchable = true;
    this.report(`${what}: счёт — в памяти до перезапуска`, error);
  }

  private report(message: string, error: unknown): void {
    this.logger.error(AGENT_LOG, message, {
      path: this.file.path,
      error: error instanceof Error ? error.name : typeof error,
      // Ошибка диска: имя у всех «Error», причина — в коде.
      ...(error instanceof Error && 'code' in error
        ? { code: error.code }
        : {}),
    });
  }
}
