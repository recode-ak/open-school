import { describe, expect, test } from 'bun:test';
import { StudyProgressScreenDef } from '@o-scl/ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StudyProgressView } from './study-progress.view';

// Текст общего экрана прогресса в беседе: раскладку (заголовок по аудитории,
// прогресс по модулю и проекту, темп и усидчивость, категории, строки статуса)
// и её порядок закрепляют снимки примеров беседы
// (`open-school-bot.preview.test.ts`, `studyProgress`). Здесь — ветки, которых
// в примерах нет: проект без урока, нет даты записи, доля 0%, нет имени
// студента, и зона места для даты записи. Что и кому показывать, решает код
// экрана (`study-progress.scode.test.ts`), вид печатает присланные поля.

type Data = Record<string, unknown>;

/** Данные примера экрана по имени. */
const exampleData = (name: string): Data => {
  const examples: Record<string, { data?: unknown } | undefined> =
    StudyProgressScreenDef.examples;
  const example = examples[name];
  if (example === undefined) throw new Error(`нет примера ${name}`);
  return example.data as Data;
};

/** Прогресс примера `full`: основа для вариантов. */
const fullProgress = (): Record<string, unknown> =>
  (exampleData('full') as { progress: Record<string, unknown> }).progress;

/** Все непустые строки текста по данным экрана: набор показа подставной, возможности канала не нужны. */
const linesOf = (data: Data): string[] => {
  const output = StudyProgressView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

/** Данные экрана: студент, учится, в темпе; прогресс — по умолчанию примера `full`. */
const dataFor = (
  progress: Record<string, unknown> = fullProgress(),
  audience: 'student' | 'mentor' = 'student',
): Data => ({
  audience,
  streamId: '00000000-0000-4000-8000-0000000b0001',
  student: { state: 'studying', signs: [] },
  status: { kind: 'onTrack' },
  lastActivity: { hours: 72 },
  progress,
});

/** Дата записи примера `full` в зоне места. */
const ENROLLED = '26.08.2026';

describe('мой прогресс — ветки, которых нет в примерах', () => {
  test('урока нет, проект есть: строка «📝 Урок» не печатается', () => {
    const { currentLesson: _lesson, ...rest } = fullProgress();

    const lines = linesOf(dataFor(rest));

    const title = (fullProgress().currentProject as { title: string }).title;
    expect(
      lines.some((line) => line.startsWith('📁') && line.includes(title)),
    ).toBe(true);
    expect(lines.some((line) => line.startsWith('📝 Урок:'))).toBe(false);
  });

  test('даты записи нет (дни есть) — строки «В обучении» нет', () => {
    const { enrolledAt: _enrolledAt, ...rest } = fullProgress();

    const lines = linesOf(dataFor(rest));

    expect(linesOf(dataFor()).some((line) => line.includes(ENROLLED))).toBe(
      true,
    );
    expect(lines.some((line) => line.includes(ENROLLED))).toBe(false);
  });

  test('дата записи есть, дней нет — строка без скобок', () => {
    const { days: _days, ...rest } = fullProgress();

    const lines = linesOf(dataFor(rest));

    const full = linesOf(dataFor()).find((line) => line.includes(ENROLLED));
    const line = lines.find((item) => item.includes(ENROLLED));
    expect(line).toBeDefined();
    expect(full?.startsWith(line as string)).toBe(true);
    expect(line).not.toContain('(');
  });

  test('дата записи — по зоне места: 22:00 UTC 25 августа в Уральске уже 26-е', () => {
    const lines = linesOf(
      dataFor({ ...fullProgress(), enrolledAt: Date.UTC(2026, 7, 25, 22) }),
    );

    expect(lines.some((line) => line.includes(ENROLLED))).toBe(true);
  });

  test('доля 0% при закрытых занятиях — «Закрыто таймером: 0% занятий»', () => {
    const lines = linesOf(
      dataFor({
        ...fullProgress(),
        sessions: { count: 7, unclosedPercent: 0 },
      }),
    );

    expect(lines).toContain('🗓 Занятий: 7');
    expect(lines).toContain('⏱ Закрыто таймером: 0% занятий');
  });

  test('ментор, имени студента нет (профиль не найден): заголовок «Прогресс студента» с потоком', () => {
    const [first] = linesOf(dataFor(fullProgress(), 'mentor'));

    expect(first).toBe('📊 Прогресс студента (Fullstack JavaScript — осень)');
  });
});
