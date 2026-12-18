import {
  GetStreamProgressUcDef,
  GetStreamUcDef,
  type StreamProgressRow,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { PageWindow, Visible } from '@o-scl/fe-app';
import { StreamCompareScreenDef, StudentCardScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';
import { StandingMarks } from '../shared/standing-marks';
import { StudentRowLabel } from '../shared/student-row-label';
import { StudentSort } from '../shared/student-sort';
import type { StudentSortName } from '../shared/student-sort.types';

type Screen = typeof StreamCompareScreenDef;
type Data = DataOf<Screen>;
type Params = LoadContext<Screen>['params'];

/** Строк на странице таблицы. */
const PAGE_SIZE = 20;

/** Часов в сутках: паузу в заметке называем днями. */
const DAY_HOURS = 24;

/**
 * Код сравнения студентов потока: таблица текстом по всему показанному
 * списку. Порядок, положение, процент и сводка — из одного чтения
 * `GetStreamProgressUcDef`; сортирует код по полям ответа (`StudentSort`),
 * до разбиения на страницы, а «по состоянию» оставляет порядок домена
 * (DOM-18). Скрыты только выбывшие, и только пока в адресе нет `showLeft`;
 * смена сортировки и фильтра сбрасывает страницу. Прогресс студентов по
 * одному не читается, имена — одним чтением по пользователям страницы.
 *
 * @see ./stream-compare.scode.test.ts
 */
export class StreamCompareScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    sortStanding: {
      done: ({ params }) =>
        this.tableAt(params, 'standing', 0, params.showLeft),
    },
    sortProgress: {
      done: ({ params }) =>
        this.tableAt(params, 'progress', 0, params.showLeft),
    },
    sortActivity: {
      done: ({ params }) =>
        this.tableAt(params, 'activity', 0, params.showLeft),
    },
    prev: {
      done: ({ params, data }) =>
        this.tableAt(params, data.sort, data.page - 1, params.showLeft),
    },
    next: {
      done: ({ params, data }) =>
        this.tableAt(params, data.sort, data.page + 1, params.showLeft),
    },
    showLeft: {
      done: ({ params, data }) => this.tableAt(params, data.sort, 0, true),
    },
    hideLeft: {
      done: ({ params, data }) => this.tableAt(params, data.sort, 0, false),
    },
    toStudents: {
      done: ({ params }) =>
        StudentCardScreenDef.at({
          streamId: params.streamId,
          ...(params.showLeft === true ? { showLeft: true } : {}),
        }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    sortStanding: ({ data }) => this.sortChoice(data, 'standing'),
    sortProgress: ({ data }) => this.sortChoice(data, 'progress'),
    sortActivity: ({ data }) => this.sortChoice(data, 'activity'),
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.page)),
    next: ({ data }) => Visible.when(PageWindow.hasNext(data.page, data.pages)),
    showLeft: ({ params, data }) =>
      Visible.when(data.summary.left > 0 && params.showLeft !== true),
    hideLeft: ({ params, data }) =>
      Visible.when(data.summary.left > 0 && params.showLeft === true),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const progress = await read(GetStreamProgressUcDef, {
      streamId: params.streamId,
    });
    if (!progress.ok) return progress;

    const sort = params.sort ?? 'standing';
    const shown =
      params.showLeft === true
        ? progress.value.students
        : progress.value.students.filter((row) => row.standing !== 'left');
    const { rows, page, pages } = PageWindow.of(
      StudentSort.of(shown, sort),
      params.page,
      PAGE_SIZE,
    );
    const names = await this.namesOf(read, rows);

    return ok({
      streamTitle: stream.value.title,
      summary: {
        total: progress.value.summary.total,
        left: progress.value.summary.left,
      },
      sort,
      students: rows.map((row) => {
        const note = this.noteOf(row);
        return {
          label: StudentRowLabel.of(
            StandingMarks.mark(row.standing),
            names.get(row.userId),
            row.progress.percent,
          ),
          ...(note === undefined ? {} : { note }),
        };
      }),
      legend: StandingMarks.legend(rows.map((row) => row.standing)),
      page,
      pages,
    });
  }

  /**
   * Заметка: без занятий (долго или нет) — днями и пометкой, что в простое
   * была пауза; на паузе — её последний день, без дней (К-5); ждущий итога —
   * словом; прочим внимание не нужно.
   */
  private noteOf(row: StreamProgressRow): Data['students'][number]['note'] {
    if (row.standing === 'awaiting_outcome') return { kind: 'awaitsOutcome' };
    if (row.standing === 'paused' && row.pauseLastDay !== undefined) {
      return { kind: 'paused', lastDay: row.pauseLastDay };
    }
    const idle =
      row.standing === 'critical' ||
      (row.standing === 'lagging' && row.lag.lagReason === 'idle');
    return idle
      ? {
          kind: 'idle',
          days: Math.round(row.lag.hoursSinceLastActivity / DAY_HOURS),
          ...(row.lag.afterPause === true ? { afterPause: true } : {}),
        }
      : undefined;
  }

  /** Имена показанной страницы одним чтением; страница пуста — чтения нет. */
  private async namesOf(
    read: LoadContext<Screen>['read'],
    rows: readonly StreamProgressRow[],
  ): Promise<ReadonlyMap<string, string>> {
    if (rows.length === 0) return new Map();
    const users = await read(GetUsersByIdsUcDef, {
      userIds: rows.map((row) => row.userId),
    });
    // Имя — украшение строки: отказ чтения не закрывает таблицу, строка без имени (ERR-07).
    if (!users.ok) return new Map();
    return new Map(users.value.map((user) => [user.uuid, user.name]));
  }

  /** Пустая таблица не сортируется: кнопок нет; текущая сортировка скрыта — её называет текст экрана. */
  private sortChoice(data: Data, own: StudentSortName) {
    return data.students.length === 0 || data.sort === own
      ? Availability.hidden()
      : Availability.yes();
  }

  /** Адрес таблицы: по умолчанию («по состоянию», первая страница, без выбывших) в адрес не пишется. */
  private tableAt(
    params: Params,
    sort: StudentSortName,
    page: number,
    showLeft: boolean | undefined,
  ): Transition {
    return StreamCompareScreenDef.at({
      streamId: params.streamId,
      ...(sort === 'standing' ? {} : { sort }),
      ...(showLeft === true ? { showLeft } : {}),
      ...(page > 0 ? { page } : {}),
    });
  }
}
