import {
  GetGroupStandingUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { Silence } from '@o-scl/fe-app';
import { StreamCardScreenDef, StreamLeftScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Left = typeof StreamLeftScreenDef;

/**
 * Код прощания «🚪 Ты покинул учёбу»: запись и событие `abandoned` уже в
 * домене, экран читает название потока и признак набора (в наборе — свой
 * хвост: записаться снова) и основание остаться в группе студентов — уже
 * после ухода: нет основания — строка о выводе. Не прочитано — данных нет
 * (промолчал сервис — признак, что не получено), экран всё равно
 * открывается: уход уже записан. Дальше — карточка потока
 * или главное меню.
 *
 * @see ./stream-left.scode.test.ts
 */
export class StreamLeftScreenCode extends ScreenCode<Left> {
  override readonly actions: Partial<ActionSteps<Left>> = {
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
    mainMenu: {
      done: () => StreamLeftScreenDef.exits.mainMenu.with(),
    },
  };

  override async load({
    params,
    read,
  }: LoadContext<Left>): Promise<Result<DataOf<Left>, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    const standing = await read(GetGroupStandingUcDef, {});
    return ok({
      ...(stream.ok
        ? {
            streamTitle: stream.value.title,
            isEnrolling: stream.value.isEnrolling,
          }
        : StreamLeftScreenCode.silent(stream.error, { streamSilent: true })),
      ...(standing.ok
        ? { leavesGroup: !standing.value.hasBasis }
        : StreamLeftScreenCode.silent(standing.error, { groupSilent: true })),
    });
  }

  /** Признак неполученного — только при молчании сервиса, на прочий отказ его нет. */
  private static silent<F extends object>(
    error: DomainError,
    flag: F,
  ): F | undefined {
    return Silence.is(error) ? flag : undefined;
  }
}
