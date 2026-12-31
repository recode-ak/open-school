import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { WriteRoundReviewsStoryDef } from '../../peer-review/write-round-reviews/write-round-reviews.story';
import { NewStreamStoryDef } from '../../streams/new-stream/new-stream.story';
import { ViewStreamStoryDef } from '../../streams/view-stream/view-stream.story';
import { MentorStreamsScreenDef } from './mentor-streams.screen';
// gen:imports

/**
 * Список потоков ментора: один экран. Строка ведёт в карточку потока
 * (`viewStream`), «➕ Создать поток» — в мастер нового потока (`newStream`):
 * «✍️ Написать отзывы» — в отзывы (`writeReviews`): все связи — `leads`.
 * Входы — «Мои потоки» карточки потока и двух экранов мастера,
 * главное меню ментора.
 */
export const MyStreamsStoryDef = StoryDef.define({
  name: 'myStreams',
  label: 'Мои потоки',
  description:
    'Ментор видит потоки, которые ведёт: набор и идущие по умолчанию, завершённые, архив или все; открывает поток или начинает новый.',
  hint: 'Потоки, которые ты ведёшь',
  callers: ['user'],
  goal: 'чтобы быстро найти свой поток или открыть новый',
  start: MentorStreamsScreenDef,
  screens: [
    MentorStreamsScreenDef,
    // gen:screens
  ],
  outcomes: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Ментор открывает главное меню из списка своих потоков.',
      exits: [MentorStreamsScreenDef.exits.mainMenu],
      after: 'home',
    },
  },
  leads: (): readonly AnyStoryDef[] => [
    ViewStreamStoryDef,
    NewStreamStoryDef,
    WriteRoundReviewsStoryDef,
  ],
});
