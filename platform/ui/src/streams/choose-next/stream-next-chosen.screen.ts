import {
  GetModulePlaceUcDef,
  GetModuleUcDef,
} from '@o-scl/domain/course/contract';
import {
  GetStreamUcDef,
  GetStudentInStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';
import { StreamNextChosenFields } from './stream-next-data';

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';
const TITLE = 'Fullstack JavaScript — осень';

/**
 * Итог выбора «Что дальше?»: какой выбор записан и что из него следует. Сюда
 * ведёт любой из трёх выборов, чтобы человек видел результат нажатия. Ссылки
 * в группу нет: выпускник в ней с записи, вышел — ссылку даст ментор. Назад, в уже
 * сделанный выбор, экран не ведёт: «Назад» — это «📋 К потоку» (пометка `back`,
 * принцип «Назад», `docs/product/path-principles.md`), передумать можно с
 * карточки потока.
 *
 * @see ../../../../../frontend/streams/logic/src/choose-next/stream-next-chosen.scode.test.ts
 */
export const StreamNextChosenScreenDef = ScreenDef.define({
  name: 'streamNextChosen',
  label: '✅ Выбор записан',
  description:
    'Итог выбора выпускника после потока: записанный выбор и что из него следует — приглашение на следующий модуль или на повтор, срок в группе у «пока не решил». Выбор и исход — своей записи (`GetStudentInStreamUcDef`): без записанного выбора — только строка «выбор не найден».',
  hint: 'Что записано и что будет дальше',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [
    GetStreamUcDef,
    GetStudentInStreamUcDef,
    GetModulePlaceUcDef,
    GetModuleUcDef,
  ],
  data: v.object(StreamNextChosenFields),
  actions: {
    toStream: {
      label: '📋 К потоку',
      description:
        'Карточка потока: там же можно передумать — «🤔 Что дальше?».',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
      back: true,
    },
  },
  examples: {
    next: {
      label: 'Учиться дальше',
      description:
        '«Хочу учиться дальше»: приглашение на следующий модуль курса.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choice: {
          preference: 'wants_next',
          nextModuleTitle: 'React и SPA',
        },
      },
    },
    lastModule: {
      label: 'Дальше — курс пройден',
      description:
        '«Хочу учиться дальше» после последнего модуля курса: приглашать некуда, новый курс — в каталоге.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choice: {
          preference: 'wants_next',
          isLastModule: true,
        },
      },
    },
    repeat: {
      label: 'Повторить',
      description: '«Хочу повторить»: приглашение на этот модуль.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choice: { preference: 'wants_repeat' },
      },
    },
    undecided: {
      label: 'Пока не решил',
      description:
        '«Пока не решил»: в группе до удаления темы потока, приглашений нет.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        choice: { preference: 'undecided', topicRemovalDay: '2026-12-11' },
      },
    },
    noChoice: {
      label: 'Выбора нет',
      description:
        'Адрес открыл не выпускник или выбор не записан: строка «выбор не найден» и «К потоку».',
      params: { streamId: STREAM },
      data: { streamTitle: TITLE },
    },
  },
});
