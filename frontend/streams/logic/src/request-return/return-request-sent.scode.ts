import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ReturnRequestSentScreenDef, StreamCardScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Sent = typeof ReturnRequestSentScreenDef;

/**
 * Код «Просьба отправлена»: название потока — `GetStreamUcDef`; отказ чтения
 * — без названия, экран открыт (просьба уже ушла). Двери — карточка потока и
 * выход в главное меню.
 *
 * @see ./return-request-sent.scode.test.ts
 */
export class ReturnRequestSentScreenCode extends ScreenCode<Sent> {
  override readonly actions: Partial<ActionSteps<Sent>> = {
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
    mainMenu: {
      done: () => ReturnRequestSentScreenDef.exits.mainMenu.with(),
    },
  };

  override async load({
    params,
    read,
  }: LoadContext<Sent>): Promise<Result<DataOf<Sent>, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    return ok(stream.ok ? { streamTitle: stream.value.title } : {});
  }
}
