import { describe, expect, test } from 'bun:test';
import type { ProfileScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import type { ViewOption } from 'dmg-ui/chat-ui';
import { linesOf as lines, messageOf } from '../profile-view.test-kit';
import { ProfileView } from './profile.view';

// Карточка профиля в беседе: пустые строки скрыты; сводка участия — `ParticipationText` (свой тест); у владельца нет
// подсказки связи, у чужого она идёт из кирпича `ContactLinks` (его правила —
// `contact-links.test.ts`); кнопка группы сообщества — действие экрана (код — `profile.scode.test.ts`). Остальные тексты карточки — снимки примеров
// оболочки (`open-school-bot.preview.test.ts`). Кнопки собираются рядами:
// правки рядом, окна рядом.

type Data = DataOf<typeof ProfileScreenDef>;

const COMMUNITY = 'https://t.me/+communityInvite';

const FULL: Data = {
  person: {
    uuid: '00000000-0000-4000-8000-0000000a1b2c',
    name: 'Марина Иванова',
    nick: 'marina_u7',
    nameSource: 'given',
  },
  createdAt: Date.UTC(2026, 8, 1, 14),
  owner: false,
  participation: { student: 1 },
  communityUrl: COMMUNITY,
  schoolName: 'U7 School',
};

const NEWCOMER: Data = {
  ...FULL,
  participation: {},
};

const withoutNick = (data: Data): Data => ({
  ...data,
  person: { uuid: data.person.uuid, name: data.person.name },
});

const render = (data: Data, options: readonly ViewOption[] = []) =>
  messageOf(ProfileView, data, options);

const linesOf = (data: Data): string[] => lines(ProfileView, data);

describe('профиль — пустые строки скрыты', () => {
  test('новичок: нет сводки участия', () => {
    expect(linesOf(NEWCOMER).join('\n')).not.toContain('Студент');
  });
});

describe('профиль — связь', () => {
  test('владельцу без ника — никакой подсказки: чужому она добавляет строки', () => {
    const data = withoutNick(FULL);

    const own = linesOf({ ...data, owner: true });
    const foreign = linesOf({ ...data, owner: false });

    expect(own.every((line) => foreign.includes(line))).toBe(true);
    expect(foreign.length).toBeGreaterThan(own.length);
  });

  test('владельцу с ником — строки те же, что чужому: подсказки нет ни там, ни там', () => {
    expect(linesOf({ ...FULL, owner: true })).toEqual(
      linesOf({ ...FULL, owner: false }),
    );
  });
});

describe('профиль — ряды кнопок', () => {
  const names = ['rename', 'timeZone', 'study', 'mentoring', 'authoring'];
  const options: ViewOption[] = names.map((name) => ({
    kind: 'action',
    name,
    label: name,
  }));
  const rowOf = (name: string) =>
    render(FULL, options).options.find(
      (option) => 'name' in option && option.name === name,
    )?.row;

  test('«Имя» и «Часовой пояс» — один ряд, три окна — другой общий ряд', () => {
    expect(rowOf('rename')).toBeDefined();
    expect(rowOf('rename')).toBe(rowOf('timeZone'));
    expect(rowOf('study')).toBeDefined();
    expect(rowOf('study')).toBe(rowOf('mentoring'));
    expect(rowOf('study')).toBe(rowOf('authoring'));
    expect(rowOf('study')).not.toBe(rowOf('rename'));
  });
});
