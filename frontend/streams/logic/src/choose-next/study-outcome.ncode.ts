import { GetModulePlaceUcDef } from '@o-scl/domain/course/contract';
import { REVIEW_WINDOW_DAYS } from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { Silence } from '@o-scl/fe-app';
import {
  StreamNextScreenDef,
  type StudyOutcomeNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudyOutcomeNotificationDef;
type Data = NotificationDataOf<Note>;

/**
 * Код `studyOutcome`: название потока читается от имени студента (сервис
 * молчит — сообщение уходит без него: второго не будет), исход — из payload
 * события. У `advanced` дополнительно читается место модуля в курсе:
 * следующего модуля нет — `isLastModule` (поздравление «Курс пройден»);
 * отказ чтения — как «не последний». У `not_advanced` и `unfinished` место
 * модуля не читается. Срок окна отзывов — строка об отзыве ментора — из
 * контракта отзывов у всех исходов. Ссылка — «Что дальше?» потока из события.
 */
export class StudyOutcomeNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    const known = stream.ok ? { streamTitle: stream.value.title } : {};
    const { outcome } = payload;
    const reviewWindowDays = REVIEW_WINDOW_DAYS.streamFate;
    if (outcome !== 'advanced') {
      const data: Data = { ...known, outcome, reviewWindowDays };
      return ok(data);
    }
    const place = await read(GetModulePlaceUcDef, {
      moduleId: payload.moduleId,
    });
    // Место пусто — модуль вне опубликованных курсов: это не «последний»
    const isLastModule =
      place.ok &&
      place.value !== undefined &&
      place.value.nextModuleId === undefined;
    const data: Data = {
      ...known,
      outcome,
      ...(isLastModule ? { isLastModule: true } : {}),
      reviewWindowDays,
    };
    return ok(data);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamNextScreenDef.at({ streamId: payload.streamId })];
  }
}
