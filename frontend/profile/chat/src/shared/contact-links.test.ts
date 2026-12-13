import { describe, expect, test } from 'bun:test';
import type { PersonVo } from '@o-scl/ui';
import { PlainText, TextBuilder } from 'dmg-ui/chat-ui';
import { ContactLinks } from './contact-links';

// Связаться с человеком: ник — строка со ссылкой (кнопки-ссылки нет); без
// ника — подсказка (кнопка группы сообщества — действие экрана). Адрес строится только здесь и
// только на `t.me` из ника допустимого вида (латиница, цифры, «_»): ник
// приходит из Telegram, и чужой текст не должен стать адресом. Методы
// дописывают в построитель одну строку без переводов строки по краям — места
// строк решает вид.

const NOTE =
  'Ника в Telegram нет, напрямую не написать. Можно связаться в группе сообщества школы (кнопка ниже) или, если вы учитесь в одном потоке, — в группе потока.';

const personOf = (nick?: string): PersonVo => ({
  uuid: '00000000-0000-4000-8000-0000000a1b2c',
  name: 'Марина Иванова',
  nameSource: 'given',
  ...(nick === undefined ? {} : { nick }),
});

const nickLineOf = (person: PersonVo) => {
  const text = new TextBuilder();
  ContactLinks.of(person).appendNick(text);
  return text.build();
};

const inlineNickOf = (person: PersonVo) => {
  const text = new TextBuilder();
  ContactLinks.of(person).appendNickInline(text);
  return text.build();
};

const hintOf = (person: PersonVo) => {
  const text = new TextBuilder();
  ContactLinks.of(person).appendHint(text);
  return text.build();
};

const CLOSED_WITH_NICK =
  '✉️ Написать ему бот не сможет: личный чат с ботом закрыт. Напиши ему сам — ник в профиле.';
const CLOSED_NO_NICK =
  '✉️ Написать ему бот не сможет: личный чат с ботом закрыт. Напиши ему сам, как найдёшь в профиле.';

const closedOf = (contact: ContactLinks) => {
  const text = new TextBuilder();
  contact.appendDirectClosed(text);
  return PlainText.of(text.build());
};

describe('ContactLinks — личный чат закрыт: строка «✉️»', () => {
  test('есть ник — «…Напиши ему сам — ник в профиле.»', () => {
    expect(closedOf(ContactLinks.of(personOf('marina_u7')))).toBe(
      CLOSED_WITH_NICK,
    );
  });

  test('ника нет — «…Напиши ему сам, как найдёшь в профиле.»', () => {
    expect(closedOf(ContactLinks.of(personOf()))).toBe(CLOSED_NO_NICK);
  });

  test('ник недопустимого вида — как без ника', () => {
    expect(closedOf(ContactLinks.of(personOf('marina u7')))).toBe(
      CLOSED_NO_NICK,
    );
  });

  test('человека нет (профиль не прочитан) — как без ника', () => {
    expect(closedOf(ContactLinks.anonymous())).toBe(CLOSED_NO_NICK);
  });
});

describe('ContactLinks — есть ник', () => {
  test('строка «💬 Ник: @ник» со ссылкой на t.me, подсказки нет', () => {
    const person = personOf('marina_u7');

    const line = nickLineOf(person);

    expect(PlainText.of(line).startsWith('💬')).toBe(true);
    expect(PlainText.of(line).endsWith('@marina_u7')).toBe(true);
    expect(line.filter((fragment) => fragment.link !== undefined)).toEqual([
      { text: '@marina_u7', styles: [], link: 'https://t.me/marina_u7' },
    ]);
    expect(hintOf(person)).toEqual([]);
  });

  test('ник в скобках после имени — « (@ник)», ссылкой на t.me только сам ник', () => {
    const fragments = inlineNickOf(personOf('marina_u7'));

    expect(PlainText.of(fragments)).toBe(' (@marina_u7)');
    expect(fragments.filter((fragment) => fragment.link !== undefined)).toEqual(
      [{ text: '@marina_u7', styles: [], link: 'https://t.me/marina_u7' }],
    );
  });
});

describe('ContactLinks — ника нет', () => {
  test('строки ника нет, есть подсказка', () => {
    const person = personOf();

    expect(nickLineOf(person)).toEqual([]);
    expect(PlainText.of(hintOf(person))).toBe(NOTE);
  });
});

describe('ContactLinks — ник недопустимого вида: как без ника, адрес не строится', () => {
  test.each([
    ['пробел', 'marina u7'],
    ['путь', 'marina/../admin'],
    ['не латиница', 'марина'],
    ['вторая строка', 'marina\n@evil'],
  ])('%s', (_title, nick) => {
    const person = personOf(nick);

    expect(nickLineOf(person)).toEqual([]);
    expect(inlineNickOf(person)).toEqual([]);
    expect(PlainText.of(hintOf(person))).toBe(NOTE);
  });
});
