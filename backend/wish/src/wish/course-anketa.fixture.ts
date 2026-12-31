import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import {
  type GetMyAnswerUcDef,
  type GetRoundUcDef,
  type ListRoundProgressUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
import type { WishState } from '@o-scl/domain/wish';
import {
  CoreErrors,
  type Identified,
  type OutputOf,
  UserCaller,
} from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { StubFacade, testAppContext, testUuid } from 'dmg-core/testing';
import { wishDeps } from '../wish.fixture';
import type { WishDeps } from '../wish.module';
import { WishRepoFake } from './wish.repo.fake';

/** Анкета курса в polis и ждущее её желание — для тестов операций `wish`. */

export const ROUND = testUuid('round');
export const ASKED = testUuid('asked');
export const PERSON = testUuid('person');
export const COURSE = testUuid('course');
export const DAY = 24 * 60 * 60 * 1000;
/** Полдень по школе: напоминать можно. */
export const NOW = Date.UTC(2026, 11, 10, 7);
export const OPENED = NOW - 2 * 60 * 60 * 1000;

export const asPerson = new UserCaller<Identified>({ uuid: PERSON });

type Mine = OutputOf<typeof GetMyAnswerUcDef>;
type Round = OutputOf<typeof GetRoundUcDef>;
type InProgress = OutputOf<typeof ListRoundProgressUcDef>['items'][number];

const ABOUT = {
  ...{ roundId: ROUND, app: 'open-school', polisId: testUuid('polis') },
  occasion: { kind: 'course-wish', key: COURSE, label: 'Анкета курса' },
  ...{ refs: {}, openedAt: OPENED },
  personal: true as const,
};
/** Повод отзывов: тоже круг школы, но не анкета курса. */
export const REVIEW = {
  ...{ kind: 'study-ended', key: testUuid('student'), label: 'Учёба' },
};

/** Ответ `getMyAnswer`: круг открыт, пока не сказано, чем кончился. */
export const mine = (over: Partial<Mine['round']> = {}): Mine => ({
  askedId: ASKED,
  round: { ...ABOUT, ...over },
  sheet: { code: 'course', parts: [] },
  answer: { state: 'new', picked: {}, steps: [], left: 2 },
});

/** Ответ `getRound`: кого спросили, видно только у закрытого. */
export const round = (closed?: Round['closed']): Round => ({
  ...ABOUT,
  ...{ sheets: [], asked: 1, answered: 1 },
  ...(closed && {
    closed,
    answers: [
      {
        ...{ askedId: ASKED, personId: PERSON, sheet: 'course' },
        ...{ answered: true, said: [] },
      },
    ],
  }),
});

/** Строка `listRoundProgress`. */
export const progress = (
  over: Partial<InProgress> = {},
  asked: Partial<InProgress['asked'][number]> = {},
): InProgress => ({
  ...ABOUT,
  asked: [
    {
      ...{ askedId: ASKED, personId: PERSON, state: 'started', left: 2 },
      ...asked,
    },
  ],
  ...over,
});

export const wish = (
  status: WishState['status'],
  over: Partial<WishState> = {},
): WishState => ({
  ...{ uuid: testUuid(`wish:${status}`), userId: PERSON, status },
  target: { kind: 'course', courseId: COURSE },
  ...{ createdAt: OPENED, updatedAt: OPENED, version: 0 },
  ...over,
});

export const SILENT = () =>
  CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });

/** Зависимости модуля в памяти; polis отвечает, чем скажет тест. */
export class CourseAnketaWorld {
  readonly wishes = new WishRepoFake();
  readonly polis = new StubFacade(QuestionnairesModuleDef);
  readonly taskTurns = new TaskTurnsFake();
  readonly ctx = testAppContext({ at: NOW });

  deps(over: Partial<WishDeps> = {}): WishDeps {
    return wishDeps({
      ...{ app: this.ctx.app, wishes: this.wishes },
      ...{
        facades: new ModuleFacades([this.polis]),
        taskTurns: this.taskTurns,
      },
      ...over,
    });
  }

  /** Операции polis, которые позвали, по порядку. */
  asked(): string[] {
    return this.polis.received.map(({ def }) => def.name);
  }

  async statuses(): Promise<string[]> {
    const stored = await this.wishes.findByUser(PERSON);
    return stored.map((it) => it.snapshot().status);
  }

  events(): unknown[] {
    return this.ctx.published.map(({ name, payload }) => ({ name, payload }));
  }
}
