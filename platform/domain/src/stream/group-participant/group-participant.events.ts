import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * События участника группы студентов школы. `joinRequested` —
 * заявка ждёт решения; `joinRequestLingered` — ждёт дольше срока, один раз;
 * `joinApproved`/`joinDeclined` — решение принято;
 * `outsiderJoined` — человек вошёл в группу без основания;
 * `outsiderExcluded` — его вывели из группы; `outsiderKept` — его оставили
 * решением организатора; `outsiderLeft` — он сам вышел из группы, о нём ещё
 * не решали.
 */
export const GroupParticipantEvents = EventDef.define(
  'stream.group-participant',
  {
    joinRequested: {
      label: 'Заявка на вход в группу студентов',
      description:
        'Человек подал заявку на вход в группу студентов школы; оснований у него нет, решает организатор.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
        userId: F.uuid('пользователя'),
      }),
    },
    joinRequestLingered: {
      label: 'Заявка в группу ждёт дольше срока',
      description:
        'Заявка без основания ждёт решения организатора дольше срока; подавшему бот пишет, что она не потерялась. Один раз на заявку. Организаторам напоминает утренняя сводка «Моих задач», не это событие.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
        userId: F.uuid('подавшего заявку'),
      }),
    },
    joinApproved: {
      label: 'Заявка на вход одобрена',
      description:
        'Заявка одобрена: сама по основанию (`basis`) или решением организатора (`organizer`); подавшему бот пишет, только если в событии есть `userId`.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
        by: F.picklist(['basis', 'organizer'], 'основания одобрения заявки'),
        userId: v.optional(
          F.uuid(
            'кому сообщить о решении организатора; поля нет при одобрении по основанию (`basis`) и при повторной заявке, одобренной по основанию, даже если прежде её принял организатор (`by` — `organizer`)',
          ),
        ),
      }),
    },
    joinDeclined: {
      label: 'Заявка на вход отклонена',
      description:
        'Организатор школы отклонил заявку на вход в группу; подавшему бот пишет об отказе.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
        userId: F.uuid('подавшего заявку'),
        note: v.optional(F.string('Слово организатора, как он его ввёл')),
      }),
    },
    outsiderJoined: {
      label: 'Посторонний в группе студентов',
      description:
        'В группу студентов школы вступил человек, у которого нет основания в ней состоять.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
        userId: F.uuid('пользователя'),
      }),
    },
    outsiderExcluded: {
      label: 'Посторонний исключён из группы студентов',
      description:
        'Человека без основания вывели из группы студентов школы; исключённому бот пишет, почему и как вернуться.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
        userId: F.uuid('исключённого'),
        note: v.optional(F.string('Слово организатора, как он его ввёл')),
      }),
    },
    outsiderKept: {
      label: 'Участник без основания оставлен в группе студентов',
      description:
        'Организатор школы решил оставить в группе студентов человека без основания: решение организатора — его основание.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
      }),
    },
    outsiderLeft: {
      label: 'Участник без основания вышел из группы студентов',
      description:
        'Человек, о котором организаторы ещё не решили, сам вышел из группы студентов школы: решать по нему больше нечего.',
      payload: v.object({
        participantId: F.uuid('участника группы'),
        userId: F.uuid('пользователя'),
      }),
    },
  },
);
