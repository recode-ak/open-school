import {
  ListPersonAnswersUcDef,
  ListRoundsUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { OpenSchoolUiSetDef, StreamsUiModuleDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  AppCodeLoaders,
  CodeLoader,
  CodeLoaders,
  type ScreenCode,
  type ScreenDef,
  StoryDef,
  UiModuleDef,
  UiSetDef,
} from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import type { ReviewWorldPolis } from './review-card-world.test-kit';
import { userOf, usersFound } from './users-found.test-kit';

/**
 * Хозяин экрана отзывов, который ещё не подключён к своему модулю: экран стоит
 * один в наборе школы, рядом — потоки без кода (туда ведут переходы). Чтения polis
 * отвечает `ReviewWorldPolis`, имена — `names`. Уйдёт, когда экраны займут
 * места прежних: их тесты перейдут на наборы своих модулей.
 */
export class ReviewScreenHost {
  private constructor() {}

  static kit<D extends ScreenDef, S>(
    screen: D,
    code: () => ScreenCode<D, S>,
    polis: ReviewWorldPolis,
    names: Readonly<Record<string, string>>,
  ): RuntimeKit {
    const story = StoryDef.define({
      name: 'readReviews',
      label: 'Отзывы',
      description: 'Экран отзывов в тесте.',
      callers: ['guest', 'user'],
      goal: 'чтобы проверить код экрана до подключения',
      start: screen,
      screens: [screen],
      outcomes: {},
    });
    const module = UiModuleDef.define({
      name: 'reviews-host',
      label: 'Отзывы',
      description: 'Модуль с одним экраном отзывов для теста его кода.',
      screens: [screen],
      stories: [story],
    });
    const set = UiSetDef.define({
      name: OpenSchoolUiSetDef.name,
      label: 'UI платформы',
      description: 'Набор отзывов и потоков для теста кода экрана.',
      app: OpenSchoolUiSetDef.app,
      modules: [module, StreamsUiModuleDef],
    });
    const kit = new RuntimeKit(
      AppCodeLoaders.ofSet(set, [
        CodeLoaders.of(module, [CodeLoader.screen(screen, async () => code())]),
        ForeignCodes.of(StreamsUiModuleDef),
      ]),
    );
    kit.ucs
      .answer(ListPersonAnswersUcDef, ({ input }) =>
        ok(
          polis.listPersonAnswers(
            input as Parameters<ReviewWorldPolis['listPersonAnswers']>[0],
          ),
        ),
      )
      .answer(ListRoundsUcDef, ({ input }) =>
        ok(
          polis.listRounds(
            input as Parameters<ReviewWorldPolis['listRounds']>[0],
          ),
        ),
      )
      .answer(GetUsersByIdsUcDef, ({ input }) =>
        usersFound(
          ...(input as { userIds: string[] }).userIds.flatMap((uuid) => {
            const name = names[uuid];
            return name === undefined ? [] : [userOf({ uuid, name })];
          }),
        ),
      );
    return kit;
  }
}
