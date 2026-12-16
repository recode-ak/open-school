import {
  CompleteStudentUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudentCardScreenDef } from '../../streams/view-stream-students/student-card.screen';

/** Поток примеров: поток хаба. */
const STREAM = '00000000-0000-4000-8000-0000000b0001';

/** Запись студента примеров: её id — адрес экрана. */
const RECORD = '00000000-0000-4000-8000-0000000e0001';

/** Название потока и имя студента в примерах. */
const TITLE = 'Fullstack JavaScript — осень';
const NAME = 'Алия Сеитова';

/** Сообщение студенту, о котором предупреждает подтверждение итога. */
const OUTCOME_NOTICE = 'Студент получит сообщение об итоге.';

/** Положение записи студента, от которого зависит, что можно нажать. */
const STATES = ['enrolled', 'studying', 'completed', 'left'] as const;

/** Как ушёл ушедший: покинул учёбу сам или перестал учиться. */
const LEFT_KINDS = ['self', 'stopped'] as const;

/** Итог по модулю, как его называет домен. */
const OUTCOMES = ['advanced', 'not_advanced', 'unfinished'] as const;

/** Данные заметки после итога: кто и какой итог словами. */
const OutcomeNote = v.object({
  name: v.pipe(
    v.string(),
    v.description('Имя студента; профиля нет — «Студент»'),
  ),
  words: v.pipe(
    v.string(),
    v.description(
      'Итог словами: «пройден», «пройден, но не освоен», «не пройден»',
    ),
  ),
});

/**
 * «Итог»: ментор ставит студенту итог по модулю или меняет его; учёбу ментор
 * не заканчивает (D-OS-23). Права — `canManage` потока из адреса, положение записи —
 * из признаков записи (`GetStudentProgressUcDef`): экран их не пересчитывает
 * (D-72); у ушедшего — как ушёл: покинул учёбу сам или перестал учиться.
 * Запись должна принадлежать потоку адреса, иначе — «студент не найден».
 * Адрес — поток и запись: значения адреса попадают в `data/links`; человек в
 * адресе — вход возврата «по человеку» карточки студента. После итога —
 * выход `set` или `changed` с заметкой (туда, откуда пришёл); итоги подряд
 * (следующий студент в адресе) — карточка следующего.
 */
export const StudentOutcomeScreenDef = ScreenDef.define({
  name: 'studentOutcome',
  label: '🎯 Итог',
  description:
    'Итог студента по модулю: три итога по словарю («Пройден», «Пройден, но не освоен», «Не пройден»). Каждый итог — с подтверждением: студент получит сообщение. Заголовок «Итог» или «Сменить итог» (итог уже есть, он показан строкой «Сейчас»). Без права управлять потоком действий нет; зачисленному, не начавшему, итоги отключены с причиной домена; у ушедшего итоги скрыты. Запись должна быть из потока адреса.',
  hint: 'Поставь итог по модулю',
  params: v.strictObject({
    streamId: F.uuid('потока записи'),
    studentId: F.uuid('записи студента'),
    nextStudentId: v.optional(
      F.uuid(
        'записи следующего студента карточки; после итога открывается он (итоги подряд)',
      ),
    ),
    userId: v.optional(
      F.uuid(
        'человека — пришли из карточки «по человеку»: возврат в неё; нет — в карточку «по потоку»',
      ),
    ),
  }),
  reads: [GetStreamUcDef, GetStudentProgressUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    studentName: v.optional(
      v.pipe(
        v.string(),
        v.description('Имя студента; нет — профиль не найден'),
      ),
    ),
    state: v.pipe(
      v.picklist(STATES),
      v.description(
        'Положение записи: зачислен и не начал, учится, итог поставлен, ушёл',
      ),
    ),
    left: v.optional(
      v.pipe(
        v.picklist(LEFT_KINDS),
        v.description(
          'Как ушёл ушедший: self — покинул учёбу сам, stopped — перестал учиться; нет — прежняя запись без признака',
        ),
      ),
    ),
    current: v.optional(
      v.pipe(
        v.picklist(OUTCOMES),
        v.description('Поставленный итог; есть, когда запись завершена'),
      ),
    ),
    canManage: v.pipe(
      v.boolean(),
      v.description(
        'Человек управляет потоком: ментор потока или администратор',
      ),
    ),
  }),
  actions: {
    advanced: {
      label: '✅ Пройден',
      description:
        'Итог «пройден»; нужны права на поток и учащийся или завершённый студент. Студент получает сообщение; после — назад, откуда пришли, с заметкой; итоги подряд — карточка следующего студента.',
      hint: 'Студент прошёл модуль',
      uc: CompleteStudentUcDef,
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
      confirm: {
        label: 'Поставить итог «Пройден»?',
        description: OUTCOME_NOTICE,
      },
    },
    notAdvanced: {
      label: '🟡 Пройден, но не освоен',
      description:
        'Итог «пройден, но не освоен»; те же условия, что у «Пройден». Студент получает сообщение; после — назад, откуда пришли, с заметкой; итоги подряд — карточка следующего студента.',
      hint: 'Студент прошёл модуль, но не освоил его',
      uc: CompleteStudentUcDef,
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
      confirm: {
        label: 'Поставить итог «Пройден, но не освоен»?',
        description: OUTCOME_NOTICE,
      },
    },
    unfinished: {
      label: '❌ Не пройден',
      description:
        'Итог «не пройден»; те же условия, что у «Пройден». Студент получает сообщение; после — назад, откуда пришли, с заметкой; итоги подряд — карточка следующего студента.',
      hint: 'Студент не прошёл модуль',
      uc: CompleteStudentUcDef,
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
      confirm: {
        label: 'Поставить итог «Не пройден»?',
        description: OUTCOME_NOTICE,
      },
    },
    toStudent: {
      label: '⬅️ К студенту',
      description:
        'Возврат к карточке студента того входа, откуда пришли: «по потоку» или «по человеку».',
      hint: 'Вернуться к студенту',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
  },
  catches: [StudentErrors.NOT_COMPLETABLE, StudentErrors.NOT_FOUND],
  exits: {
    set: {
      label: '✅ Итог поставлен: {name} — модуль {words}.',
      description: 'Студент получит сообщение.',
      data: OutcomeNote,
    },
    changed: {
      label: '✅ Итог изменён: {name} — модуль {words}.',
      description: 'Студент получит сообщение.',
      data: OutcomeNote,
    },
  },
  examples: {
    studying: {
      label: 'Студент учится',
      description: 'Ментор потока: итога нет, три итога доступны.',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        studentName: NAME,
        state: 'studying',
        canManage: true,
      },
    },
    completed: {
      label: 'Итог уже есть',
      description:
        'Итог поставлен: заголовок «Сменить итог», «Сейчас: Пройден».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        studentName: NAME,
        state: 'completed',
        current: 'advanced',
        canManage: true,
      },
    },
    enrolled: {
      label: 'Студент ещё не начал',
      description: 'Зачислен, шагов нет: итоги отключены с причиной.',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        studentName: NAME,
        state: 'enrolled',
        canManage: true,
      },
    },
    left: {
      label: 'Студент покинул учёбу',
      description:
        'Студент ушёл сам: итоги скрыты, «итог не нужен», остаётся «К студенту».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        studentName: NAME,
        state: 'left',
        left: 'self',
        canManage: true,
      },
    },
    stopped: {
      label: 'Студент перестал учиться',
      description:
        'Записано «перестал учиться» (платформой по сроку без занятий или прежней записью ментора): итоги скрыты, «итог не нужен».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        studentName: NAME,
        state: 'left',
        left: 'stopped',
        canManage: true,
      },
    },
    leftUnknown: {
      label: 'Учёба закончилась',
      description:
        'Прежняя запись ухода без признака: итоги скрыты, «учёба в потоке закончилась».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        studentName: NAME,
        state: 'left',
        canManage: true,
      },
    },
    noName: {
      label: 'Без имени',
      description: 'Профиль студента не найден: вместо имени — «Студент».',
      params: { streamId: STREAM, studentId: RECORD },
      data: { streamTitle: TITLE, state: 'studying', canManage: true },
    },
    viewer: {
      label: 'Без прав',
      description:
        'Человек потоком не управляет: итоги скрыты, остаётся «К студенту».',
      params: { streamId: STREAM, studentId: RECORD },
      data: {
        streamTitle: TITLE,
        studentName: NAME,
        state: 'studying',
        canManage: false,
      },
    },
  },
});
