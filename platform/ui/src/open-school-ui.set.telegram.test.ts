import { describe, expect, test } from 'bun:test';
import { OpenSchoolAppDef } from '@o-scl/domain';
import { type AnyModuleDef, toJsonSchema } from 'dmg-core';
import { OpenSchoolUiSetDef } from './open-school-ui.set';

// Номер Telegram и ник наружу. Человек приходит от `user` целиком, а наружу идут
// только данные по схемам: лишнее поле схема отбрасывает. Новая строка в списке
// экранов с ником — новый путь к контакту человека: сначала решить, нужен ли он там.
// Поле с другим именем и без слов о Telegram в описании тест не узнает.

type Schema = Parameters<typeof toJsonSchema>[0];
type Place = { readonly name: string; readonly schemas: readonly Schema[] };
type Field = { readonly name: string; readonly about: string };

/** Поля схемы на любой глубине: в списках, вложенных объектах, вариантах. */
const fieldsOf = (schema: unknown): Field[] => {
  if (typeof schema !== 'object' || schema === null) return [];
  const own =
    'properties' in schema
      ? Object.entries(Object(schema.properties)).map(([name, field]) => ({
          name,
          about: String(Object(field).description ?? ''),
        }))
      : [];
  return [...own, ...Object.values(schema).flatMap(fieldsOf)];
};

const isNumber = ({ name, about }: Field) =>
  /telegram|^tg|chat_?id/i.test(name) ||
  /номер\S* telegram|telegram\s?id|telegram-идентификатор|идентификатор\S* (?:в )?telegram/i.test(
    about,
  );

const isNick = ({ name, about }: Field) =>
  /nick|username/i.test(name) || /^ник(?!\p{L})|t\.me\//iu.test(about);

/** Имена мест, где такое поле есть хотя бы в одной схеме. */
const placesWith = (places: readonly Place[], wanted: typeof isNick) =>
  places
    .filter(({ schemas }) =>
      schemas.some((one) => fieldsOf(toJsonSchema(one)).some(wanted)),
    )
    .map(({ name }) => name)
    .sort();

const modules = OpenSchoolUiSetDef.modules;

/** Данные заметок: их человек читает после нажатия. */
const notesOf = (notes: Readonly<Record<string, { readonly data?: Schema }>>) =>
  Object.values(notes).flatMap(({ data }) => data ?? []);

/** Экраны: данные, адрес — он уходит в ссылки — и заметки. */
const screens: Place[] = modules
  .flatMap((module) => module.screens)
  .map(({ name, data, params, notes }) => ({
    name,
    schemas: [data, params, ...notesOf(notes)],
  }));

/** Уведомления — с заметками — и вклады в чужие экраны. */
const others: Place[] = modules.flatMap((module) => [
  ...module.notifications.map(({ name, data, notes }) => ({
    name,
    schemas: [data, ...notesOf(notes)],
  })),
  ...(module.plugs ?? []).map(({ name, data }) => ({ name, schemas: [data] })),
]);

/** Отказы операций: `payload` доходит до экрана вместе с отказом. */
const domain: readonly AnyModuleDef[] = OpenSchoolAppDef.modules;
const refusals: Place[] = domain
  .flatMap((module) => module.useCases)
  .map(({ name, errors }) => ({
    name,
    schemas: errors.flatMap((error) => error.payload ?? []),
  }));

describe('Telegram наружу', () => {
  test('номера нет ни в экранах, ни в уведомлениях, ни во вкладах', () => {
    expect(placesWith([...screens, ...others], isNumber)).toEqual([]);
  });

  test('ник — только у экранов, где с человеком связываются', () => {
    expect(placesWith([...screens, ...others], isNick)).toEqual([
      'enrollmentRequest',
      'groupOutsiders',
      'myTasks',
      'profile',
      'returnRequest',
      'streamCard',
      'streamEnroll',
      'streamInvite',
    ]);
  });

  test('номер в отказе — только тому, кто по номеру и искал; ника нет', () => {
    expect(placesWith(refusals, isNumber)).toEqual(['getUserByTelegramId']);
    expect(placesWith(refusals, isNick)).toEqual([]);
  });
});
