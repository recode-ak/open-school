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
import { KEEP_TERM_TEXTS, KeepStateField } from '../shared/idle-data';
import { INACTIVITY_EXAMPLE } from '../shared/inactivity-data';
import { TERM_TEXTS } from '../shared/term-data';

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

/** День `ГГГГ-ММ-ДД` по зоне человека (не день школы). */
const Day = (about: string) =>
  v.pipe(v.string(), v.description(`${about} — ГГГГ-ММ-ДД по зоне человека`));

/** День в тексте итога: «17 янв.», «27 мая». */
const ShortDay = (about: string) =>
  v.pipe(
    v.string(),
    v.description(`${about} по зоне человека: «17 янв.», «27 мая»`),
  );

/** Данные выхода: день записи «перестал учиться» — она не сдвигается. */
const RecordDay = ShortDay('День записи «перестал учиться»');

/**
 * «⏰ Напомнить позже» о студенте, который не занимается: ментор выбирает,
 * когда ему напомнить, если учёба так и будет стоять, — неделя, две недели,
 * «не напоминать» кнопкой или свой срок сообщением (`5d`, `2w`). Над
 * сроками — что это только напоминание и дата записи «перестал учиться»
 * (она не сдвигается), совет о паузе студента и дни готовых сроков (К-18).
 * Решение — `keepStudent`; после него сторис закрывается выходом с датой
 * напоминания (по зоне человека) или без неё и с той же датой записи.
 * Решать уже не нужно (студент на паузе, снова занимается, ушёл, ждёт
 * итога, решение принято) — строка состояния вместо вопроса, кнопок решения
 * нет; тот же ответ — у отказа решения.
 */
export const KeepTermScreenDef = ScreenDef.define({
  name: 'keepTerm',
  label: '⏰ Напомнить позже',
  description:
    'Ментор потока выбирает, когда ему напомнить о студенте, который не занимается: «Через неделю», «Через две недели», «🔕 Не напоминать» или свой срок сообщением (`5d`, `2w`, от 1d до 8w; неверный — замечание отдельным сообщением, экран на месте, ввод ждёт снова). Над сроками — что напоминание только для ментора и дата записи «перестал учиться», которую оно не сдвигает (после предупреждения — и его день), совет предложить студенту паузу с её остатком (не осталось — сказано это) и дни готовых сроков. Решение — `keepStudent`; выход — заметка с датой напоминания или «напоминать не буду», той же датой записи и «студенту отправлено сообщение» перед верхом пути. Состояние — по чтению `getStudentIdle`: задача не ждёт решения (студент на паузе — по какой день, снова занимается, ушёл или запись не видна, ждёт итога, уже решено) — строка состояния без кнопок решения; отказ решения с тем же смыслом перечитывает экран.',
  hint: 'Выбери, когда напомнить тебе, если учёба так и будет стоять',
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
    recordDay: v.optional(
      Day('День записи «перестал учиться»; у состояния open'),
    ),
    warnedDay: v.optional(
      Day('День предупреждения студенту, которое было в этот простой; у open'),
    ),
    remindWeek: v.optional(Day('День напоминания «Через неделю»; у open')),
    remindTwoWeeks: v.optional(
      Day('День напоминания «Через две недели»; у open'),
    ),
    pause: v.pipe(
      v.optional(
        v.object({
          leftDays: v.pipe(
            v.number(),
            v.integer(),
            v.minValue(0),
            v.description(
              'Сколько дней паузы осталось в потоке; 0 — не осталось',
            ),
          ),
          termDays: v.pipe(
            v.number(),
            v.integer(),
            v.minValue(1),
            v.description('Срок потока — сколько дней паузы было всего'),
          ),
        }),
      ),
      v.description(
        'Пауза студента у open: можно взять — совет с остатком; не осталось — это и срок потока; нельзя по другой причине — нет',
      ),
    ),
  }),
  actions: {
    week: {
      label: 'Через неделю',
      description:
        'Напомнит ментору через неделю, если учёба так и будет стоять; дата записи «перестал учиться» не сдвигается.',
      hint: 'Напомню через неделю, если не начнёт заниматься',
      uc: KeepStudentUcDef,
    },
    twoWeeks: {
      label: 'Через две недели',
      description:
        'Напомнит ментору через две недели, если учёба так и будет стоять; дата записи «перестал учиться» не сдвигается.',
      hint: 'Напомню через две недели, если не начнёт заниматься',
      uc: KeepStudentUcDef,
    },
    silent: {
      label: '🔕 Не напоминать',
      description:
        'Без напоминания: новая задача придёт, только если студент вернётся к учёбе и снова перестанет заниматься; дата записи «перестал учиться» не сдвигается.',
      hint: 'Не напоминать об этом простое',
      uc: KeepStudentUcDef,
    },
    write: {
      label: '✍️ Свой срок',
      description:
        'Ментор пишет свой срок сообщением: число и буква — `5d` (дни) или `2w` (недели), от 1d до 8w; неверный срок — замечание отдельным сообщением, экран на месте, ввод ждёт снова.',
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
          v.check(keepTerm, `${TERM_TEXTS.badFormat} Можно от 1d до 8w.`),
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
      label: '✅ Напомню {date}, если {name} не начнёт заниматься.',
      description: KEEP_TERM_TEXTS.keptAfter,
      data: v.object({
        name: Name,
        date: ShortDay('День напоминания'),
        record: RecordDay,
      }),
    },
    keptQuiet: {
      label: '✅ Напоминать не буду.',
      description: KEEP_TERM_TEXTS.keptAfter,
      data: v.object({ record: RecordDay }),
    },
  },
  examples: {
    open: {
      label: 'Задача ждёт решения',
      description:
        'Вопрос срока жирным; напоминание только для ментора, дата записи 17 янв. не сдвигается; совет предложить паузу — осталось 30 дн.; дни сроков 28 дек. и 4 янв.; «Через неделю», «Через две недели», «🔕 Не напоминать» и свой срок сообщением (SC-16, шаг 2).',
      params: PARAMS,
      data: {
        name: INACTIVITY_EXAMPLE.studentName,
        state: 'open',
        recordDay: '2027-01-17',
        remindWeek: '2026-12-28',
        remindTwoWeeks: '2027-01-04',
        pause: { leftDays: 30, termDays: 30 },
      },
    },
    afterWarning: {
      label: 'После предупреждения',
      description:
        'Предупреждение студенту было 13 мая: вторым видом — его день и день записи 17 мая; дни сроков 22 и 29 мая — позже записи, без точки сокращения: точка конца фразы одна.',
      params: PARAMS,
      data: {
        name: INACTIVITY_EXAMPLE.studentName,
        state: 'open',
        warnedDay: '2027-05-13',
        recordDay: '2027-05-17',
        remindWeek: '2027-05-22',
        remindTwoWeeks: '2027-05-29',
        pause: { leftDays: 16, termDays: 30 },
      },
    },
    noPauseLeft: {
      label: 'Паузы не осталось',
      description:
        'Все 30 дн. паузы в потоке использованы: вместо совета — что паузы не осталось и запишем по сроку (К-18).',
      params: PARAMS,
      data: {
        name: INACTIVITY_EXAMPLE.studentName,
        state: 'open',
        recordDay: '2027-01-17',
        remindWeek: '2026-12-28',
        remindTwoWeeks: '2027-01-04',
        pause: { leftDays: 0, termDays: 30 },
      },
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
        'Напоминание уже выбрано: строка состояния, кнопок решения нет.',
      params: PARAMS,
      data: { name: INACTIVITY_EXAMPLE.studentName, state: 'kept' },
    },
  },
});
