import {
  GetModulePlaceUcDef,
  GetModuleUcDef,
} from '@o-scl/domain/course/contract';
import {
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  SetNextPreferenceUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';
import { StreamNextChosenScreenDef } from './stream-next-chosen.screen';
import { STREAM_NEXT_TEXTS, StreamNextFields } from './stream-next-data';

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';
const TITLE = 'Fullstack JavaScript — осень';
const NEXT_TITLE = 'React и SPA';
const REMOVAL_DAY = '2026-12-11';

/**
 * «Что дальше?»: выпускник решает, оставаться ли в группе студентов после
 * потока. Исход записи и выбор — из `GetStudentInStreamUcDef`, название —
 * и день удаления темы — из `GetStreamUcDef`, следующий модуль курса — из
 * `GetModulePlaceUcDef` и `GetModuleUcDef` (только у прошедшего). Ссылки в
 * группу нет: выпускник в ней с записи, вышел — ссылку даст ментор.
 * Доступность действий экран из статуса не выводит, её несут флаги данных
 * (D-72). Выбор ведёт на итог `streamNextChosen`: что
 * записано и что дальше; отказ домена — экран остаётся и перечитывает себя.
 *
 * @see ../../../../../frontend/streams/logic/src/choose-next/stream-next.scode.test.ts
 */
export const StreamNextScreenDef = ScreenDef.define({
  name: 'streamNext',
  label: '🤔 Что дальше?',
  description:
    'Выбор выпускника после потока: учиться дальше, повторить модуль или пока не решать; показывает исход записи и текущий выбор.',
  hint: 'Остаться в группе студентов или уйти — реши сам',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [
    GetStreamUcDef,
    GetStudentInStreamUcDef,
    GetModulePlaceUcDef,
    GetModuleUcDef,
  ],
  data: v.object(StreamNextFields),
  actions: {
    wantsNext: {
      label: '🎯 Хочу учиться дальше',
      description:
        'Записывает выбор «учиться дальше» — появится желание следующего модуля курса и приглашение при открытии набора; доступно только при итоге «пройден».',
      hint: 'Приглашение на следующий модуль курса — останешься в группе студентов',
      uc: SetNextPreferenceUcDef,
      to: (): readonly AnyScreenDef[] => [StreamNextChosenScreenDef],
    },
    wantsRepeat: {
      label: '🔁 Хочу повторить',
      description:
        'Записывает выбор «повторить модуль» — появится желание этого модуля и приглашение при открытии набора; доступно после любого исхода завершённой записи.',
      hint: 'Приглашение в следующий поток этого модуля — останешься в группе студентов',
      uc: SetNextPreferenceUcDef,
      to: (): readonly AnyScreenDef[] => [StreamNextChosenScreenDef],
    },
    undecided: {
      label: '🤔 Пока не решил',
      description:
        'Записывает выбор «пока не решил» — желание прошлого выбора отменяется; доступно после любого исхода завершённой записи.',
      hint: 'Останешься в группе, пока жива тема потока; приглашений не будет',
      uc: SetNextPreferenceUcDef,
      to: (): readonly AnyScreenDef[] => [StreamNextChosenScreenDef],
    },
    toStream: {
      label: 'К потоку',
      description: 'Возврат в карточку потока.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  catches: [StudentErrors.NOT_COMPLETED, StudentErrors.NEXT_NOT_ALLOWED],
  examples: {
    advanced: {
      label: 'Прошёл, выбора не делал',
      description:
        'Завершённая запись с пройденным модулем: доступны все три выбора.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choiceNoteLabel: STREAM_NEXT_TEXTS.advanced,
        nextModuleTitle: NEXT_TITLE,
        topicRemovalDay: REMOVAL_DAY,
        preferenceLabel: STREAM_NEXT_TEXTS.preference.undecided,
        canChooseNext: true,
        canChooseRepeat: true,
      },
    },
    lastModule: {
      label: 'Прошёл последний модуль курса',
      description:
        'Модуль последний в курсе: у «дальше» — «курс пройден», приглашать некуда.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choiceNoteLabel: STREAM_NEXT_TEXTS.advanced,
        isLastModule: true,
        topicRemovalDay: REMOVAL_DAY,
        preferenceLabel: STREAM_NEXT_TEXTS.preference.undecided,
        canChooseNext: true,
        canChooseRepeat: true,
      },
    },
    advancedChosen: {
      label: 'Прошёл, выбор сделан',
      description:
        'Выбор «повторить» записан: строка «Твой выбор» его называет.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choiceNoteLabel: STREAM_NEXT_TEXTS.advanced,
        nextModuleTitle: NEXT_TITLE,
        topicRemovalDay: REMOVAL_DAY,
        preferenceLabel: STREAM_NEXT_TEXTS.preference.wants_repeat,
        canChooseNext: true,
        canChooseRepeat: true,
      },
    },
    notAdvanced: {
      label: 'Пройден, но не освоен',
      description:
        'Завершённая запись с итогом «пройден, но не освоен»: «дальше» отключено с причиной, «повторить» и «пока не решил» доступны.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choiceNoteLabel: STREAM_NEXT_TEXTS.notAdvanced,
        topicRemovalDay: REMOVAL_DAY,
        preferenceLabel: STREAM_NEXT_TEXTS.preference.undecided,
        canChooseNext: false,
        canChooseRepeat: true,
      },
    },
    unfinished: {
      label: 'Не пройден',
      description:
        'Завершённая запись с итогом «не пройден»: «дальше» отключено с причиной, «повторить» и «пока не решил» доступны.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choiceNoteLabel: STREAM_NEXT_TEXTS.unfinished,
        topicRemovalDay: REMOVAL_DAY,
        preferenceLabel: STREAM_NEXT_TEXTS.preference.undecided,
        canChooseNext: false,
        canChooseRepeat: true,
      },
    },
    studying: {
      label: 'Ещё учится',
      description:
        'Запись не завершена: строка-причина, из действий — только «К потоку».',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        noteLabel: STREAM_NEXT_TEXTS.studying,
        canChooseNext: false,
        canChooseRepeat: false,
      },
    },
    abandoned: {
      label: 'Ушёл из потока',
      description: 'Человек больше не учится в потоке: выбирать нечего.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        noteLabel: STREAM_NEXT_TEXTS.left,
        canChooseNext: false,
        canChooseRepeat: false,
      },
    },
    notEnrolled: {
      label: 'Записи нет',
      description:
        'Адрес открыл человек без записи в этом потоке: выбирать нечего.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        noteLabel: STREAM_NEXT_TEXTS.nobody,
        canChooseNext: false,
        canChooseRepeat: false,
      },
    },
  },
});
