import { expect, test } from 'bun:test';
import type { ProfileReviewsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { action, messageOf } from '../profile-view.test-kit';
import { ProfileReviewsView } from './profile-reviews.view';

// Экран «Отзывы» в беседе: тексты — снимки примеров оболочки
// (`open-school-bot.preview.test.ts`); здесь то, чего снимок не различает:
// ряд листания.
// Откуда отзыв и какие чтения — код экрана (`profile-reviews.scode.test.ts`).

type Data = DataOf<typeof ProfileReviewsScreenDef>;

const SINGLE: Data = {
  review: {
    occasion: { label: 'Учёба закончена' },
    writtenAt: Date.UTC(2026, 8, 21, 10),
    author: { name: 'Иван Студент', role: 'student' },
    recipient: { name: 'Марина Иванова', role: 'mentor' },
    ...{ text: 'Спасибо за разборы кода', asked: 1, answered: 1 },
    ...{ hasPast: false, isAboutMe: false, isMine: false },
    address: {
      roundId: '00000000-0000-4000-8000-0000000000b1',
      askedId: '00000000-0000-4000-8000-0000000000a1',
      personId: '00000000-0000-4000-8000-0000000000c1',
    },
  },
  index: 0,
  total: 1,
};

test('«Пред.» и «След.» — одним рядом листания', () => {
  const options = [action('prev'), action('next')];

  const [prev, next] = messageOf(ProfileReviewsView, SINGLE, options).options;

  expect(prev?.row).toBeDefined();
  expect(prev?.row).toBe(next?.row);
});
