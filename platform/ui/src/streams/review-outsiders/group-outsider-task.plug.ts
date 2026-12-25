import {
  ExcludeOutsiderUcDef,
  GetGroupOutsiderUcDef,
  GroupParticipantErrors,
  KeepOutsiderUcDef,
  STREAM_TASK_KINDS,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, fieldSkip, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import {
  GROUP_EXCLUDE_NOTE,
  GROUP_EXCLUDE_SKIP,
  GROUP_OUTSIDER_CONFIRM,
  GROUP_OUTSIDER_NOTES,
} from '../shared/student-group-data';
import { GroupOutsidersScreenDef } from './group-outsiders.screen';

/**
 * Заметки «решать уже не нужно» обоих решений об участнике — по коду отказа
 * домена, те же, что у экрана «Участники без основания».
 */
const ALREADY_DECIDED = [
  {
    error: GroupParticipantErrors.NOT_OUTSIDER,
    note: GROUP_OUTSIDER_NOTES.notOutsider,
  },
  {
    error: GroupParticipantErrors.HAS_BASIS,
    note: GROUP_OUTSIDER_NOTES.hasBasis,
  },
  {
    error: GroupParticipantErrors.NOT_FOUND,
    note: GROUP_OUTSIDER_NOTES.notFound,
  },
];

/**
 * Вклад потоков в «Мои задачи» (место «вид задачи», ключ — вид задачи
 * участника без основания): участник группы студентов, вошедший без
 * основания, ждёт решения организатора. «Исключить» — шагом необязательного
 * слова организатора, «Оставить» — с подтверждением; заметки — те же, что у
 * экрана «Участники без основания» (`GROUP_OUTSIDER_NOTES`). «📋 Весь
 * список» — переход на этот экран: другого входа в него нет.
 */
export const GroupOutsiderTaskPlugDef = PlugDef.define({
  name: 'groupOutsiderTask',
  label: 'Участник без основания',
  description:
    'Задача «Моих задач»: участник группы студентов без основания ждёт решения организатора — исключить или оставить.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.groupOutsider,
  reads: [GetGroupOutsiderUcDef, GetUsersByIdsUcDef],
  data: v.object({
    participantId: F.uuid('участника группы — адрес решения'),
    name: v.pipe(
      v.string(),
      v.description(
        'Имя участника для заметки итога; профиля нет — «без имени»',
      ),
    ),
  }),
  texts: {
    title: '🚪 Участник без основания',
    lines: [
      'Вошёл в группу студентов школы, но не учится в потоке и не работает в школе.',
    ],
    notice: 'в группе студентов участник без основания: {name}',
  },
  variants: {
    exclude: {
      label: '🚪 Исключить',
      description: `Исключает участника из группы студентов: бот пишет ему причину и слово организатора, если оно есть; подтверждение — шаг слова, кнопка «${GROUP_EXCLUDE_SKIP}» пропускает слово и исключает; на месте карточки — следующая задача с заметкой итога.`,
      hint: 'Вывести из группы — бот напишет ему почему',
      effect: 'бот выведет из группы и напишет почему и как вернуться',
      uc: ExcludeOutsiderUcDef,
      fields: [
        {
          name: 'note',
          meaning: GROUP_EXCLUDE_NOTE,
          show: [fieldSkip(GROUP_EXCLUDE_SKIP)],
        },
      ],
      done: GROUP_OUTSIDER_NOTES.excluded,
      catches: ALREADY_DECIDED,
    },
    keep: {
      label: '✅ Оставить',
      description:
        'Оставляет участника в группе студентов: решение организатора — его основание; на месте карточки — следующая задача с заметкой итога.',
      hint: 'Оставить человека в группе студентов',
      effect: 'больше не спрошу',
      uc: KeepOutsiderUcDef,
      confirm: GROUP_OUTSIDER_CONFIRM.keep,
      done: GROUP_OUTSIDER_NOTES.kept,
      catches: ALREADY_DECIDED,
    },
    list: {
      label: '📋 Весь список',
      description:
        'Открывает экран «Участники без основания» — всех, кто в группе студентов без основания, одним списком.',
      hint: 'Посмотреть всех без основания сразу',
      effect: 'откроется список всех, кто в группе без основания',
      // Переход в свой модуль — на экран `start` сторис `reviewOutsiders`.
      to: (): readonly AnyScreenDef[] => [GroupOutsidersScreenDef],
    },
  },
});
