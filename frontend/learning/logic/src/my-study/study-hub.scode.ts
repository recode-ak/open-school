import { GetMyCampaignsUcDef } from '@o-scl/domain/peer-review/contract';
import {
  GetStudentProgressUcDef,
  ListOwnStudentsUcDef,
  type NavigationTree,
  type PauseState,
  type StudentView,
} from '@o-scl/domain/stream/contract';
import {
  CardGuard,
  StudyLeave,
  StudyRecordStates,
  Visible,
} from '@o-scl/fe-app';
import {
  PauseTermScreenDef,
  type ProgramSessionData,
  type ProgramStepProgressData,
  ReviewHubScreenDef,
  StreamCardScreenDef,
  StreamCatalogScreenDef,
  StreamProgramScreenDef,
  StudyHubScreenDef,
  StudyProgressScreenDef,
  type StudyRecordStateName,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { ExtendablePause } from '../shared/extendable-pause';
import type { LearningSubject } from '../shared/learning-subject';
import { ProgramTree } from '../shared/program-tree';
import { StudyRecordMarks } from '../shared/study-record-marks';

type Hub = typeof StudyHubScreenDef;
type HubData = DataOf<Hub>;
type HubRecord = NonNullable<HubData['record']>;
type HubRow = NonNullable<HubData['records']>[number];
type HubModule = ProgramStepProgressData;
type HubPause = NonNullable<HubRecord['pause']>;
/** Выход начала и возврата занятия: закрыто ли занятие в другом потоке, кончилась ли пауза. */
type SessionDone = {
  readonly closedElsewhere?: { readonly streamId: string };
  readonly pauseEnded?: { readonly lastDay: string };
};

/** Своя запись в ответе `listOwnStudents`: запись и её поток, если он нашёлся. */
type OwnLine = {
  readonly student: StudentView;
  readonly stream?: { readonly title: string; readonly status: string };
  readonly returnAskedAt?: number;
};

/**
 * Код хаба учёбы: одну запись или список выбирает правило по порядку — адрес
 * «все» → список; поток из адреса → его запись; живых две и больше → список;
 * живая одна → она; единственная запись → она; иначе — список. Записи приходят
 * ответом `listOwnStudents` как есть: экран берёт одну строку на поток
 * (первую — самую новую) и не сортирует. Прогресс читается один раз — у
 * выбранной записи; состояние считает домен, экран только сводит его к шести
 * состояниям хаба. Дверь «✍️ Написать отзывы» — по живой кампании с ролью
 * `subject` и адресатами; кампании читаются после записей во всех режимах,
 * отказ чтения скрывает только дверь.
 *
 * @see ./study-hub.scode.test.ts
 */
export class StudyHubScreenCode extends ScreenCode<Hub, LearningSubject> {
  override readonly actions: Partial<ActionSteps<Hub, LearningSubject>> = {
    startSession: {
      command: ({ data }) => StudyHubScreenCode.input(data),
      done: ({ data }, result) => StudyHubScreenCode.toStep(data, result),
    },
    resumeSession: {
      command: ({ data }) => StudyHubScreenCode.input(data),
      done: ({ data }, result) => StudyHubScreenCode.toStep(data, result),
    },
    endSession: {
      command: ({ data }) => StudyHubScreenCode.input(data),
      done: ({ data }) =>
        StudyHubScreenDef.at({
          streamId: StudyHubScreenCode.recordAt(data).streamId,
        }),
    },
    returnSession: {
      command: ({ data }) => StudyHubScreenCode.input(data),
      done: ({ data }, result) => StudyHubScreenCode.toStep(data, result),
    },
    pause: {
      done: ({ data }) => PauseTermScreenDef.at(StudyHubScreenCode.input(data)),
    },
    extendPause: {
      done: ({ data }) => PauseTermScreenDef.at(StudyHubScreenCode.input(data)),
    },
    toProgram: {
      done: ({ data }) =>
        StreamProgramScreenDef.at({
          streamId: StudyHubScreenCode.recordAt(data).streamId,
        }),
    },
    toProgress: {
      done: ({ data }) =>
        StudyProgressScreenDef.at({
          studentId: StudyHubScreenCode.recordAt(data).studentId,
        }),
    },
    toStream: {
      done: ({ data }) =>
        StreamCardScreenDef.at({
          streamId: StudyHubScreenCode.recordAt(data).streamId,
        }),
    },
    writeReviews: { done: () => ReviewHubScreenDef.at({ page: 0 }) },
    toAll: { done: () => StudyHubScreenDef.at({ all: true }) },
    toStreams: { done: () => StreamCatalogScreenDef.at({}) },
    open: {
      done: ({ input }) => StudyHubScreenDef.at({ streamId: input.streamId }),
    },
    mainMenu: { done: () => StudyHubScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<
    AvailabilityFns<Hub, LearningSubject>
  > = {
    startSession: ({ data }) => Visible.when(StudyHubScreenCode.idle(data)),
    resumeSession: ({ data }) => Visible.when(StudyHubScreenCode.running(data)),
    endSession: ({ data }) => Visible.when(StudyHubScreenCode.running(data)),
    returnSession: ({ data }) =>
      Visible.when(StudyHubScreenCode.returnable(data)),
    pause: ({ data }) => Visible.when(data.record?.pause?.offer === 'new'),
    extendPause: ({ data }) =>
      Visible.when(data.record?.pause?.offer === 'extend'),
    toProgram: ({ data }) => Visible.when(data.record !== undefined),
    toProgress: ({ data }) => Visible.when(data.record !== undefined),
    // Учащемуся карточка потока — через «Мой прогресс»; когда учёба кончилась
    // (пройдено, итог, ушёл) — здесь: отзывы, участники, у итога «Что дальше?».
    toStream: ({ data }) =>
      Visible.when(
        data.record !== undefined && data.record.state !== 'studying',
      ),
    writeReviews: ({ data }) => Visible.when(data.hasReviews),
    toAll: ({ data }) =>
      Visible.when(data.record !== undefined && data.hasMany),
    toStreams: ({ data }) =>
      Visible.when(data.record === undefined && data.records === undefined),
    open: ({ data }) => Visible.when(data.records !== undefined),
  };

  override async load({
    params,
    read,
  }: LoadContext<Hub, LearningSubject>): Promise<Result<HubData, DomainError>> {
    const own = await read(ListOwnStudentsUcDef, {});
    if (!own.ok) return own;

    const hasReviews = await StudyHubScreenCode.hasReviews(read);
    const lines = StudyHubScreenCode.lines(own.value);
    const hasMany = lines.length > 1;
    const chosen = StudyHubScreenCode.choose(lines, params);
    if (chosen === undefined) {
      return ok(
        lines.length === 0
          ? { hasMany: false, hasReviews }
          : { records: StudyHubScreenCode.rows(lines), hasMany, hasReviews },
      );
    }

    const progress = await read(GetStudentProgressUcDef, {
      studentId: chosen.student.uuid,
    });
    if (!progress.ok) return progress;
    return ok({
      record: StudyHubScreenCode.record(chosen, progress.value.progress),
      hasMany,
      hasReviews,
    });
  }

  /**
   * Дверь отзывов: есть живое окно о самом человеке (он — субъект окна)
   * и в нём есть адресаты. Отказ чтения скрывает только дверь.
   */
  private static async hasReviews(
    read: LoadContext<Hub, LearningSubject>['read'],
  ): Promise<boolean> {
    const campaigns = await read(GetMyCampaignsUcDef, {});
    return (
      campaigns.ok &&
      campaigns.value.some(
        (card) => card.myRole === 'subject' && card.progress.total > 0,
      )
    );
  }

  /** Запись режима записи: состояние, как ушёл, итог потока, прогресс модуля и текущий шаг. */
  private static record(
    line: OwnLine,
    progress:
      | {
          module: HubModule;
          tree: NavigationTree;
          awaitsOutcome: boolean;
          awaitsOutcomeSince?: number;
          pause: PauseState;
        }
      | undefined,
  ): HubRecord {
    const module: HubModule | undefined =
      progress === undefined
        ? undefined
        : {
            completed: progress.module.completed,
            total: progress.module.total,
          };
    const state = StudyRecordStates.of(
      line.student,
      progress?.awaitsOutcome ?? false,
    );
    const current =
      state === 'studying' && progress !== undefined
        ? ProgramTree.of(progress.tree).current()
        : undefined;
    const left =
      state === 'left' ? StudyLeave.of(line.student.outcome.signs) : undefined;
    const waitingSince = StudyHubScreenCode.waitingSince(
      state,
      line,
      progress?.awaitsOutcomeSince,
    );
    return {
      studentId: line.student.uuid,
      streamId: line.student.streamId,
      ...(line.stream === undefined ? {} : { title: line.stream.title }),
      state,
      ...(left === undefined ? {} : { left }),
      ...(waitingSince === undefined ? {} : { waitingSince }),
      streamEnded: StudyHubScreenCode.ended(state, line.stream?.status),
      ...(module === undefined ? {} : { module }),
      ...(current === undefined ? {} : { currentStep: current }),
      ...(current === undefined ? {} : { session: line.student.session }),
      ...(current === undefined || progress === undefined
        ? {}
        : { pause: StudyHubScreenCode.pause(progress.pause) }),
    };
  }

  /**
   * С какого момента запись ждёт ментора (SC-5): заявка — подача
   * (`enrolledAt` записи-заявки), программа пройдена — `awaitsOutcomeSince`
   * прогресса, ушедший — ждущая просьба вернуться (`returnAskedAt`); иначе
   * или момента нет — `undefined`.
   */
  private static waitingSince(
    state: StudyRecordStateName,
    line: OwnLine,
    awaitsOutcomeSince: number | undefined,
  ): number | undefined {
    if (state === 'requested') return line.student.enrolledAt;
    if (state === 'programDone') return awaitsOutcomeSince;
    if (state === 'left') return line.returnAskedAt;
    return undefined;
  }

  /**
   * Пауза учащегося для хаба: что можно сейчас, последний день идущей или
   * кончившейся сегодня занятием и —
   * когда паузы брались до конца (`no_left`: срок потока — не меньше дня,
   * значит, паузы брались) — срок потока для строки «не осталось».
   */
  private static pause(pause: PauseState): HubPause {
    const usedUp = pause.noneReason === 'no_left';
    // Продлеваемая пауза кончилась сегодня занятием — абзац «закончилась занятием».
    const extendable = ExtendablePause.of(pause);
    const studied =
      extendable?.ended === 'study' ? extendable.lastDay : undefined;
    return {
      offer: pause.offer,
      ...(pause.current === undefined
        ? {}
        : { lastDay: pause.current.lastDay }),
      ...(studied === undefined ? {} : { studied }),
      ...(usedUp ? { usedUp: pause.termDays } : {}),
    };
  }

  /** Строки списка: подпись со значком и состоянием, прогресс здесь не читается. */
  private static rows(lines: readonly OwnLine[]): HubRow[] {
    return lines.map((line) => ({
      streamId: line.student.streamId,
      label: StudyRecordMarks.label(
        line.student.status,
        line.stream?.title,
        line.student.outcome.signs,
      ),
      state: StudyRecordStates.of(line.student, false),
    }));
  }

  /**
   * Одна строка на поток: первая встреченная. Домен отдаёт записи в своём
   * порядке — живая первой, свежие выше, — поэтому первая и есть самая новая.
   */
  private static lines(lines: readonly OwnLine[]): OwnLine[] {
    const seen = new Map<string, OwnLine>();
    for (const line of lines) {
      if (!seen.has(line.student.streamId)) {
        seen.set(line.student.streamId, line);
      }
    }
    return [...seen.values()];
  }

  /**
   * Правило выбора записи: адрес списка — список, поток из адреса — его запись,
   * дальше живая запись, если она одна среди потоков (две и больше — список),
   * единственная запись, иначе список. Живые считаются по строкам потоков, а не
   * по сырому ответу. `undefined` — режим списка.
   */
  private static choose(
    lines: readonly OwnLine[],
    params: { readonly streamId?: string; readonly all?: boolean },
  ): OwnLine | undefined {
    if (params.all === true) return undefined;
    if (params.streamId !== undefined) {
      const addressed = lines.find(
        (line) => line.student.streamId === params.streamId,
      );
      if (addressed !== undefined) return addressed;
    }
    const live = lines.filter((line) => line.student.inProgress);
    if (live.length > 1) return undefined;
    if (live.length === 1) return live[0];
    return lines.length === 1 ? lines[0] : undefined;
  }

  /** Поток закрыт и у записи уже есть итог — «поток завершён». */
  private static ended(
    state: StudyRecordStateName,
    streamStatus: string | undefined,
  ): boolean {
    if (
      state !== 'advanced' &&
      state !== 'notAdvanced' &&
      state !== 'unfinished'
    ) {
      return false;
    }
    return streamStatus === 'completed' || streamStatus === 'archived';
  }

  /** Блок занятия записи: есть только у живой записи со шагом. */
  private static sessionOf(data: HubData): ProgramSessionData | undefined {
    return data.record?.session;
  }

  /** Занятия нет, а начать можно: блок занятия есть, открытого занятия нет. */
  private static idle(data: HubData): boolean {
    const session = StudyHubScreenCode.sessionOf(data);
    return session !== undefined && session.open === undefined;
  }

  /** Занятие идёт: блок занятия есть и оно открыто. */
  private static running(data: HubData): boolean {
    return StudyHubScreenCode.sessionOf(data)?.open !== undefined;
  }

  /** Окно возврата открыто: в блоке занятия есть срок возврата (DOM-18). */
  private static returnable(data: HubData): boolean {
    return StudyHubScreenCode.sessionOf(data)?.returnableUntil !== undefined;
  }

  /** Вход действий занятия: запись и поток выбранной записи. */
  private static input(data: HubData): {
    readonly studentId: string;
    readonly streamId: string;
  } {
    const record = StudyHubScreenCode.recordAt(data);
    return { studentId: record.studentId, streamId: record.streamId };
  }

  /**
   * Переход на шаг после начала или возврата занятия: занятие кончило паузу —
   * с заметкой над шагом.
   */
  private static toStep(data: HubData, result: SessionDone) {
    const step = StudyHubScreenCode.stepAt(
      data,
      result.closedElsewhere?.streamId,
    );
    return result.pauseEnded === undefined
      ? step
      : { to: step, note: StudyHubScreenDef.notes.pauseEnded.with() };
  }

  /**
   * Переход на текущий шаг: поток из записи, адрес шага — из дерева прогресса;
   * `closedStreamId` — поток, где это действие закрыло занятие (ключа нет, если не закрыло).
   */
  private static stepAt(data: HubData, closedStreamId?: string) {
    const record = StudyHubScreenCode.recordAt(data);
    const current = CardGuard.required(
      record.currentStep,
      'studyHub',
      'текущего шага',
    );
    return StudyStepScreenDef.at({
      streamId: record.streamId,
      projectId: current.projectId,
      lessonId: current.lessonId,
      stepId: current.stepId,
      ...(closedStreamId === undefined ? {} : { closedStreamId }),
    });
  }

  /** Запись режима записи: действия программы и карточки потока без неё не работают. */
  private static recordAt(data: HubData): HubRecord {
    return CardGuard.required(data.record, 'studyHub', 'записи');
  }
}
