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

// Кнопки под карточкой отзыва: ход к целому тексту — только когда он нужен.

const CARD: ReviewAnswerCard = {
  occasion: { label: 'Учёба закончена' },
  ...{ author: { role: 'student' }, recipient: { role: 'mentor' } },
  ...{ writtenAt: 1, text: 'Объясняет понятно.', asked: 1, answered: 1 },
  ...{ isAboutMe: true, isMine: false },
  address: { roundId: 'r', askedId: 'a', personId: 'p' },
};
const OWN = { text: 'Спасибо', at: 2 };
const WHOLE = '🕓 Целиком';
const OWN_WORD = '💬 Ответить';
const OWN_EDIT = '✏️ Редактировать ответ';
const option = (name: string, label: string): ViewOption => ({
  ...{ kind: 'action', name, label },
});

/** Набор показа: оба хода доступны, пределы — у подставного мессенджера. */
const KIT = {
  capabilities: MemoryMessenger.editing().capabilities,
  options: [option('whole', WHOLE), option('ownWord', OWN_WORD)],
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
  test('всё влезло — «Целиком» нет; ответа нет — «Ответить»', () => {
    expect(labelsOf(CARD)).toEqual([OWN_WORD]);
  });

  test('ответ стоит — его редактируют', () => {
    expect(labelsOf({ ...CARD, ownWord: OWN })).toEqual([OWN_EDIT]);
  });

  test('ответ обрезан — ход к целому', () => {
    const ownWord = { ...OWN, text: 'слово '.repeat(1000) };

    expect(labelsOf({ ...CARD, ownWord })).toEqual([WHOLE, OWN_EDIT]);
  });
});
