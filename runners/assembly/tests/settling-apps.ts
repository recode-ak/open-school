import { InProcEventBus } from 'dmg-core/app';
import { SettlingBus } from 'dmg-core/testing';
import { ConsoleLogger } from '../src/console-logger';
import { OpenSchoolApp } from '../src/open-school-app';
import type {
  OpenSchoolAppEnv,
  OpenSchoolAppPorts,
} from '../src/open-school-app.types';

/**
 * Сборки `OpenSchoolApp` тестов корня сборки — каждая на своей
 * `SettlingBus` над боевой шиной: `delivered()` дожидается реакций всех
 * сборок, и уборка каталога после неё не обгоняет их запись (лог операций,
 * данные). Шина сборки — только своя: порт `eventBus` здесь не задаётся.
 */
export class SettlingApps {
  private readonly buses: SettlingBus[] = [];

  build(
    env: OpenSchoolAppEnv,
    ports: Omit<OpenSchoolAppPorts, 'eventBus'> = {},
  ): OpenSchoolApp {
    const logger = ports.logger ?? new ConsoleLogger();
    const bus = new SettlingBus(new InProcEventBus(logger));
    this.buses.push(bus);
    return new OpenSchoolApp(env, { ...ports, logger, eventBus: bus });
  }

  /** Реакции на опубликованное всеми сборками доставлены. */
  async delivered(): Promise<void> {
    for (const bus of this.buses) await bus.delivered();
  }
}
