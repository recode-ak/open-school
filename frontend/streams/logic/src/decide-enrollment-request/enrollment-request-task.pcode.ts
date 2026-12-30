import {
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import { People, ServiceSilent, Silence, Visible } from '@o-scl/fe-app';
import {
  type EnrollmentRequestTaskPlugDef,
  RequestQuestionnaireScreenDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  type PlugAvailabilityFns,
  PlugCode,
  type PlugCommands,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { NO_NAME } from './enrollment-requests.scode';

type Plug = typeof EnrollmentRequestTaskPlugDef;

/**
 * Код заявки в идущий поток в «На мне»: `refs` задачи — по схеме вида
 * заявки; заявка в списке ждущих потока (`listEnrollmentRequests` — чтение
 * ментора, то же, что у экрана заявки) — показ: поток и заявка, название
 * потока (`getStream`), имя подавшего (одно `getUsersByIds`; нет профиля или
 * отказ — «Студент», как у списка заявок); о ком — подавший, с какого
 * момента — подача. Задачи нет — `refs` не по схеме, заявки нет в списке
 * (решена), отказ списка `ACCESS_DENIED` (не ментор — задача не ему),
 * `UNAUTHORIZED` (исполнитель без аккаунта — гость) или
 * `StreamErrors.NOT_FOUND`; прочий отказ списка и отказ `getStream` (поток
 * уже прочитан списком) — бросок: экран задач отказывает целиком. Решения —
 * поток и заявка показа, у «Отклонить» — причина из поля. Анкета подавшего
 * (`getRequestQuestionnaire` желаний) — сведения рядом с
 * задачей, только на экране: есть — строка «📝 Анкета курса заполнена» и
 * переход «📝 Анкета» на ответы; ответы стёр — строка об этом без перехода; нет или отказ чтения — карточка без
 * них (отказ сведений — не «задачи нет» и не дефект, D-OS-19), молчит сервис —
 * бросок. На уведомлении
 * анкета не читается: строка и варианты ему не нужны.
 *
 * @see ./enrollment-request-task.pcode.test.ts
 */
export class EnrollmentRequestTaskPlugCode extends PlugCode<Plug> {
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

  override readonly go: Partial<PlugGoes<Plug>> = {
    questionnaire: ({ data }) =>
      RequestQuestionnaireScreenDef.at({ studentId: data.studentId }),
  };

  override readonly availability: Partial<PlugAvailabilityFns<Plug>> = {
    questionnaire: ({ data }) => Visible.when(data.questionnaire),
  };

  override async load({
    host,
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.enrollmentRequest, given.refs);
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
        'enrollmentRequestTask: отказ чтения заявок',
      );
    }
    const request = requests.value.requests.find(
      (one) => one.studentId === studentId,
    );
    if (request === undefined) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw ServiceSilent.faultOf(
        stream.error,
        'enrollmentRequestTask: отказ чтения потока',
      );
    }
    const people = await People.readOrNone(read, [userId]);
    const found =
      host === 'screen'
        ? await this.questionnaireOf(read, studentId)
        : undefined;
    const isErased = found?.erasedAt !== undefined;
    return {
      data: {
        streamId,
        studentId,
        name: people.nameOf(userId) ?? NO_NAME,
        streamTitle: stream.value.title,
        questionnaire: found !== undefined && !isErased,
        questionnaireErased: isErased,
      },
      take: { who: userId, since: request.requestedAt },
    };
  }

  /** Анкета подавшего; не заполнял или отказ чтения — нет, сервис молчит — бросок. */
  private async questionnaireOf(
    read: PlugLoadContext<Plug>['read'],
    studentId: string,
  ) {
    const answers = await read(GetRequestQuestionnaireUcDef, { studentId });
    if (answers.ok) return answers.value.questionnaire;
    if (!Silence.is(answers.error)) return undefined;
    throw ServiceSilent.faultOf(
      answers.error,
      'enrollmentRequestTask: отказ чтения анкеты',
    );
  }
}
