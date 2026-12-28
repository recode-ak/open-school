import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { People, ServiceSilent, Silence } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import type { ReturnRequestTaskPlugDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugCommands,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { NO_NAME } from '../decide-enrollment-request/enrollment-requests.scode';
import { ReturnLeft } from '../shared/return-left';

type Plug = typeof ReturnRequestTaskPlugDef;

/**
 * Код просьбы ушедшего вернуться в «Моих задачах»: `refs` — по схеме вида
 * просьбы; просьба в списке ждущих потока (`listEnrollmentRequests` — чтение
 * ментора, там же день ухода и прошлый отказ) — показ: название потока
 * (`getStream`), имя (одно `getUsersByIds`; нет профиля или отказ —
 * «Студент»), как ушёл и прогресс (`getStudentProgress`; отказ — без
 * прогресса, уход нейтрально — `ReturnLeft`). Дни — коротко по зоне места:
 * она есть только на экране, на уведомлении строк с днями нет. О ком —
 * попросившийся, с какого момента — подача просьбы. Задачи нет — `refs` не по
 * схеме, просьбы нет в списке (решена; заявка с тем же id — не просьба),
 * отказ списка `ACCESS_DENIED`, `UNAUTHORIZED` или `StreamErrors.NOT_FOUND`;
 * прочий отказ списка, отказ `getStream` и молчание сервиса на прогрессе —
 * бросок. Решения — поток и запись показа, у «Отклонить» — причина из поля.
 *
 * @see ./return-request-task.pcode.test.ts
 */
export class ReturnRequestTaskPlugCode extends PlugCode<Plug> {
  override readonly commands: PlugCommands<Plug> = {
    approve: ({ data }) => ({
      streamId: data.streamId,
      studentId: data.studentId,
    }),
    decline: ({ data, input }) => ({
      streamId: data.streamId,
      studentId: data.studentId,
      reason: input.reason,
    }),
  };

  override async load({
    given,
    read,
    context,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.returnRequest, given.refs);
    if (!refs.success) return undefined;
    const { streamId, studentId, userId } = refs.output;
    const requests = await read(ListEnrollmentRequestsUcDef, { streamId });
    if (!requests.ok) {
      const { code } = requests.error;
      if (
        code === CoreErrors.ACCESS_DENIED.code ||
        code === CoreErrors.UNAUTHORIZED.code ||
        code === StreamErrors.NOT_FOUND.code
      ) {
        return undefined;
      }
      throw ServiceSilent.faultOf(
        requests.error,
        'returnRequestTask: отказ чтения заявок',
      );
    }
    const request = requests.value.requests.find(
      (one) => one.studentId === studentId,
    );
    if (request?.return === undefined) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw ServiceSilent.faultOf(
        stream.error,
        'returnRequestTask: отказ чтения потока',
      );
    }
    const people = await People.readOrNone(read, [userId]);
    const progress = await read(GetStudentProgressUcDef, { studentId });
    if (!progress.ok && Silence.is(progress.error)) {
      throw ServiceSilent.faultOf(
        progress.error,
        'returnRequestTask: отказ чтения прогресса',
      );
    }
    const left = ReturnLeft.of(progress);
    // Контекст личности есть только у экрана: на уведомлении строк с днями нет.
    const zone =
      context === undefined ? undefined : LocalZone.of(context.timeZone);
    const { leftAt, lastDecline } = request.return;
    return {
      data: {
        streamId,
        studentId,
        name: people.nameOf(userId) ?? NO_NAME,
        streamTitle: stream.value.title,
        ...(zone === undefined
          ? {}
          : { left: { how: left.how, day: zone.formatShortDate(leftAt) } }),
        ...(zone === undefined || lastDecline === undefined
          ? {}
          : {
              lastDecline: {
                day: zone.formatShortDate(lastDecline.at),
                reason: lastDecline.reason,
              },
            }),
        ...(left.progress === undefined ? {} : { progress: left.progress }),
      },
      take: { who: userId, since: request.requestedAt },
    };
  }
}
