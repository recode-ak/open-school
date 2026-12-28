import {
  GetStreamUcDef,
  GetStudentHistoryUcDef,
  GetStudentProgressUcDef,
  type StepHistoryEntry,
} from '@o-scl/domain/stream/contract';
import { CardGuard, PageWindow, People, Silence, Visible } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  type NamedPersonVo,
  ProfileScreenDef,
  StudentHistoryScreenDef,
  StudyProgressScreenDef,
} from '@o-scl/ui';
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
import { HistoryCalendar } from './history-calendar';
import { StepPlace } from './step-place';

type Screen = typeof StudentHistoryScreenDef;
type Data = DataOf<Screen>;
type Row = Data['steps'][number];
type View = Data['view'];
type Params = LoadContext<Screen>['params'];

/** Шагов на странице истории и в части дня: так страница не упирается в лимит сообщения. */
const PAGE_SIZE = 10;

/** Страница режима: что показать и сколько страниц всего. */
type ViewPage = Pick<Data, 'steps' | 'day' | 'week' | 'page' | 'pages'>;

/**
 * Код экрана «История шагов»: публичный, права не нужны. Шаги отдаёт домен по
 * возрастанию выдачи (`GetStudentHistoryUcDef`, он же отвергает запись чужого
 * потока), экран показывает их свежими сверху в одном из режимов: по 10 шагов,
 * по дням выдачи частями по 10 или сводкой по неделям (`HistoryCalendar`, по
 * зоне места беседы). Числа и даты шагов не пересчитываются (DOM-18),
 * оформляет их представление. Название потока — `GetStreamUcDef`, человек —
 * по записи из прогресса: он украшение, отказ его чтения экран не закрывает
 * (молчащий сервис — закрывает), а «Профиль» без него скрыт. Номер страницы за
 * концом — последняя страница. Адрес пишет режим и страницу, только когда они
 * не по умолчанию; смена режима сбрасывает страницу, выбранный режим скрыт, при
 * пустой истории режимов нет.
 *
 * @see ./student-history.scode.test.ts
 */
export class StudentHistoryScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    bySteps: { done: ({ params }) => this.pageAt(params, 'steps', 0) },
    byDay: { done: ({ params }) => this.pageAt(params, 'day', 0) },
    byWeek: { done: ({ params }) => this.pageAt(params, 'week', 0) },
    prev: {
      done: ({ params, data }) => this.pageAt(params, data.view, data.page - 1),
    },
    next: {
      done: ({ params, data }) => this.pageAt(params, data.view, data.page + 1),
    },
    profile: {
      done: ({ data }) =>
        ProfileScreenDef.at({
          userId: CardGuard.required(data.person, 'studentHistory', 'человека')
            .uuid,
        }),
    },
    toStudent: {
      done: ({ params }) =>
        StudyProgressScreenDef.at({ studentId: params.studentId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    profile: ({ data }) => Visible.when(data.person !== undefined),
    bySteps: ({ data }) => this.viewChoice(data, 'steps'),
    byDay: ({ data }) => this.viewChoice(data, 'day'),
    byWeek: ({ data }) => this.viewChoice(data, 'week'),
    prev: ({ data }) =>
      PageWindow.hasPrev(data.page)
        ? Availability.yes()
        : Availability.hidden(),
    next: ({ data }) =>
      PageWindow.hasNext(data.page, data.pages)
        ? Availability.yes()
        : Availability.hidden(),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const history = await read(GetStudentHistoryUcDef, {
      streamId: params.streamId,
      studentId: params.studentId,
    });
    if (!history.ok) return history;
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const person = await this.personOf(read, params.studentId);
    if (!person.ok) return person;

    const view = params.view ?? 'steps';
    const calendar = new HistoryCalendar(LocalZone.of(context.timeZone));
    return ok({
      streamTitle: stream.value.title,
      ...(person.value === undefined ? {} : { person: person.value }),
      view,
      ...this.pageOf(view, history.value, calendar, params.page),
    });
  }

  /** Страница режима `view` из истории по возрастанию выдачи. */
  private pageOf(
    view: View,
    history: readonly StepHistoryEntry[],
    calendar: HistoryCalendar,
    requested: number | undefined,
  ): ViewPage {
    const newestFirst = [...history].reverse();
    if (view === 'week') {
      const weeks = PageWindow.of(calendar.weekPages(history), requested, 1);
      const [week] = weeks.rows;
      return {
        steps: [],
        ...(week === undefined ? {} : { week }),
        page: weeks.page,
        pages: weeks.pages,
      };
    }
    if (view === 'day') {
      const days = PageWindow.of(
        calendar.dayPages(newestFirst, PAGE_SIZE),
        requested,
        1,
      );
      const [day] = days.rows;
      if (day === undefined) return { steps: [], page: 0, pages: 1 };
      const { entries, ...shown } = day;
      return {
        steps: entries.map((entry) => this.rowOf(entry)),
        day: shown,
        page: days.page,
        pages: days.pages,
      };
    }
    const { rows, page, pages } = PageWindow.of(
      newestFirst,
      requested,
      PAGE_SIZE,
    );
    return { steps: rows.map((entry) => this.rowOf(entry)), page, pages };
  }

  /** Кнопка режима: выбранный скрыт, при пустой истории смотреть нечего. */
  private viewChoice(data: Data, own: View): Availability {
    const empty = data.steps.length === 0 && data.week === undefined;
    return Visible.when(!empty && data.view !== own);
  }

  /**
   * Человек студента записи; запись или профиль не прочитались — `undefined`
   * (ERR-07), сервис записей молчит — отказ.
   */
  private async personOf(
    read: LoadContext<Screen>['read'],
    studentId: string,
  ): Promise<Result<NamedPersonVo | undefined, DomainError>> {
    const progress = await read(GetStudentProgressUcDef, { studentId });
    if (!progress.ok) {
      return Silence.is(progress.error) ? progress : ok(undefined);
    }
    const userId = progress.value.student.userId;
    const people = await People.readOrNone(read, [userId]);
    return ok(people.personOf(userId));
  }

  private rowOf(entry: StepHistoryEntry): Row {
    const place = StepPlace.of(entry.position);
    return {
      ...(place === undefined ? {} : { place }),
      issuedAt: entry.issuedAt,
      ...(entry.completedAt === undefined
        ? {}
        : { completedAt: entry.completedAt }),
      ...(entry.studyMs === undefined ? {} : { studyMs: entry.studyMs }),
      credited: entry.credited,
    };
  }

  private pageAt(params: Params, view: View, page: number): Transition {
    return StudentHistoryScreenDef.at({
      streamId: params.streamId,
      studentId: params.studentId,
      ...(view === 'steps' ? {} : { view }),
      ...(page > 0 ? { page } : {}),
    });
  }
}
