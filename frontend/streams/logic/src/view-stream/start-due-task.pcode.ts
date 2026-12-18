import {
  GetStreamMembersUcDef,
  GetStreamUcDef,
  StreamErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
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
 * Код дела ментора «пора запустить» в «Моих задачах»: `refs` задачи — по
 * схеме вида; поток — одно чтение `getStream`: вправе запустить
 * (`canActivate`) и пора (`startDue`) — показ, иначе дела нет (ветвления по
 * статусу нет, D-72); отказ «потока нет», «не этому» или «гость» — дела нет,
 * прочий отказ — бросок: экран задач отказывает целиком. Число записанных —
 * «живые» записи `getStreamMembers` (отказ — бросок: без числа сведения
 * солгали бы). День и время старта — по зоне школы из сборки: так же на
 * экране и в «Новом деле», у которого контекста человека нет. «⏳ Ждёт» — со
 * дня старта, «о ком» нет. «🚀 Запустить» — `activateStream` по потоку,
 * «📋 К потоку» — карточка потока.
 *
 * @see ./start-due-task.pcode.test.ts
 */
export class StartDueTaskPlugCode extends PlugCode<Plug> {
  /** Отказы чтения потока, при которых дела нет — не дефект. */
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
      throw new Error(`startDueTask: отказ чтения потока ${code}`);
    }
    const { title, startDate, canActivate, startDue } = stream.value;
    if (!canActivate || startDue === undefined) return undefined;
    const members = await read(GetStreamMembersUcDef, { streamId });
    if (!members.ok) {
      throw new Error(
        `startDueTask: отказ чтения состава ${members.error.code}`,
      );
    }
    const enrolled = (members.value?.students ?? []).filter(
      (student) => student.inProgress,
    ).length;
    return {
      data: {
        streamId,
        streamTitle: title,
        startDue,
        startDay: this.zone.formatShortDate(startDate),
        startTime: this.clock(startDate),
        startAt: `${this.zone.formatDate(startDate)} в ${this.zone.formatTime(startDate)}`,
        enrolled,
        anyEnrolled: enrolled > 0,
        launchedTail: enrolled > 0 ? START_DUE_TEXTS.launchedTail : '',
      },
      take: { since: startDate },
    };
  }

  /**
   * Время `чч:мм` по зоне школы без подписи зоны — хвост формата ввода
   * `YYYY-MM-DDTHH:mm`: у `LocalZone` время есть только с подписью
   * (`formatTime`), а строки заголовка и «Нового дела» её не несут.
   */
  private clock(at: number): string {
    return this.zone.formatInput(at).slice('YYYY-MM-DDT'.length);
  }
}
