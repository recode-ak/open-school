import { describe, expect, test } from 'bun:test';
import { reviewPastLoaders } from '@o-scl/fe-peer-review';
import { reviewPastViews } from '@o-scl/fe-peer-review-chat';
import { streamsChatViews } from '@o-scl/fe-streams-chat';
import {
  OpenSchoolUiSetDef,
  REVIEW_PAST,
  ScopeReviewsScreenDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import {
  type AnyScreenDef,
  AppCodeLoaders,
  CodeLoaders,
  StoryDef,
  UiModuleDef,
  UiSetDef,
} from 'dmg-ui';
import { AppChatViews, ChatViews, ScreenPresenter } from 'dmg-ui/chat-ui';
import { ExamplePreview, ForeignCodes } from 'dmg-ui/testing';
import { TelegramSnapshotRenderer } from '../../tests/helpers/telegram-snapshot-renderer';

// Снимки «Прежнего текста», «Дописать своё» и двух сообщений, пока их нет в
// наборе бота. С подключением случаи уходят в общие снимки превью.

const storyOf = (name: string, start: AnyScreenDef) =>
  StoryDef.define({
    ...{ name, label: 'Отзывы', description: 'Экраны отзывов.' },
    callers: ['guest', 'user'],
    goal: 'чтобы проверить тексты до подключения',
    ...{ start, screens: [start], outcomes: {} },
  });

const [history, ownWord] = REVIEW_PAST.screens;
const module = UiModuleDef.define({
  name: 'peer-review',
  label: 'Отзывы',
  description: 'Правка отзыва и своё слово.',
  ...REVIEW_PAST,
  stories: [storyOf('readHistory', history), storyOf('sayOwn', ownWord)],
});
/** Отзывы потока: сюда ведут кнопки. */
const listModule = UiModuleDef.define({
  name: 'reviews-list',
  label: 'Отзывы потока',
  description: 'Куда ведут кнопки экранов и сообщений.',
  screens: [ScopeReviewsScreenDef],
  stories: [storyOf('readList', ScopeReviewsScreenDef)],
});
const set = UiSetDef.define({
  name: OpenSchoolUiSetDef.name,
  label: 'UI платформы',
  description: 'Правка отзыва и своё слово.',
  app: OpenSchoolUiSetDef.app,
  modules: [module, listModule, StreamsUiModuleDef],
});

/** Сам список здесь не рисуют. */
const ListView = ScreenPresenter.of(ScopeReviewsScreenDef, {
  render: (_, kit) => kit.message(ScopeReviewsScreenDef.label),
});

const preview = () =>
  new ExamplePreview({
    set,
    codes: AppCodeLoaders.ofSet(set, [
      CodeLoaders.of(module, reviewPastLoaders()),
      ForeignCodes.of(listModule),
      ForeignCodes.of(StreamsUiModuleDef),
    ]),
    renderer: new TelegramSnapshotRenderer(
      AppChatViews.ofSet(set, [
        ChatViews.of(module, reviewPastViews),
        ChatViews.of(listModule, [ListView]),
        streamsChatViews,
      ]),
      { back: true },
    ),
    context: {
      ...{ locale: 'ru-RU', timeZone: 'Asia/Oral' },
      ...{ delegate: false, readOnly: false },
    },
  });

type WithExamples = {
  readonly label: string;
  readonly examples: Readonly<Record<string, { readonly label: string }>>;
};
/** Имя случая — словами: по нему снимок читает человек. */
const casesOf = <D extends WithExamples>(defs: readonly D[]) =>
  defs.flatMap((def) =>
    Object.entries(def.examples).map(
      ([name, { label }]) => [`${def.label}: ${label}`, def, name] as const,
    ),
  );

describe('правка отзыва и своё слово:', () => {
  test.each(casesOf(REVIEW_PAST.screens))(
    'экран. %s',
    async (_, def, example) => {
      expect(await preview().screen(def, example)).toMatchSnapshot();
    },
  );

  test.each(casesOf(REVIEW_PAST.notifications))(
    'сообщение. %s',
    async (_, def, example) => {
      expect(await preview().notification(def, example)).toMatchSnapshot();
    },
  );
});
