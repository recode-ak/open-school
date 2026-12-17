import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { AbandonDetailsVo } from '../../student/student.state';
import { StreamArDef } from '../stream.ar';
import { StreamState } from '../stream.state';

const { entries } = StreamState;

/**
 * Адресаты уведомления об уходе студента — массив объектов для получателей
 * `from: 'query'` в `dmg-ui`; поле адресата — по сообщению (`fields`
 * уведомления); пустой ответ — сообщать некому.
 *
 * @see AbandonmentRecipientsDqs
 */
export const ListAbandonmentRecipientsUcDef = UseCaseDef.define({
  name: 'listAbandonmentRecipients',
  label: 'Кого известить об уходе студента',
  description:
    'Адресаты уведомления об уходе студента: ментор потока, если студент ушёл сам; сам студент и ментор потока, если платформа записала «перестал учиться» по сроку без занятий; в остальных случаях — пусто.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    streamId: F.uuid('потока'),
    userId: F.uuid('пользователя'),
    who: AbandonDetailsVo.entries.who,
    cause: AbandonDetailsVo.entries.cause,
  }),
  output: v.pipe(
    v.array(
      v.object({
        mentorId: v.pipe(
          v.optional(entries.mentorId),
          v.description(
            'Ментор потока, которому сообщают, что студент ушёл сам',
          ),
        ),
        userId: v.pipe(
          v.optional(F.uuid('пользователя')),
          v.description(
            'Студент, которому сообщают о записи «перестал учиться»',
          ),
        ),
        lapseMentorId: v.pipe(
          v.optional(entries.mentorId),
          v.description(
            'Ментор потока, которому сообщают о записи «перестал учиться»',
          ),
        ),
      }),
    ),
    v.description('Адресаты уведомления об уходе; сообщать некому — пусто'),
  ),
  errors: [],
});
