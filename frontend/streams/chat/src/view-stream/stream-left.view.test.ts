import { expect, test } from 'bun:test';
import { DROP_STUDY_AFTER } from '@o-scl/ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StreamLeftView } from './stream-left.view';

// Ветка прощания, которой снимок примера `streamLeft left` не показывает:
// поток не прочитан, названия нет. Прощание с названием — снимок примера.

test('названия потока нет — «🚪 Ты покинул учёбу.» и хвост итога, как у задачи «Учёба стоит»; основание не прочитано — строки о группе нет', () => {
  const output = StreamLeftView.render(
    { data: {}, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );

  expect(
    PlainText.of(output as never)
      .split('\n')
      .filter((line) => line.trim() !== ''),
  ).toEqual([
    '🚪 Ты покинул учёбу.',
    DROP_STUDY_AFTER.kept,
    DROP_STUDY_AFTER.back,
  ]);
});
