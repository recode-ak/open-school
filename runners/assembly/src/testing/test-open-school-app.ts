import { ReviewCampaignJsonRepo, ReviewJsonRepo } from '@o-scl/be-peer-review';
import { WishJsonRepo } from '@o-scl/be-wish';
import { InProcEventBus } from 'dmg-core/app';
import { ConsoleLogger } from '../console-logger';
import { DATA_FILES } from '../data-layout';
import { OpenSchoolApp } from '../open-school-app';
import { TEST_SCHOOL } from '../school';
import { SettlingEventBus } from './settling-event-bus';

/**
 * Боевая сборка над каталогом данных теста (`mode: 'test'`, группы
 * `TEST_SCHOOL`, списки школы — `school` или `TEST_SCHOOL`) и репозитории
 * желаний и peer-review — второй экземпляр над теми же файлами, без кеша: тест
 * раннера проверяет ими сохранённое, не импортируя реализаций (ARC-08, D-OS-6).
 * Шина — `SettlingEventBus` над боевой: мир ждёт реакции без пауз.
 */
export class TestOpenSchoolApp {
  readonly app: OpenSchoolApp;
  /** Шина приложения: `delivered()` — реакции на опубликованное доставлены. */
  readonly bus: SettlingEventBus;
  readonly wishRepo: WishJsonRepo;
  readonly reviewCampaignRepo: ReviewCampaignJsonRepo;
  readonly reviewRepo: ReviewJsonRepo;

  /**
   * `school.mentorIds`/`organizerIds` — списки школы мира: мир задаёт своих,
   * не задевая `TEST_SCHOOL`; не задан список — тестовая школа.
   */
  constructor(
    dbDir: string,
    school: {
      readonly mentorIds?: readonly string[];
      readonly organizerIds?: readonly string[];
    } = {},
  ) {
    const logger = new ConsoleLogger();
    this.bus = new SettlingEventBus(new InProcEventBus(logger));
    this.app = new OpenSchoolApp(
      {
        mode: 'test',
        dbDir,
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
      },
      {
        logger,
        eventBus: this.bus,
        school: {
          mentors: school.mentorIds ?? TEST_SCHOOL.mentors,
          organizers: school.organizerIds ?? TEST_SCHOOL.organizers,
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
