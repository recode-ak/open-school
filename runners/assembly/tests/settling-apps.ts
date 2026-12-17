import { InProcEventBus } from 'dmg-core/app';
import { ConsoleLogger } from '../src/console-logger';
import { OpenSchoolApp } from '../src/open-school-app';
import type {
  OpenSchoolAppEnv,
  OpenSchoolAppPorts,
} from '../src/open-school-app.types';
import { SettlingEventBus } from '../src/testing/settling-event-bus';

/**
 * Сборки `OpenSchoolApp` тестов корня сборки — каждая на своей
 * `SettlingEventBus` над боевой шиной: `delivered()` дожидается реакций всех
 * сборок, и уборка каталога после неё не обгоняет их запись (лог операций,
 * данные). Шина сборки — только своя: порт `eventBus` здесь не задаётся.
 */
export class SettlingApps {
  private readonly buses: SettlingEventBus[] = [];

  build(
    env: OpenSchoolAppEnv,
    ports: Omit<OpenSchoolAppPorts, 'eventBus'> = {},
  ): OpenSchoolApp {
    const logger = ports.logger ?? new ConsoleLogger();
    const bus = new SettlingEventBus(new InProcEventBus(logger));
    this.buses.push(bus);
    return new OpenSchoolApp(env, { ...ports, logger, eventBus: bus });
  }

  /** Реакции на опубликованное всеми сборками доставлены. */
  async delivered(): Promise<void> {
    for (const bus of this.buses) await bus.delivered();
  }
}
