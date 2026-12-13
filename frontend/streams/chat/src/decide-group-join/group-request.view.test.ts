import { describe, expect, test } from 'bun:test';
import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { PlainText, TextBuilder } from 'dmg-ui/chat-ui';
import { GroupRequestView } from './group-request.view';

// Текст экрана заявки в группу студентов в беседе (ux §2). Строки, их порядок
// и подпись человека держат снимки примеров; здесь — только то, чего снимок не
// различает: момент подачи по зоне школы на границе суток и закрытый отказом
// экран без данных. Какая строка итога положена статусу — решает код экрана
// (`group-request.scode.test.ts`).

/** Непустые строки текста по данным: набор показа подставной, возможности канала не нужны. */
const linesOf = (data: Record<string, unknown> | undefined): string[] => {
  const output = GroupRequestView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

/** Строка «✉️» кирпича связи: слова держит он, вид только ставит её в экран. */
const closedLineOf = (contact: ContactLinks): string => {
  const text = new TextBuilder();
  contact.appendDirectClosed(text);
  return PlainText.of(text.build());
};

describe('заявка в группу студентов — текст беседы', () => {
  test('момент — по зоне школы на границе суток: 23:30 UTC 02.12 — уже 03.12, 04:30', () => {
    const lines = linesOf({
      requestedAt: Date.UTC(2026, 11, 2, 23, 30),
      status: 'pending',
    });

    expect(lines).toContain('📅 Подана: 03.12.2026, 04:30');
  });

  test('закрытый личный чат: строка «✉️» с ником — «ник в профиле», без ника — «как найдёшь в профиле»', () => {
    const base = {
      requestedAt: Date.UTC(2026, 11, 2, 9, 35),
      status: 'pending',
      directClosed: true,
    };
    const person = {
      uuid: 'u',
      name: 'Иван Петров',
      nameSource: 'given' as const,
    };
    const closed = (applicant: Record<string, unknown>) =>
      linesOf({ ...base, applicant }).filter((line) => line.startsWith('✉️'));

    const withNickPerson = { ...person, nick: 'ivan' };
    const withNick = closed(withNickPerson);
    const noNick = closed(person);

    expect(withNick).toEqual([closedLineOf(ContactLinks.of(withNickPerson))]);
    expect(noNick).toEqual([closedLineOf(ContactLinks.of(person))]);
    expect(withNick).not.toEqual(noNick);
  });

  test('личный чат открыт, а у решённой заявки закрыт — строки «✉️» нет', () => {
    const base = { requestedAt: Date.UTC(2026, 11, 2, 9, 35) };
    const open = linesOf({ ...base, status: 'pending', directClosed: false });
    const decided = linesOf({
      ...base,
      status: 'declined',
      directClosed: true,
      decisionLabel: 'итог',
    });

    expect(open.some((line) => line.startsWith('✉️'))).toBe(false);
    expect(decided.some((line) => line.startsWith('✉️'))).toBe(false);
  });

  test('данных нет (экран закрыт отказом) — только подпись экрана', () => {
    const head = linesOf({
      requestedAt: Date.UTC(2026, 11, 2, 9, 35),
      status: 'pending',
    })[0] as string;

    const closed = linesOf(undefined);

    expect(closed).toHaveLength(1);
    expect(head).toContain(closed[0] as string);
  });
});
