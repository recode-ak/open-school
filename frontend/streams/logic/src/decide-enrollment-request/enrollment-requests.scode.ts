import {
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { PageWindow, Visible } from '@o-scl/fe-app';
import {
  EnrollmentRequestScreenDef,
  EnrollmentRequestsScreenDef,
  ReturnRequestScreenDef,
  StreamCardScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';

type Screen = typeof EnrollmentRequestsScreenDef;

/** Строк на странице списка. */
const PAGE_SIZE = 8;

/**
 * Имя подавшего, когда профиля нет или он не прочитан: подпись строки списка
 * и имя в карточке дела заявки (`enrollment-request-task.pcode.ts`).
 */
export const NO_NAME = 'Студент';

/**
 * Код списка «Заявки»: ждущие заявки потока одним чтением
 * `ListEnrollmentRequestsUcDef` в порядке домена (давние первыми), экран их
 * не сортирует (DOM-18, D-72). Не-ментору чтение отказывает — экран закрыт
 * отказом домена. Имена — одно чтение `GetUsersByIdsUcDef` на показанную
 * страницу; профиля нет или чтение отказало — «Студент», экран открыт (ERR-07).
 * Подпись строки — имя, момент подачи — полем строки: «имя — день» собирает
 * вид по зоне беседы. Просьба ушедшего вернуться — строка с признаком
 * `return`, открывает экран просьбы (SC-5 п. 5), заявка — экран заявки. Номер страницы за концом — последняя; адрес первой
 * страницы без `page`.
 *
 * @see ./enrollment-requests.scode.test.ts
 */
export class EnrollmentRequestsScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    // Просьба вернуться — свой экран (сторис `decideReturnRequest`), заявка — свой.
    open: {
      done: ({ params, input, data }) =>
        (data.requests.find((row) => row.studentId === input.studentId)
          ?.return === true
          ? ReturnRequestScreenDef
          : EnrollmentRequestScreenDef
        ).at({
          streamId: params.streamId,
          studentId: input.studentId,
        }),
    },
    prev: {
      done: ({ params, data }) => this.listAt(params.streamId, data.page - 1),
    },
    next: {
      done: ({ params, data }) => this.listAt(params.streamId, data.page + 1),
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    open: ({ data }) => Visible.when(data.requests.length > 0),
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.page)),
    next: ({ data }) => Visible.when(PageWindow.hasNext(data.page, data.pages)),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const listed = await read(ListEnrollmentRequestsUcDef, {
      streamId: params.streamId,
    });
    if (!listed.ok) return listed;

    const all = listed.value.requests;
    const { rows, page, pages } = PageWindow.of(all, params.page, PAGE_SIZE);
    const users =
      rows.length === 0
        ? undefined
        : await read(GetUsersByIdsUcDef, {
            userIds: rows.map((request) => request.userId),
          });
    const names = new Map(
      users?.ok ? users.value.map((user) => [user.uuid, user.name]) : [],
    );
    return ok({
      streamTitle: stream.value.title,
      total: all.length,
      requests: rows.map((request) => ({
        studentId: request.studentId,
        label: names.get(request.userId) ?? NO_NAME,
        requestedAt: request.requestedAt,
        ...(request.return === undefined ? {} : { return: true }),
      })),
      page,
      pages,
    });
  }

  /** Страница списка; первая — адрес без `page`. */
  private listAt(streamId: string, page: number): Transition {
    return EnrollmentRequestsScreenDef.at({
      streamId,
      ...(page > 0 ? { page } : {}),
    });
  }
}
