import { describe, expect, test } from 'bun:test';
import { StudentOutcomeScreenDef } from '@o-scl/ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StudentOutcomeView } from './student-outcome.view';

// Текст экрана «Итог» в беседе: строка «Сейчас:» теми же словами, что кнопки.
// Остальные тексты — снимки превью; что доступно — код экрана
// (`student-outcome.scode.test.ts`).

const base = {
  streamTitle: 'Fullstack JavaScript — осень',
  studentName: 'Алия Сеитова',
  canManage: true,
};

/** Непустые строки текста по данным: набор показа подставной, возможности канала не нужны. */
const linesOf = (data: Record<string, unknown>): string[] =>
  PlainText.of(
    StudentOutcomeView.render(
      {
        data: { ...base, ...data },
        context: { timeZone: 'Asia/Oral' },
      } as never,
      { message: (text: unknown) => text, options: [] } as never,
    ) as never,
  )
    .split('\n')
    .filter((line) => line.trim() !== '');

describe('итог — слова о положении записи', () => {
  test.each([
    {
      when: 'зачислен, не начал',
      data: { state: 'enrolled' },
      note: 'Студент ещё не начал учиться: итог ставится, когда пройдена программа.',
    },
    {
      when: 'покинул учёбу сам',
      data: { state: 'left', left: 'self' },
      note: 'Студент покинул учёбу: итог не нужен.',
    },
    {
      when: 'перестал учиться',
      data: { state: 'left', left: 'stopped' },
      note: 'Студент перестал учиться: итог не нужен.',
    },
    {
      when: 'ушёл, признака нет',
      data: { state: 'left' },
      note: 'Учёба в потоке закончилась: итог не нужен.',
    },
  ])('И-3. $when — слова положения без «снять»', ({ data, note }) => {
    const lines = linesOf(data);

    expect(lines.at(-1)).toBe(note);
    expect(lines.join('\n')).not.toContain('сня');
  });
});

describe('итог — текст', () => {
  // Примеры экрана (снимки превью studentOutcome studying / completed (✅) /
  // enrolled / left / noName / viewer) держат заголовок, слова о положении
  // записи, права и имя по умолчанию. Здесь — соответствие итога его кнопке
  // для итогов, которых в примерах нет.
  test.each([
    ['not_advanced', StudentOutcomeScreenDef.actions.notAdvanced.label],
    ['unfinished', StudentOutcomeScreenDef.actions.unfinished.label],
  ] as const)(
    'итог %s: «Сменить итог» и «Сейчас:» словами кнопки',
    (current, label) => {
      const lines = linesOf({ state: 'completed', current });

      expect(lines[0]?.startsWith('🎯')).toBe(true);
      expect(lines).toContain(`Сейчас: ${label}`);
    },
  );
});
