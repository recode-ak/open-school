import { ReviewCampaignJsonRepo, ReviewJsonRepo } from '@o-scl/be-peer-review';
import type { SchoolPolis } from '@o-scl/be-stream';
import { WishJsonRepo } from '@o-scl/be-wish';
import type { AgentModel } from 'dmg-core/agent/app';
import { type Clock, InProcEventBus } from 'dmg-core/app';
import { SettlingBus } from 'dmg-core/testing';
import type { OpenPolisSource } from 'open-polis/connect';
import type { UsersSource } from 'open-users/connect';
import { ConsoleLogger } from '../console-logger';
import { DATA_FILES } from '../data-layout';
import { LogLevel } from '../logger';
import { OpenSchoolApp } from '../open-school-app';
import { polisSource } from '../polis-source';
import { TEST_SCHOOL } from '../school';
import { usersSource } from '../users-source';
import type { AwaitedBus } from './test-open-school-app.types';

/**
 * Боевая сборка над каталогом данных теста (`mode: 'test'`, группы
 * `TEST_SCHOOL`, списки школы — `school` или `TEST_SCHOOL`) и репозитории
 * желаний и peer-review — второй экземпляр над теми же файлами, без кеша: тест
 * раннера проверяет ими сохранённое, не импортируя реализаций (ARC-08, D-OS-6).
 * Шина — `SettlingBus` над боевой: мир ждёт реакции без пауз; мир бота даёт
 * свои шину и часы (`ports`). Люди — из файла каталога; `ports.users` — другой
 * источник, например молчащий сервис; `ports.openPolis` — свои полисы, без него —
 * примеры по файлам каталога; `ports.model` — модель агента, без неё он
 * отвечает отказом.
 */
export class TestOpenSchoolApp {
  readonly app: OpenSchoolApp;
  /** Шина приложения: `delivered()` — реакции на опубликованное доставлены. */
  readonly bus: AwaitedBus;
  readonly wishRepo: WishJsonRepo;
  readonly reviewCampaignRepo: ReviewCampaignJsonRepo;
  readonly reviewRepo: ReviewJsonRepo;

  /**
   * `school.mentorIds`/`organizerIds` — списки школы мира: мир задаёт своих,
   * не задевая `TEST_SCHOOL`; не задан список — тестовая школа.
   * `school.polis` — полис школы; не задан — постоянный пример.
   */
  constructor(
    dbDir: string,
    school: {
      readonly mentorIds?: readonly string[];
      readonly organizerIds?: readonly string[];
      readonly polis?: SchoolPolis;
    } = {},
    ports: {
      readonly eventBus?: AwaitedBus;
      readonly clock?: Clock;
      readonly users?: UsersSource;
      readonly openPolis?: OpenPolisSource;
      readonly model?: AgentModel;
    } = {},
  ) {
    const logger = new ConsoleLogger();
    // Каждый вызов молчащего сервиса — `warn` со стеком: сотня таких строк
    // вытеснила бы из хвоста гейта имя красного теста.
    if (ports.users || ports.openPolis) logger.setLogLevel(LogLevel.ERROR);
    this.bus = ports.eventBus ?? new SettlingBus(new InProcEventBus(logger));
    this.app = new OpenSchoolApp(
      {
        mode: 'test',
        dbDir,
        users: ports.users ?? usersSource(dbDir, undefined),
        openPolis: ports.openPolis ?? polisSource(undefined),
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
      },
      {
        logger,
        eventBus: this.bus,
        ...(ports.clock ? { clock: ports.clock } : {}),
        ...(ports.model ? { model: ports.model } : {}),
        school: {
          mentors: school.mentorIds ?? TEST_SCHOOL.mentors,
          organizers: school.organizerIds ?? TEST_SCHOOL.organizers,
          ...(school.polis ? { polis: school.polis } : {}),
        },
      },
    );
    this.wishRepo = new WishJsonRepo(`${dbDir}/${DATA_FILES.wish}`);
    this.reviewCampaignRepo = new ReviewCampaignJsonRepo(
      `${dbDir}/${DATA_FILES['review-campaign']}`,
    );
    this.reviewRepo = new ReviewJsonRepo(`${dbDir}/${DATA_FILES.review}`);
  }
}
