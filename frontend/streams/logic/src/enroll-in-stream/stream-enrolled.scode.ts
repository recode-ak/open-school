import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { Silence, Visible } from '@o-scl/fe-app';
import { StreamCardScreenDef, StreamEnrolledScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { StreamsSubject } from '../shared/streams-subject';

type Enrolled = typeof StreamEnrolledScreenDef;

/**
 * Код «✅ Запись прошла»: адрес открывается по ссылке, из снимка беседы и руками у
 * любого. Поэтому данные собираются только по записи самого человека в этом
 * потоке (`getStudentInStream`). Запись в учёбе — название, дата и ссылка
 * школы в группу студентов (`getGroupInvite`: её отдают только при
 * основании); состояние `enrolled` или `active` задаёт запись, а не часы.
 * Заявка — только название и состояние, ссылка школы не читается. Прочее
 * (нет записи, отклонена, ушёл, завершил) — данных нет; молчит polis — отказ:
 * есть ли запись, неизвестно. Замолчал уже на ссылке — экран открыт: запись
 * подтверждена, не получен только вход в группу.
 *
 * @see ./stream-enrolled.scode.test.ts
 */
export class StreamEnrolledScreenCode extends ScreenCode<
  Enrolled,
  StreamsSubject
> {
  override readonly actions: Partial<ActionSteps<Enrolled, StreamsSubject>> = {
    toStudy: {
      done: () => StreamEnrolledScreenDef.exits.study.with(),
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
    mainMenu: {
      done: () => StreamEnrolledScreenDef.exits.mainMenu.with(),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Enrolled, StreamsSubject>
  > = {
    toStudy: ({ data }) =>
      Visible.when(
        data.enrolled !== undefined && data.enrolled.state !== 'requested',
      ),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Enrolled, StreamsSubject>): Promise<
    Result<DataOf<Enrolled>, DomainError>
  > {
    const subject = context.subject;
    if (subject === undefined) throw new Error('streamEnrolled без субъекта');

    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const own = await read(GetStudentInStreamUcDef, {
      streamId: params.streamId,
    });
    if (!own.ok && Silence.is(own.error)) return own;
    const record = own.ok ? own.value.student : undefined;
    if (record === undefined) return ok({});
    if (record.status === 'requested') {
      return ok({
        enrolled: { state: 'requested', title: stream.value.title },
      });
    }
    if (record.status !== 'enrolled' && record.status !== 'active') {
      return ok({});
    }

    const invite = await read(GetGroupInviteUcDef, {});
    const groupInviteUrl = invite.ok ? invite.value.inviteUrl : undefined;
    return ok({
      enrolled: {
        state: record.status,
        title: stream.value.title,
        startDate: stream.value.startDate,
        ...(stream.value.venue === undefined
          ? {}
          : { venue: stream.value.venue }),
        ...(groupInviteUrl === undefined ? {} : { groupInviteUrl }),
        ...(!invite.ok && Silence.is(invite.error)
          ? { groupSilent: true }
          : {}),
      },
    });
  }
}
