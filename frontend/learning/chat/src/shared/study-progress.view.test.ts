import { describe, expect, test } from 'bun:test';
import { StudyProgressScreenDef } from '@o-scl/ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StudyProgressView } from './study-progress.view';

// Текст общего экрана прогресса в беседе: раскладку (заголовок по аудитории,
// прогресс по модулю и проекту, темп и усидчивость, шаги по времени, строки статуса)
// и её порядок закрепляют снимки примеров беседы
// (`open-school-bot.preview.test.ts`, `studyProgress`). Здесь — ветки, которых
// в примерах нет: проект без урока, нет даты записи, ноль закрытых таймером, нет
// имени студента, зона места для даты записи; слова диапазонов времени на шаг и
// строка «кто это видит». Что и кому показывать, решает код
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

  test('у модуля считаются шаги, у проекта — уроки', () => {
    const counted = linesOf(dataFor()).filter((line) =>
      line.startsWith('📊 Пройдено'),
    );

    expect(counted).toEqual([
      expect.stringContaining('Пройдено шагов: '),
      expect.stringContaining('Пройдено уроков: '),
    ]);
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

  test('закрытые есть, таймером ни одного — «Закрыто таймером: 0 из 7 завершённых»', () => {
    const lines = linesOf(
      dataFor({
        ...fullProgress(),
        sessions: { count: 7, closed: 7, unclosed: 0 },
      }),
    );

    expect(lines).toContain('🗓 Занятий: 7');
    expect(lines).toContain('⏱ Закрыто таймером: 0 из 7 завершённых');
  });

  test('шаги по времени — фактом: диапазон минут и число шагов по-русски, без прозвищ и значков', () => {
    const lines = linesOf(
      dataFor({
        ...fullProgress(),
        stepTimes: [
          { fromMinutes: 0, toMinutes: 1, count: 21 },
          { fromMinutes: 1, toMinutes: 5, count: 3 },
          { fromMinutes: 5, toMinutes: 15, count: 11 },
          { fromMinutes: 15, count: 5 },
        ],
      }),
    );

    const from = lines.indexOf('Шаги по времени:');
    expect(lines.slice(from + 1, from + 5)).toEqual([
      'Меньше минуты: 21 шаг',
      'От 1 до 5 минут: 3 шага',
      'От 5 до 15 минут: 11 шагов',
      '15 минут и больше: 5 шагов',
    ]);
  });

  test('диапазонов нет — нет и блока «Шаги по времени»: ни подзаголовка, ни строк', () => {
    const full = linesOf(dataFor());
    const none = linesOf(dataFor({ ...fullProgress(), stepTimes: [] }));

    expect(none).toHaveLength(full.length - 5);
  });

  test('границы диапазона — любые: формы минут по числу для «меньше», «до» и «и больше»', () => {
    const lines = linesOf(
      dataFor({
        ...fullProgress(),
        stepTimes: [
          { fromMinutes: 0, toMinutes: 3, count: 5 },
          { fromMinutes: 2, toMinutes: 21, count: 3 },
          { fromMinutes: 1, count: 11 },
          { fromMinutes: 2, count: 1 },
        ],
      }),
    );

    expect(lines).toContain('Меньше 3 минут: 5 шагов');
    expect(lines).toContain('От 2 до 21 минуты: 3 шага');
    expect(lines).toContain('1 минута и больше: 11 шагов');
    expect(lines).toContain('2 минуты и больше: 1 шаг');
  });

  test('последняя строка — кто это видит, одна и та же у студента и у ментора', () => {
    const own = linesOf(dataFor(fullProgress(), 'student')).at(-1);
    const other = linesOf(dataFor(fullProgress(), 'mentor')).at(-1);

    expect(own).toBe('Прогресс и историю шагов видят все в школе');
    expect(other).toBe(own);
  });

  test('ментор, имени студента нет (профиль не найден): заголовок «Прогресс студента» с потоком', () => {
    const [first] = linesOf(dataFor(fullProgress(), 'mentor'));

    expect(first).toBe('📊 Прогресс студента (Fullstack JavaScript — осень)');
  });
});
