import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { LocalZone } from '@o-scl/kernel';
import { type PauseReportedNotificationDef, ProfileScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof PauseReportedNotificationDef;
type Payload = NotificationPayloadOf<Note>;
type Data = NotificationDataOf<Note>;

/** Со 2-й паузы в потоке и со 2-го продления — совет связаться (SC-6). */
const ADVICE_FROM = 2;

/**
 * Код `pauseReported`: вид первой строки — по `told` и прошлой паузе простоя
 * (сдвиг сообщённого дня — «продлена» или «изменена»), совет связаться — со
 * 2-й паузы или 2-го продления; «дело закрыто» и прежняя дата записи — из
 * payload. Имя, поток и простой — от имени ментора; даты и счёт из простоя
 * — только пока пауза та же (`pause.current.lastDay` — день события):
 * позанимался или продлил до доставки — их нет, продление придёт своим
 * сообщением; запись «перестал учиться» после паузы (`recordDay`) — только
 * если сообщение ментору о записи по прогнозу домена падает на день его дела
 * (`lapse.mentorAt` = `mentorLearnsAt`: время без занятий уже дошло до
 * срока) — тогда в этот день придёт сообщение, а не дело. Моменты — днём
 * школы, зона — при сборке: у уведомления зоны получателя нет. Отказ чтения — поля нет, сообщение уходит. Ссылка —
 * профиль студента.
 *
 * @see ./pause-reported.ncode.test.ts
 */
export class PauseReportedNotificationCode extends NotificationCode<Note> {
  private readonly zone: LocalZone;

  constructor(schoolTimeZone: string) {
    super();
    this.zone = LocalZone.of(schoolTimeZone);
  }

  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, studentId, userId } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const idle = await read(GetStudentIdleUcDef, { streamId, studentId });
    const studentName = users.ok
      ? users.value.find((user) => user.uuid === userId)?.name
      : undefined;
    const fresh =
      idle.ok && idle.value.pause.current?.lastDay === payload.lastDay
        ? idle.value
        : undefined;
    const data: Data = {
      ...(studentName === undefined ? {} : { studentName }),
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      ...PauseReportedNotificationCode.firstLine(payload),
      lastDay: payload.lastDay,
      advice:
        payload.number >= ADVICE_FROM || payload.extensions >= ADVICE_FROM,
      ...(fresh?.mentorLearnsAt === undefined
        ? {}
        : { caseDay: this.zone.dayOf(fresh.mentorLearnsAt) }),
      ...(fresh?.lapse !== undefined &&
      fresh.lapse.mentorAt === fresh.mentorLearnsAt
        ? { recordDay: this.zone.dayOf(fresh.lapse.recordAt) }
        : {}),
      ...(payload.idleNoticedAt === undefined ? {} : { idleClosed: true }),
      ...(payload.recordWasAt === undefined
        ? {}
        : { record: { wasDay: this.zone.dayOf(payload.recordWasAt) } }),
      ...(fresh !== undefined &&
      (payload.told === 'moved' || payload.number >= ADVICE_FROM)
        ? {
            pauses: {
              count: fresh.pause.count,
              days: fresh.pause.days,
              term: fresh.pause.termDays,
            },
          }
        : {}),
    };
    return ok(data);
  }

  override links(_data: unknown, payload: Payload): readonly Address[] {
    return [ProfileScreenDef.at({ userId: payload.userId })];
  }

  /**
   * Вид первой строки и прежний день: сдвиг сообщённого — позже «продлена»,
   * раньше «изменена» (дни `ГГГГ-ММ-ДД` сравниваются строкой); первое
   * сообщение после прошлой паузы простоя — «снова на паузе».
   */
  private static firstLine(payload: Payload): Pick<Data, 'kind' | 'wasDay'> {
    const { told, toldLastDay, previousLastDay, lastDay } = payload;
    if (told === 'moved' && toldLastDay !== undefined) {
      return {
        kind: lastDay > toldLastDay ? 'extended' : 'changed',
        wasDay: toldLastDay,
      };
    }
    return previousLastDay === undefined
      ? { kind: 'paused' }
      : { kind: 'again', wasDay: previousLastDay };
  }
}
