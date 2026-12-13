import { describe, expect, test } from 'bun:test';
import { PlainText } from 'dmg-ui/chat-ui';
import { StreamCardView } from './stream-card.view';

// Ветки карточки потока, которых снимки примеров беседы не показывают: места
// нет, право только на набор, признак слова для не вправе править. Остальное —
// старт по зоне, кодовое слово, «Войти в группу», «Заявки (N)» — снимки примеров
// `streamCard` (viewer, enrolled, mentor, organizer, started, mentorRequests).

const base = {
  title: 'Поток',
  description: 'Описание',
  /** 14:00 UTC — 19:00 в зоне школы (Asia/Oral, UTC+5). */
  startDate: Date.UTC(2026, 8, 1, 14),
  studentsCount: 0,
  statusLabel: '🟡 Набор открыт',
  moduleTitle: 'Модуль',
  canEditDescription: false,
  canEditEnrollment: false,
  requiresEnrollmentKey: false,
};

/** Текст карточки по данным: набор показа — подставной, возможности канала не нужны. */
const textOf = (data: Record<string, unknown>): string => {
  const output = StreamCardView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never);
};

describe('карточка потока — ветки без примера', () => {
  test('места нет — строки «📍 Место» нет', () => {
    expect(textOf(base)).not.toContain('📍');
  });

  test('вправе править только набор, слово задано: «🔑 Кодовое слово: «…»» строкой после модуля', () => {
    const text = textOf({
      ...base,
      canEditEnrollment: true,
      requiresEnrollmentKey: true,
      enrollmentKey: 'зимний-набор',
    });

    expect(text).toContain(
      '📚 Модуль: «Модуль»\n🔑 Кодовое слово: «зимний-набор»',
    );
  });

  test('не вправе править, слово у потока есть: только «🔑 Запись по кодовому слову», слова нет', () => {
    const key = 'зимний-набор';
    const text = textOf({
      ...base,
      requiresEnrollmentKey: true,
      enrollmentKey: key,
    });
    const withRight = textOf({
      ...base,
      canEditEnrollment: true,
      requiresEnrollmentKey: true,
      enrollmentKey: key,
    });

    expect(text.split('\n').some((line) => line.startsWith('🔑'))).toBe(true);
    expect(text).not.toContain(key);
    expect(withRight).toContain(key);
  });
});
