import { expect, test } from 'bun:test';
import { AlumniGroupExcludedView } from './alumni-group-excluded.view';

// Ветка сообщения о выводе после «Убрать», которой снимки примеров не
// показывают: названия потока нет — предложения о выпуске и благодарности
// нет, остальное на месте. С днём и без дня — снимки `withLink`, `noDate`.

const paragraphsOf = (data: {
  readonly streamTitle?: string;
  readonly graduatedDay?: string;
}) => AlumniGroupExcludedView.text(data).split('\n\n');

test('названия потока нет — без предложения о выпуске: три абзаца, «окончил» нет', () => {
  const paragraphs = paragraphsOf({ graduatedDay: '2026-06-02' });

  expect(paragraphs).toHaveLength(3);
  expect(paragraphs[1]).not.toContain('окончил');
});
