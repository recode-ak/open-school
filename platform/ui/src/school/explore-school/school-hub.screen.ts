import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCatalogScreenDef } from '../../streams/browse-streams/stream-catalog.screen';
import { HowAgentWorksStoryDef } from '../how-agent-works/how-agent-works.story';
import { SchoolCommunityScreenDef } from './school-community.screen';
import { SchoolInfoScreenDef } from './school-info.screen';
import { SchoolReviewsScreenDef } from './school-reviews.screen';

// Взаимные thunk `to` хаба, сведений и отзывов аннотированы: без типа
// возврата TS выводит `any` (TS7022, цикл вывода, D-UI-8).

/** Пример хаба: школа с описанием. */
const HUB_EXAMPLE = {
  name: 'U7 School',
  description:
    'Мы учим не программированию. Мы учим быть программистом и работать в команде.',
};

/**
 * Хаб школы: визитная карточка, имена менторов; переходы на каталог потоков,
 * сведения, отзывы, сообщество и рассказ об агенте, выход в главное меню.
 */
export const SchoolHubScreenDef = ScreenDef.define({
  name: 'schoolHub',
  label: 'Школа',
  description: 'Визитная карточка школы: описание, менторы; вход в сообщество.',
  params: v.strictObject({}),
  reads: [GetUsersByIdsUcDef],
  data: v.object({
    name: v.pipe(v.string(), v.description('Название школы')),
    description: v.pipe(v.string(), v.description('Описание школы')),
    mentors: v.pipe(
      v.array(v.string()),
      v.description('Имена менторов школы; пусто — строки менторов нет'),
    ),
  }),
  actions: {
    streams: {
      label: '📚 Потоки',
      description: 'Каталог потоков школы.',
      hint: 'Какие потоки идут в школе и на какой можно записаться',
      to: (): readonly AnyScreenDef[] => [StreamCatalogScreenDef],
    },
    reviews: {
      label: '💬 Отзывы',
      description: 'Отзывы студентов о менторах школы.',
      hint: 'Что студенты думают о менторах и учёбе',
      to: (): readonly AnyScreenDef[] => [SchoolReviewsScreenDef],
    },
    community: {
      label: '👥 Сообщество',
      description: 'Что даёт сообщество школы и ссылка на группу.',
      hint: 'Что даёт сообщество и как вступить в группу',
      to: (): readonly AnyScreenDef[] => [SchoolCommunityScreenDef],
    },
    info: {
      label: 'ℹ️ Инфо',
      description: 'Адрес и контакты школы.',
      hint: 'Как нас найти и куда написать',
      to: (): readonly AnyScreenDef[] => [SchoolInfoScreenDef],
    },
    agent: {
      label: '🤖 Как работает агент',
      description: 'Кто отвечает на вопросы и куда они уходят.',
      hint: 'Кто отвечает на вопросы и куда они уходят',
      to: (): readonly AnyScreenDef[] => [HowAgentWorksStoryDef.start],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    full: {
      label: 'Школа с менторами',
      description: 'Профили двух менторов найдены — есть строка менторов.',
      params: {},
      data: { ...HUB_EXAMPLE, mentors: ['Алиса', 'Боб'] },
    },
    noMentors: {
      label: 'Школа без менторов',
      description: 'Имён менторов нет — строки менторов нет.',
      params: {},
      data: { ...HUB_EXAMPLE, mentors: [] },
    },
  },
});
