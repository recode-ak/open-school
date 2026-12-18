import { expect, test } from 'bun:test';
import { AlumniGroupExcludedView } from './alumni-group-excluded.view';

// Ветка сообщения о выводе после «Убрать», которой снимки примеров не
// показывают: названия потока или дня выпуска нет — предложения о выпуске и
// благодарности нет, остальное на месте. Текст с выпуском — снимки примеров.

const paragraphsOf = (data: {
  readonly streamTitle?: string;
  readonly graduatedDay?: string;
}) => AlumniGroupExcludedView.text(data).split('\n\n');

test.each([
  ['дня выпуска нет', { streamTitle: 'Основы' }],
  ['названия потока нет', { graduatedDay: '2026-06-02' }],
])('%s — без предложения о выпуске: три абзаца, «окончил» нет', (_, data) => {
  const paragraphs = paragraphsOf(data);

  expect(paragraphs).toHaveLength(3);
  expect(paragraphs[1]).not.toContain('окончил');
});
