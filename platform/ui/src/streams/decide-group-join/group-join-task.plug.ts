import {
  ApproveJoinRequestUcDef,
  DeclineJoinRequestUcDef,
  GetGroupJoinRequestUcDef,
  GroupParticipantErrors,
  STREAM_TASK_KINDS,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { fieldSkip, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { REQUEST_DECIDED_NOTES } from '../shared/request-decided-data';
import {
  GROUP_DECLINE_NOTE,
  GROUP_DECLINE_SKIP,
  GROUP_REQUEST_TEXTS,
} from '../shared/student-group-data';

/** Заметки «уже решено» обоих решений по заявке: по коду отказа домена. */
const ALREADY_DECIDED = [
  {
    error: GroupParticipantErrors.REQUEST_NOT_PENDING,
    note: REQUEST_DECIDED_NOTES.decided,
  },
  {
    error: GroupParticipantErrors.NOT_FOUND,
    note: REQUEST_DECIDED_NOTES.gone,
  },
];

/**
 * Вклад потоков в «Мои задачи» (место «вид задачи», ключ — вид задачи заявки в
 * группу студентов): заявка, которая ждёт решения организатора. «Принять» —
 * без подтверждения, «Отклонить» — шагом необязательного слова организатора;
 * заметки — итог с именем подавшего и «уже решено» по коду отказа (исход
 * чужого решения заметке не виден).
 */
export const GroupJoinTaskPlugDef = PlugDef.define({
  name: 'groupJoinTask',
  label: 'Заявка в группу студентов',
  description:
    'Задача «Моих задач»: заявка в группу студентов ждёт решения организатора — принять или отклонить.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.groupJoinRequest,
  reads: [GetGroupJoinRequestUcDef, GetUsersByIdsUcDef],
  data: v.object({
    participantId: F.uuid('участника группы — адрес решения'),
    name: v.pipe(
      v.string(),
      v.description(
        'Имя подавшего для заметки итога; профиля нет — «без имени»',
      ),
    ),
  }),
  texts: {
    title: GROUP_REQUEST_TEXTS.head,
    lines: [
      'Просится в группу студентов школы, но не учится в потоке и не работает в школе.',
    ],
    notice: '{name} просится в группу студентов',
  },
  variants: {
    approve: {
      label: '✅ Принять заявку',
      description:
        'Принимает заявку: человека пускают в группу студентов; на месте карточки — следующая задача с заметкой итога.',
      hint: 'Пустить в группу студентов школы',
      effect: 'войдёт в группу студентов и получит сообщение',
      uc: ApproveJoinRequestUcDef,
      done: '✅ Заявка принята: {name} в группе студентов.',
      catches: ALREADY_DECIDED,
    },
    decline: {
      label: '❌ Отклонить заявку',
      description: `Отклоняет заявку: человека в группу не пускают, бот пишет ему причину и слово организатора, если оно есть; подтверждение — шаг слова, кнопка «${GROUP_DECLINE_SKIP}» пропускает слово и отклоняет; на месте карточки — следующая задача с заметкой итога.`,
      hint: 'Отказать — бот напишет ему причину',
      effect: 'в группу не войдёт, получит сообщение с причиной',
      uc: DeclineJoinRequestUcDef,
      fields: [
        {
          name: 'note',
          meaning: GROUP_DECLINE_NOTE,
          show: [fieldSkip(GROUP_DECLINE_SKIP)],
        },
      ],
      done: '❌ Заявка отклонена: {name}.',
      catches: ALREADY_DECIDED,
    },
  },
});
