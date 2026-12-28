import {
  GetStreamMembersUcDef,
  GetStreamUcDef,
  StreamErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { ServiceSilent, Silence } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  START_DUE_TEXTS,
  type StartDueTaskPlugDef,
  StreamCardScreenDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugCommands,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';

type Plug = typeof StartDueTaskPlugDef;

/**
 * Код задачи ментора «пора запустить» в «Моих задачах»: `refs` задачи — по
 * схеме вида; поток — одно чтение `getStream`: вправе запустить
 * (`canActivate`) и пора (`startDue`) — показ, иначе задачи нет (ветвления по
 * статусу нет, D-72); отказ «потока нет», «не этому» или «гость» — задачи нет,
 * прочий отказ — бросок: экран задач отказывает целиком. Число записанных —
 * «живые» записи `getStreamMembers`; их отказ — карточка без строки
 * «👥 Записано», пояснение и итог — как при записанных (сведения рядом с
 * задачей, D-OS-19 п. 3), молчит сервис — бросок. День и время старта — по зоне
 * школы из сборки: так же на экране и в «Новой задаче», у которой контекста
 * человека нет. «⏳ Ждёт» — со дня старта, «о ком» нет. «🚀 Запустить» —
 * `activateStream` по потоку, «📋 К потоку» — карточка потока.
 *
 * @see ./start-due-task.pcode.test.ts
 */
export class StartDueTaskPlugCode extends PlugCode<Plug> {
  /** Отказы чтения потока, при которых задачи нет — не дефект. */
  private static readonly NO_CASE: readonly string[] = [
    StreamErrors.NOT_FOUND.code,
    CoreErrors.ACCESS_DENIED.code,
    CoreErrors.UNAUTHORIZED.code,
  ];

  private readonly zone: LocalZone;

  constructor(schoolTimeZone: string) {
    super();
    this.zone = LocalZone.of(schoolTimeZone);
  }

  override readonly commands: PlugCommands<Plug> = {
    activate: ({ data }) => ({ streamId: data.streamId }),
  };

  override readonly go: PlugGoes<Plug> = {
    toStream: ({ data }) => StreamCardScreenDef.at({ streamId: data.streamId }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.startDue, given.refs);
    if (!refs.success) return undefined;
    const { streamId } = refs.output;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      const { code } = stream.error;
      if (StartDueTaskPlugCode.NO_CASE.includes(code)) return undefined;
      throw ServiceSilent.faultOf(
        stream.error,
        'startDueTask: отказ чтения потока',
      );
    }
    const { title, startDate, canActivate, startDue } = stream.value;
    if (!canActivate || startDue === undefined) return undefined;
    const enrolled = await StartDueTaskPlugCode.enrolledOf(read, streamId);
    // Состава нет — пояснение и итог как при записанных: «записанных нет»
    // без числа было бы неправдой.
    const anyEnrolled = enrolled === undefined || enrolled > 0;
    return {
      data: {
        streamId,
        streamTitle: title,
        startDue,
        startDay: this.zone.formatShortDate(startDate),
        startTime: this.clock(startDate),
        startAt: `${this.zone.formatDate(startDate)} в ${this.zone.formatTime(startDate)}`,
        ...(enrolled === undefined ? {} : { enrolled }),
        anyEnrolled,
        launchedTail: anyEnrolled ? START_DUE_TEXTS.launchedTail : '',
      },
      take: { since: startDate },
    };
  }

  /**
   * Сколько записано сейчас — «живые» записи `getStreamMembers`; отказ
   * чтения — `undefined`: сведения рядом с задачей, их отказ не «задачи нет» и не
   * дефект (D-OS-19 п. 3). Сервис молчит — бросок, как у чтения потока.
   */
  private static async enrolledOf(
    read: PlugLoadContext<Plug>['read'],
    streamId: string,
  ): Promise<number | undefined> {
    const members = await read(GetStreamMembersUcDef, { streamId });
    if (!members.ok) {
      if (!Silence.is(members.error)) return undefined;
      throw ServiceSilent.faultOf(
        members.error,
        'startDueTask: отказ чтения состава',
      );
    }
    return (members.value?.students ?? []).filter(
      (student) => student.inProgress,
    ).length;
  }

  /**
   * Время `чч:мм` по зоне школы без подписи зоны — хвост формата ввода
   * `YYYY-MM-DDTHH:mm`: у `LocalZone` время есть только с подписью
   * (`formatTime`), а строки заголовка и «Новой задачи» её не несут.
   */
  private clock(at: number): string {
    return this.zone.formatInput(at).slice('YYYY-MM-DDT'.length);
  }
}
