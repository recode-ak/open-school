import { describe, expect, test } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import type { ReviewAnswerCard } from '@o-scl/ui';
import {
  type FormattedText,
  TextBuilder,
  type ViewMessage,
  type ViewOption,
} from 'dmg-ui/chat-ui';
import { MemoryMessenger } from 'dmg-ui/chat-ui/testing';
import { ReviewCardMessage } from './review-card-message';

// Кнопки под карточкой отзыва: ход к прежнему тексту — по делу и своими словами.

const CARD: ReviewAnswerCard = {
  occasion: { label: 'Учёба закончена' },
  ...{ author: { role: 'student' }, recipient: { role: 'mentor' } },
  ...{ writtenAt: 1, text: 'Объясняет понятно.', asked: 1, answered: 1 },
  ...{ hasPast: false, isAboutMe: true, isMine: false },
  address: { roundId: 'r', askedId: 'a', personId: 'p' },
};
const OWN = { text: 'Спасибо', at: 2, isRevised: false };
const LONG = { ...OWN, text: 'слово '.repeat(1000) };
const HISTORY = '🕓 Прежний текст';
const OWN_WORD = '✍️ Дописать своё';
const option = (name: string, label: string): ViewOption => ({
  ...{ kind: 'action', name, label },
});

/** Набор показа: оба хода доступны, пределы — у подставного мессенджера. */
const KIT = {
  capabilities: MemoryMessenger.editing().capabilities,
  options: [option('history', HISTORY), option('ownWord', OWN_WORD)],
  message: (
    text: string | FormattedText,
    options: readonly ViewOption[] = [],
  ): ViewMessage => ({
    kind: 'text',
    text: typeof text === 'string' ? TextBuilder.of(text) : text,
    options,
  }),
};

const labelsOf = (card: ReviewAnswerCard) =>
  new ReviewCardMessage(KIT, LocalZone.of('Asia/Oral'))
    .under(new TextBuilder().text('Экран'), card)
    .options.map(({ label }) => label);

describe('карточка отзыва — кнопки', () => {
  test('прежнего нет, всё влезло — хода к нему нет', () => {
    expect(labelsOf(CARD)).toEqual([OWN_WORD]);
    expect(labelsOf({ ...CARD, ownWord: OWN })).toEqual(['✍️ Исправить своё']);
  });

  test('прежнее есть — ход к нему', () => {
    expect(labelsOf({ ...CARD, hasPast: true })).toEqual([HISTORY, OWN_WORD]);
  });

  test('своё слово обрезано — ход к целому назван прямо', () => {
    const [cut] = labelsOf({ ...CARD, ownWord: LONG });
    const [both] = labelsOf({ ...CARD, ownWord: LONG, hasPast: true });

    expect(cut).toBe('🕓 Целиком');
    expect(both).toBe('🕓 Целиком и прежний текст');
  });

  test('своё слово сняли — снова «Дописать»', () => {
    const ownWord = { at: 2, isRevised: true };

    expect(labelsOf({ ...CARD, ownWord, hasPast: true })).toEqual([
      ...[HISTORY, OWN_WORD],
    ]);
  });
});
