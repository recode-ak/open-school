import {
  GetUsersByIdsUcDef,
  SetTimeZoneUcDef,
} from '@o-scl/domain/user/contract';
import { ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { TIME_ZONES } from '../shared/time-zone-data';

/** Своя зона — имя, которое примет `setTimeZone`: проверка домена, не своя копия. */
const knownZone = (name: string): boolean =>
  name !== '' &&
  v.safeParse(SetTimeZoneUcDef.input.entries.timeZone, name).success;

/** Строка списка зон: имя зоны, город, полное описание и отметка текущей. */
const ZoneRowVo = v.object({
  timeZone: v.pipe(v.string(), v.description('Имя зоны IANA')),
  city: v.pipe(v.string(), v.description('Город зоны для человека')),
  line: v.pipe(
    v.string(),
    v.description('Строка списка: «Город (UTC+5): имя зоны»'),
  ),
  current: v.pipe(v.boolean(), v.description('Зона человека сейчас')),
});

/** Список зон примеров: смещения зимние, как их считает `TimeZoneChoices`. */
const ZONES = [
  ['Asia/Oral', 'Уральск', 'UTC+5'],
  ['Asia/Aqtau', 'Актау', 'UTC+5'],
  ['Asia/Almaty', 'Астана, Алматы', 'UTC+5'],
  ['Europe/Moscow', 'Москва', 'UTC+3'],
  ['Asia/Yekaterinburg', 'Екатеринбург', 'UTC+5'],
  ['Asia/Tashkent', 'Ташкент', 'UTC+5'],
  ['Asia/Bishkek', 'Бишкек', 'UTC+6'],
  ['Europe/Kyiv', 'Киев', 'UTC+2'],
  ['Europe/Berlin', 'Берлин', 'UTC+1'],
  ['UTC', 'UTC', 'UTC'],
] as const;

/** Зона школы примеров — Уральск (школа U7). */
const SCHOOL = { city: 'Уральск', offset: 'UTC+5' };

/** Строки списка зон для примеров; `current` — отмеченная зона. */
const zones = (current?: string) =>
  ZONES.map(([timeZone, city, offset]) => ({
    timeZone,
    city,
    line: timeZone === city ? city : `${city} (${offset}): ${timeZone}`,
    current: timeZone === current,
  }));

/**
 * Часовой пояс человека: список городов с номерами и зона IANA текстом.
 * Выбор строки и текст — `setTimeZone`; после любого из них экран
 * перечитывается на месте и показывает новую зону. Строки списка, метку и
 * смещение зоны собирает код экрана.
 */
export const TimeZoneScreenDef = ScreenDef.define({
  name: 'timeZone',
  label: '🕐 Часовой пояс',
  description:
    'Свой часовой пояс: какой задан — город и смещение от UTC (или что время идёт по зоне школы) и список из десяти городов с отметкой текущего. Строку списка выбирают номером или кнопкой; города нет в списке — зону IANA пишут текстом (`Europe/Berlin`), неизвестное имя получает замечание над видом экрана и человек остаётся на экране. После выбора экран остаётся, строка «Сейчас» обновляется.',
  hint: 'Выбери город или впиши свою зону — даты покажу по его времени',
  params: v.strictObject({}),
  reads: [GetUsersByIdsUcDef],
  data: v.object({
    zones: v.pipe(
      v.array(ZoneRowVo),
      v.description('Города списка по порядку, у текущей зоны — отметка'),
    ),
    school: v.pipe(
      v.object({
        city: v.pipe(v.string(), v.description('Город зоны школы')),
        offset: v.pipe(v.string(), v.description('Смещение от UTC: «UTC+5»')),
      }),
      v.description('Зона школы — по ней идёт время, пока своя зона не задана'),
    ),
    timeZone: v.pipe(
      v.optional(v.string()),
      v.description('Часовой пояс человека (IANA); нет — время по зоне школы'),
    ),
    zoneLabel: v.pipe(
      v.optional(v.string()),
      v.description('Город зоны для человека; зона вне списка — её имя'),
    ),
    zoneOffset: v.pipe(
      v.optional(v.string()),
      v.description('Смещение зоны от UTC сейчас: «UTC+5»; зоны нет — нет'),
    ),
  }),
  actions: {
    pick: {
      label: 'Выбрать город',
      description:
        'Человек выбирает город списка — его зона становится зоной показа дат и времени; экран остаётся.',
      hint: 'Нажми номер города — даты и время покажу по его времени',
      uc: SetTimeZoneUcDef,
      input: v.object({
        timeZone: v.pipe(
          v.picklist(TIME_ZONES, 'Выбери город из списка'),
          v.description('Часовой пояс — имя зоны IANA из списка городов'),
        ),
      }),
      row: {
        list: 'zones',
        key: 'timeZone',
        label: 'city',
        line: 'line',
        chosen: 'current',
      },
    },
    write: {
      label: '✍️ Своя зона',
      description:
        'Человек пишет имя своей зоны IANA (`Europe/Berlin`, `Asia/Dubai`) — для города вне списка; неизвестное имя получает замечание над видом экрана, экран остаётся.',
      hint: 'Твоего города нет в списке — напиши свою зону',
      uc: SetTimeZoneUcDef,
      input: v.object({
        timeZone: v.pipe(
          v.string(),
          // Описание — до преобразования: после него JSON Schema графа
          // описание не видит; не `v.trim()` — его она не переводит,
          // и сборка графа падает.
          v.description('Часовой пояс — имя зоны IANA'),
          v.transform((name) => name.trim()),
          v.check(
            knownZone,
            'Не знаю такой зоны — напиши имя в формате IANA. Открой ссылку в сообщении выше, найди свой город и вставь его код сюда, например Europe/Berlin.',
          ),
        ),
      }),
    },
  },
  primary: 'write',
  examples: {
    unset: {
      label: 'Зона не задана',
      description:
        'Время идёт по зоне школы; в списке ни один город не отмечен.',
      params: {},
      data: { zones: zones(), school: SCHOOL },
    },
    set: {
      label: 'Зона задана',
      description: 'Выбран город списка — он отмечен, «Сейчас» называет его.',
      params: {},
      data: {
        zones: zones('Asia/Oral'),
        school: SCHOOL,
        timeZone: 'Asia/Oral',
        zoneLabel: 'Уральск',
        zoneOffset: 'UTC+5',
      },
    },
    custom: {
      label: 'Своя зона',
      description:
        'Зона вне списка городов: «Сейчас» называет её имя и смещение, в списке ничего не отмечено.',
      params: {},
      data: {
        zones: zones(),
        school: SCHOOL,
        timeZone: 'Asia/Dubai',
        zoneLabel: 'Asia/Dubai',
        zoneOffset: 'UTC+4',
      },
    },
    list: {
      label: 'Город не из начала списка',
      description:
        'Отмечена строка в середине списка: видно, что отметка идёт за зоной, а не за порядком.',
      params: {},
      data: {
        zones: zones('Europe/Berlin'),
        school: SCHOOL,
        timeZone: 'Europe/Berlin',
        zoneLabel: 'Берлин',
        zoneOffset: 'UTC+1',
      },
    },
  },
});
