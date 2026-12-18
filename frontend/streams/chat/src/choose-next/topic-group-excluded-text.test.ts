import { expect, test } from 'bun:test';
import { TopicGroupExcludedText } from './topic-group-excluded-text';

// Ветка текста о выводе после удаления темы, которой снимки примеров не
// показывают: дня завершения потока нет — тема удалена без «поток
// закончился …». Текст с днём — снимки примеров обоих поводов.

test('дня завершения нет — «Тема потока «…» удалена.» без дня', () => {
  const paragraphs = TopicGroupExcludedText.of({ streamTitle: 'Основы' }).split(
    '\n\n',
  );

  expect(paragraphs[1]?.startsWith('Тема потока «Основы» удалена. ')).toBe(
    true,
  );
});
