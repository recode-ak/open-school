import {
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import { Visible } from '@o-scl/fe-app';
import {
  type EnrollmentRequestTaskPlugDef,
  REQUEST_QUESTIONNAIRE_TEXTS,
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
 * Код заявки в идущий поток в «Моих задачах»: `refs` задачи — по схеме вида
 * заявки; заявка в списке ждущих потока (`listEnrollmentRequests` — чтение
 * ментора, то же, что у экрана заявки) — показ: поток и заявка, название
 * потока (`getStream`), имя подавшего (одно `getUsersByIds`; нет профиля или
 * отказ — «Студент», как у списка заявок); о ком — подавший, с какого
 * момента — подача. Дела нет — `refs` не по схеме, заявки нет в списке
 * (решена), отказ списка `ACCESS_DENIED` (не ментор — дело не ему),
 * `UNAUTHORIZED` (исполнитель без аккаунта — гость) или
 * `StreamErrors.NOT_FOUND`; прочий отказ списка и отказ `getStream` (поток
 * уже прочитан списком) — бросок: экран задач отказывает целиком. Решения —
 * поток и заявка показа, у «Отклонить» — причина из поля. Анкета подавшего
 * (`getRequestQuestionnaire` — право ментора у желаний) — сведения рядом с
 * делом, только на экране: есть — строка «📝 Анкета курса заполнена» и
 * переход «📝 Анкета» на ответы; нет или любой отказ чтения — карточка без
 * них (отказ сведений — не «дела нет» и не дефект, D-OS-19). На уведомлении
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
      throw new Error(`enrollmentRequestTask: отказ чтения заявок ${code}`);
    }
    const request = requests.value.requests.find(
      (one) => one.studentId === studentId,
    );
    if (request === undefined) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw new Error(
        `enrollmentRequestTask: отказ чтения потока ${stream.error.code}`,
      );
    }
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const user = users.ok
      ? users.value.find((one) => one.uuid === userId)
      : undefined;
    const questionnaire =
      host === 'screen' &&
      (await this.questionnaireOf(read, studentId)) !== undefined;
    return {
      data: {
        streamId,
        studentId,
        name: user?.name ?? NO_NAME,
        streamTitle: stream.value.title,
        questionnaire,
        questionnaireLine: questionnaire
          ? REQUEST_QUESTIONNAIRE_TEXTS.line
          : '',
      },
      take: { who: userId, since: request.requestedAt },
    };
  }

  /** Анкета подавшего; не заполнял или любой отказ чтения — нет. */
  private async questionnaireOf(
    read: PlugLoadContext<Plug>['read'],
    studentId: string,
  ) {
    const answers = await read(GetRequestQuestionnaireUcDef, { studentId });
    return answers.ok ? answers.value.questionnaire : undefined;
  }
}
