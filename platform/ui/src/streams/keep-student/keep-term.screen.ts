import {
  GetStudentIdleUcDef,
  KeepStudentUcDef,
  KeepTermVo,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { KeepStateField } from '../shared/idle-data';
import { INACTIVITY_EXAMPLE } from '../shared/inactivity-data';

/** Имя студента в тексте выхода; профиля нет — «Студент». */
const Name = v.pipe(
  v.string(),
  v.description('Имя студента; профиля нет — «Студент»'),
);

/** Адрес примеров: запись студента в потоке. */
const PARAMS = {
  streamId: INACTIVITY_EXAMPLE.streamId,
  studentId: INACTIVITY_EXAMPLE.studentId,
};

/** Срок принят: та же проверка, что у входа `keepStudent`, не своя копия. */
const keepTerm = (text: string): boolean =>
  v.safeParse(KeepTermVo, text).success;

/**
 * «Оставить» студента, который не занимается: ментор выбирает, когда
 * напомнить, если учёба так и будет стоять, — неделя, две недели, «не
 * напоминать» кнопкой или свой срок сообщением (`5d`, `2w`). Решение —
 * `keepStudent`; после него сторис закрывается выходом с датой напоминания
 * (по зоне человека) или без неё. Решать уже не нужно (студент на паузе,
 * снова занимается, ушёл, ждёт итога, решение принято) — строка состояния
 * вместо вопроса, кнопок решения нет; тот же ответ — у отказа решения.
 */
export const KeepTermScreenDef = ScreenDef.define({
  name: 'keepTerm',
  label: '🤝 Оставить',
  description:
    'Ментор потока оставляет студента, который не занимается: «Через неделю», «Через две недели», «🔕 Не напоминать» или свой срок сообщением (`5d`, `2w`, от 1d до 8w; неверный — замечание над видом экрана, ввод ждёт снова). Решение — `keepStudent`; выход — заметка с датой напоминания или «напоминать не буду» перед верхом пути. Состояние — по чтению `getStudentIdle`: дело не ждёт решения (студент на паузе — по какой день, снова занимается, ушёл или запись не видна, ждёт итога, уже решено) — строка состояния без кнопок решения; отказ решения с тем же смыслом перечитывает экран.',
  hint: 'Выбери, когда напомнить, если учёба так и будет стоять',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
  }),
  reads: [GetStudentIdleUcDef, GetUsersByIdsUcDef],
  data: v.object({
    name: Name,
    state: KeepStateField,
    lastDay: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Последний день идущей паузы — ГГГГ-ММ-ДД дня школы; у состояния paused',
        ),
      ),
    ),
  }),
  actions: {
    week: {
      label: 'Через неделю',
      description:
        'Оставляет студента в потоке и напомнит через неделю, если учёба так и будет стоять.',
      hint: 'Напомню через неделю, если не начнёт заниматься',
      uc: KeepStudentUcDef,
    },
    twoWeeks: {
      label: 'Через две недели',
      description:
        'Оставляет студента в потоке и напомнит через две недели, если учёба так и будет стоять.',
      hint: 'Напомню через две недели, если не начнёт заниматься',
      uc: KeepStudentUcDef,
    },
    silent: {
      label: '🔕 Не напоминать',
      description:
        'Оставляет студента в потоке без напоминания: новое дело придёт, только если он вернётся к учёбе и снова перестанет заниматься.',
      hint: 'Не напоминать об этом простое',
      uc: KeepStudentUcDef,
    },
    write: {
      label: '✍️ Свой срок',
      description:
        'Ментор пишет свой срок сообщением: число и буква — `5d` (дни) или `2w` (недели), от 1d до 8w; неверный срок — замечание над видом экрана, ввод ждёт снова.',
      hint: 'Напиши срок: 5d — пять дней, 2w — две недели',
      uc: KeepStudentUcDef,
      input: v.object({
        remindIn: v.pipe(
          // Описание и подпись — до преобразования: после него JSON Schema
          // графа их не видит; не `v.trim()` — его она не переводит. Формат
          // срока говорят вопрос экрана и отказ проверки — подсказки у поля нет.
          F.meaning(
            v.pipe(
              v.string(),
              v.description(
                'Через сколько напомнить: 5d — пять дней, 2w — две недели; от 1d до 8w',
              ),
            ),
            { label: 'Срок напоминания', example: '10d' },
          ),
          v.transform((text) => text.trim()),
          v.check(
            keepTerm,
            'Такой срок не подходит — можно от одного дня до восьми недель.',
          ),
        ),
      }),
    },
  },
  primary: 'write',
  catches: [
    StudentErrors.ON_PAUSE,
    StudentErrors.IDLE_RESUMED,
    StudentErrors.NOT_STUDYING,
    StudentErrors.AWAITS_OUTCOME,
    StudentErrors.ALREADY_KEPT,
    StudentErrors.NOT_FOUND,
  ],
  exits: {
    keptUntil: {
      label: '✅ {name} остаётся в потоке.',
      // Точку конца фразы несёт `date`: краткий месяц сам кончается точкой.
      description: 'Не начнёт заниматься — напомню {date}',
      data: v.object({
        name: Name,
        date: v.pipe(
          v.string(),
          v.description(
            'День напоминания по зоне человека с точкой конца фразы: «27 дек.», «27 мая.»',
          ),
        ),
      }),
    },
    keptQuiet: {
      label: '✅ {name} остаётся в потоке.',
      description:
        'Напоминать не буду. Вернётся к учёбе и снова не будет заниматься неделю — придёт новое дело.',
      data: v.object({ name: Name }),
    },
  },
  examples: {
    open: {
      label: 'Дело ждёт решения',
      description:
        'Вопрос срока: «Через неделю», «Через две недели», «🔕 Не напоминать» и свой срок сообщением.',
      params: PARAMS,
      data: { name: INACTIVITY_EXAMPLE.studentName, state: 'open' },
    },
    paused: {
      label: 'Студент на паузе',
      description:
        'Студент сам взял паузу: решать не нужно — по какой день пауза (день без точки сокращения), кнопок решения нет.',
      params: PARAMS,
      data: {
        name: INACTIVITY_EXAMPLE.studentName,
        state: 'paused',
        lastDay: '2027-05-27',
      },
    },
    resumed: {
      label: 'Студент снова занимается',
      description: 'Решать уже не нужно: строка состояния, кнопок решения нет.',
      params: PARAMS,
      data: { name: INACTIVITY_EXAMPLE.studentName, state: 'resumed' },
    },
    left: {
      label: 'Студент больше не учится',
      description:
        'Студент ушёл из потока или запись не видна: строка состояния, кнопок решения нет.',
      params: PARAMS,
      data: { name: INACTIVITY_EXAMPLE.studentName, state: 'left' },
    },
    awaitsOutcome: {
      label: 'Студент ждёт итога',
      description:
        'Программа пройдена, студент ждёт итога: строка состояния, кнопок решения нет.',
      params: PARAMS,
      data: { name: INACTIVITY_EXAMPLE.studentName, state: 'awaitsOutcome' },
    },
    kept: {
      label: 'Уже решено',
      description:
        'Решение «Оставить» уже принято: строка состояния, кнопок решения нет.',
      params: PARAMS,
      data: { name: INACTIVITY_EXAMPLE.studentName, state: 'kept' },
    },
  },
});
