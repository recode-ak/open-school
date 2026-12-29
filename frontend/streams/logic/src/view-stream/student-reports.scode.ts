import {
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  ListStudentReportsUcDef,
  StudentErrors,
  type StudentReportLine,
} from '@o-scl/domain/stream/contract';
import { CardGuard, PageWindow, Visible } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { StreamCardScreenDef, StudentReportsScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ReportText } from '../shared/report-text';

type Screen = typeof StudentReportsScreenDef;
type Data = DataOf<Screen>;
type Params = LoadContext<Screen>['params'];

/** Записей на странице — как у ментора в «Записях в polis». */
const PAGE_SIZE = 5;

/**
 * Код «Моих записей в polis»: своя запись — из `GetStudentInStreamUcDef`,
 * записи о днях — из `ListStudentReportsUcDef`; здесь только страницы и подписи
 * кнопок. Записи на поток нет или polis молчит — отказ экрана.
 *
 * @see ./student-reports.scode.test.ts
 */
export class StudentReportsScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    erase: {
      command: ({ data, input }) => {
        const { goalId, day } = CardGuard.required(
          data.records.find((it) => it.id === input.id),
          'studentReports',
          'записи',
        );
        return { studentId: data.studentId, goalId, day };
      },
      done: ({ params, data }) => ({
        to: this.pageAt(params, data.page),
        note: StudentReportsScreenDef.notes.asked.with({}),
      }),
      caught: ({ params }) => this.pageAt(params, 0),
    },
    prev: { done: ({ params, data }) => this.pageAt(params, data.page - 1) },
    next: { done: ({ params, data }) => this.pageAt(params, data.page + 1) },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    erase: ({ data }) => Visible.when(data.erasable.length > 0),
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.page)),
    next: ({ data }) => Visible.when(PageWindow.hasNext(data.page, data.pages)),
  };

  override async load({
    params: { streamId, page: asked },
    read,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const own = await read(GetStudentInStreamUcDef, { streamId });
    if (!own.ok) return own;
    const studentId = own.value.student?.uuid;
    if (studentId === undefined) return StudentErrors.NOT_FOUND.err();
    const list = await read(ListStudentReportsUcDef, { studentId });
    if (!list.ok) return list;
    const { rows, page, pages } = PageWindow.of(
      list.value.records,
      asked,
      PAGE_SIZE,
    );
    return ok({
      streamTitle: stream.value.title,
      studentId,
      records: rows.map((row) => this.shortened(row)),
      erasable: rows
        .filter((row) => row.state === 'shown')
        .map(({ id, day, project }) => ({
          id,
          label: `🗑 Стереть: ${LocalZone.shortDay(day)}, «${project}»`,
        })),
      page,
      pages,
    });
  }

  private shortened(row: StudentReportLine): StudentReportLine {
    const { text } = row;
    return text === undefined
      ? row
      : { ...row, text: new ReportText(text).short() };
  }

  private pageAt({ streamId }: Params, page: number) {
    return StudentReportsScreenDef.at({
      streamId,
      ...(page > 0 ? { page } : {}),
    });
  }
}
