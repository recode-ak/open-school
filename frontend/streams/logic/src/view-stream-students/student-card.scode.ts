import {
  GetStreamProgressUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  GetUserStudyUcDef,
  StreamErrors,
  type StreamProgressRow,
  StudentErrors,
  type UserStudyRow,
} from '@o-scl/domain/stream/contract';
import {
  CardGuard,
  ListPlace,
  People,
  ProfileAchievements,
  ProfileWindows,
  ProgramTitle,
  ReviewCardFeed,
  type ReviewsCount,
  Silence,
  StreamStatusMarks,
  StudyRecordStates,
  StudyStatus,
  Visible,
} from '@o-scl/fe-app';
import {
  type NamedPersonVo,
  ProfileAuthoringScreenDef,
  ProfileMentoringScreenDef,
  ProfileReviewsScreenDef,
  ProfileScreenDef,
  StreamCardScreenDef,
  StreamCompareScreenDef,
  StudentCardScreenDef,
  StudentOutcomeScreenDef,
  StudyProgressScreenDef,
} from '@o-scl/ui';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';
import { StandingMarks } from '../shared/standing-marks';
import type { Target } from './student-card.types';

type Screen = typeof StudentCardScreenDef;
type Data = DataOf<Screen>;
type Params = LoadContext<Screen>['params'];
type Read = LoadContext<Screen>['read'];
type Student = NonNullable<Data['student']>;

/**
 * Код карточки студента: один экран, два входа (`userId` в адресе — вход Б «по
 * человеку», иначе вход А «по потоку»; нет ни того ни другого — «студент не
 * найден»). Вход А: порядок, положение и сводка — из `GetStreamProgressUcDef`,
 * листание по записи в адресе, выбывшие скрыты без `showLeft`. Вход Б: порядок
 * потоков — из `GetUserStudyUcDef`, рамка — его итоги, права — из потока
 * показанной записи (`getStream`, декоративно), окна «Менторство» и «Авторство»
 * — достижения человека (`ProfileAchievements`). Блок студента общий: один
 * прогресс записи, число отзывов о студенте за поток (не получено — признак). Молчащий сервис
 * потоков — отказ экрана и там, где чтение декоративно. «Итог» и
 * «Вернуть в поток» — по `canManage` и `canReinstate` потока записи (D-72).
 * Подробности — в тесте.
 *
 * @see ./student-card.scode.test.ts
 */
export class StudentCardScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    reinstate: {
      command: ({ data }) => ({
        streamId: this.shown(data).streamId,
        studentId: this.shown(data).studentId,
      }),
      done: ({ params, data }) => this.shownCard(params, data),
      caught: ({ params, data }) => this.shownCard(params, data),
    },
    prev: {
      done: ({ params, data }) =>
        this.cardOf(
          params,
          CardGuard.neighbor(data.place?.prevId, 'studentCard'),
        ),
    },
    next: {
      done: ({ params, data }) =>
        this.cardOf(
          params,
          CardGuard.neighbor(data.place?.nextId, 'studentCard'),
        ),
    },
    progress: {
      done: ({ data }) =>
        StudyProgressScreenDef.at({ studentId: this.shown(data).studentId }),
    },
    result: {
      done: ({ params, data }) =>
        StudentOutcomeScreenDef.at({
          streamId: this.shown(data).streamId,
          studentId: this.shown(data).studentId,
          // Вход Б: возврат — в карточку человека; листание — потоки человека,
          // а не студенты: следующего для итога нет.
          ...(params.userId !== undefined
            ? { userId: params.userId }
            : data.place?.nextId === undefined
              ? {}
              : { nextStudentId: data.place.nextId }),
        }),
    },
    profile: {
      done: ({ data }) =>
        ProfileScreenDef.at({ userId: this.shownPerson(data).uuid }),
    },
    reviews: {
      done: ({ data }) =>
        ProfileReviewsScreenDef.at({
          userId: this.shown(data).userId,
          streamId: this.shown(data).streamId,
          role: 'student',
          page: 0,
        }),
    },
    compare: {
      done: ({ params }) =>
        StreamCompareScreenDef.at({
          streamId: this.streamOf(params),
          ...(params.showLeft === true ? { showLeft: true } : {}),
        }),
    },
    mentoring: {
      done: ({ params }) =>
        ProfileMentoringScreenDef.at({
          userId: this.userOf(params),
          page: 0,
        }),
    },
    authoring: {
      done: ({ params }) =>
        ProfileAuthoringScreenDef.at({
          userId: this.userOf(params),
          page: 0,
        }),
    },
    showLeft: {
      done: ({ params, data }) =>
        this.streamCard(this.streamOf(params), data.student?.studentId, true),
    },
    hideLeft: {
      // Выбывший без фильтра на карточке не остаётся: канонический адрес — первый из остальных.
      done: ({ params, data }) =>
        this.streamCard(
          this.streamOf(params),
          data.student?.state === 'left' ? undefined : data.student?.studentId,
          false,
        ),
    },
    stream: {
      done: ({ data }) =>
        StreamCardScreenDef.at({ streamId: this.shown(data).streamId }),
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: this.streamOf(params) }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    reinstate: ({ data }) =>
      Visible.when(data.student?.state === 'left' && data.canReinstate),
    prev: ({ data }) => Visible.when(data.place?.prevId !== undefined),
    next: ({ data }) => Visible.when(data.place?.nextId !== undefined),
    progress: ({ data }) =>
      Visible.when(data.entry === 'stream' && data.student !== undefined),
    stream: ({ data }) =>
      Visible.when(data.entry === 'person' && data.student !== undefined),
    result: ({ data }) =>
      Visible.when(
        data.student !== undefined &&
          data.canManage &&
          data.student.state !== 'left',
      ),
    profile: ({ data }) => Visible.when(data.student?.person !== undefined),
    reviews: ({ data }) => Visible.when((data.student?.reviews ?? 0) > 0),
    compare: ({ data }) =>
      Visible.when(data.entry === 'stream' && data.student !== undefined),
    showLeft: ({ params, data }) =>
      Visible.when((data.summary?.left ?? 0) > 0 && params.showLeft !== true),
    hideLeft: ({ params, data }) =>
      Visible.when((data.summary?.left ?? 0) > 0 && params.showLeft === true),
    toStream: ({ data }) => Visible.when(data.entry === 'stream'),
    ...ProfileWindows.switches('student'),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    if (params.userId !== undefined) {
      return this.loadByPerson(read, params, params.userId);
    }
    if (params.streamId !== undefined) {
      return this.loadByStream(read, params, params.streamId);
    }
    return err(StudentErrors.NOT_FOUND.make());
  }

  /** Вход А: шапка потока, список студентов и блок текущего. */
  private async loadByStream(
    read: Read,
    params: Params,
    streamId: string,
  ): Promise<Result<Data, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const progress = await read(GetStreamProgressUcDef, { streamId });
    if (!progress.ok) return progress;

    const header = {
      entry: 'stream' as const,
      streamTitle: stream.value.title,
      statusLabel: StreamStatusMarks.label(stream.value.status),
      summary: progress.value.summary,
      canManage: stream.value.canManage,
      canReinstate: stream.value.canReinstate,
    };
    const rows = progress.value.students;
    const list = this.listOf(rows, params.studentId, params.showLeft === true);
    if (params.studentId !== undefined && list.index < 0) {
      return err(StudentErrors.NOT_FOUND.make());
    }
    const current = list.rows[list.index];
    if (current === undefined) return ok(header);

    const student = await this.studentOf(
      read,
      {
        ...{ studentId: current.studentId, userId: current.userId, streamId },
        polisId: stream.value.polisId,
      },
      true,
    );
    if (!student.ok) return student;
    return ok({
      ...header,
      student: student.value,
      place: ListPlace.of(
        list.rows.map((row) => row.studentId),
        list.index,
      ),
    });
  }

  /** Вход Б: участия человека, рамка, права потока записи и блок текущей. */
  private async loadByPerson(
    read: Read,
    params: Params,
    userId: string,
  ): Promise<Result<Data, DomainError>> {
    const [study, others] = await Promise.all([
      read(GetUserStudyUcDef, { userId }),
      ProfileAchievements.load(read, userId, 'student'),
    ]);
    if (!study.ok) return study;
    if (others.silence !== undefined) return err(others.silence.refusal);

    const rows = study.value.streams;
    const index =
      params.studentId === undefined
        ? 0
        : rows.findIndex((row) => row.studentId === params.studentId);
    if (params.studentId !== undefined && index < 0) {
      return err(StudentErrors.NOT_FOUND.make());
    }
    const summary = study.value.summary;
    const header = {
      entry: 'person' as const,
      ...(summary === undefined ? {} : { frame: summary }),
      ...(others.kinds.length === 0 ? {} : { otherAchievements: others.kinds }),
    };
    const current: UserStudyRow | undefined = rows[index];
    if (current === undefined) {
      return ok({ ...header, canManage: false, canReinstate: false });
    }

    // Поток — раньше блока: число отзывов ищут в его полисе.
    const { studentId, streamId } = current;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok && Silence.is(stream.error)) return stream;
    const student = await this.studentOf(
      read,
      {
        ...{ studentId, userId, streamId },
        ...(stream.ok ? { polisId: stream.value.polisId } : {}),
      },
      false,
    );
    if (!student.ok) return student;
    return ok({
      ...header,
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      canManage: stream.ok && stream.value.canManage,
      canReinstate: stream.ok && stream.value.canReinstate,
      student: student.value,
      place: ListPlace.of(
        rows.map((row) => row.studentId),
        index,
      ),
    });
  }

  /**
   * Показанный список и место текущего студента в нём. Студент из адреса
   * остаётся в списке на своём месте порядка домена, даже если скрыт
   * фильтром; без студента в адресе текущий — первый показанный. Студента из
   * адреса нет среди записей потока — индекс `-1`.
   */
  private listOf(
    rows: readonly StreamProgressRow[],
    studentId: string | undefined,
    showLeft: boolean,
  ): { readonly rows: readonly StreamProgressRow[]; readonly index: number } {
    const shown = rows.filter(
      (row) =>
        showLeft || row.standing !== 'left' || row.studentId === studentId,
    );
    return {
      rows: shown,
      index:
        studentId === undefined
          ? shown.length > 0
            ? 0
            : -1
          : shown.findIndex((row) => row.studentId === studentId),
    };
  }

  /**
   * Блок студента: прогресс записи (обязателен), отзывы за поток и — на входе А —
   * имя человека; оба чтения декоративны. Положение и «Сейчас» (проект и урок)
   * — из прогресса записи; «Сейчас» есть только у живого участия.
   */
  private async studentOf(
    read: Read,
    target: Target,
    withPerson: boolean,
  ): Promise<Result<Student, DomainError>> {
    const [progress, person, reviews] = await Promise.all([
      read(GetStudentProgressUcDef, { studentId: target.studentId }),
      withPerson ? this.personOf(read, target.userId) : undefined,
      this.reviewsOf(read, target),
    ]);
    if (!progress.ok) return progress;
    const calc = progress.value.progress;
    if (calc === undefined) {
      return err(StreamErrors.NOT_FOUND.make({ streamId: target.streamId }));
    }
    const record = progress.value.student;
    const card = calc.card;
    const state = StudyRecordStates.of(record, calc.awaitsOutcome);
    const live = state === 'studying' || state === 'programDone';
    const project = live ? card.currentProject : undefined;
    return ok({
      studentId: target.studentId,
      userId: target.userId,
      streamId: target.streamId,
      enrolledAt: record.enrolledAt,
      ...(calc.graduatedAt === undefined
        ? {}
        : { graduatedAt: calc.graduatedAt }),
      ...(calc.studyMs === undefined ? {} : { studyMs: calc.studyMs }),
      ...reviews,
      ...(person === undefined ? {} : { person }),
      mark: StandingMarks.mark(calc.standing),
      state,
      ...StudyStatus.of(state, card, calc.pause),
      signs: record.outcome.signs,
      module: { completed: calc.module.completed, total: calc.module.total },
      projects: {
        completed: calc.projects.completed,
        total: calc.projects.total,
      },
      ...(project === undefined
        ? {}
        : {
            currentProject: {
              title: ProgramTitle.clean(project.title),
              completed: project.progress.completed,
              total: project.progress.total,
            },
          }),
      ...(!live || card.currentLesson === undefined
        ? {}
        : {
            currentLesson: {
              title: ProgramTitle.clean(card.currentLesson.title),
            },
          }),
      ...(card.medianTimeMinutes === null
        ? {}
        : { medianMinutes: card.medianTimeMinutes }),
    });
  }

  /**
   * Сколько о студенте сказали за поток — ментор и соученики. Полис потока
   * неизвестен — узнать негде: это «не получено», а не ноль.
   */
  private async reviewsOf(read: Read, target: Target): Promise<ReviewsCount> {
    if (target.polisId === undefined)
      return { reviews: 0, reviewsSilent: true };
    return new ReviewCardFeed(read, {
      personIds: [target.userId],
      polisIds: [target.polisId],
      asCodes: ['student', 'classmate'],
    }).count();
  }

  /** Человек студента; чтение отказало или профиля нет — `undefined` (ERR-07). */
  private async personOf(
    read: Read,
    userId: string,
  ): Promise<NamedPersonVo | undefined> {
    const people = await People.readOrNone(read, [userId]);
    return people.personOf(userId);
  }

  /** Поток адреса входа А: действия «по потоку» скрыты на входе Б, вызов без потока — дефект кода. */
  private streamOf(params: Params): string {
    return CardGuard.required(params.streamId, 'studentCard', 'потока');
  }

  /** Человек адреса входа Б: окна скрыты на входе А, вызов без человека — дефект кода. */
  private userOf(params: Params): string {
    return CardGuard.required(params.userId, 'studentCard', 'человека');
  }

  /** Человек показанного студента: «Профиль» без него скрыт, вызов без человека — дефект кода. */
  private shownPerson(data: Data): NamedPersonVo {
    return CardGuard.required(
      this.shown(data).person,
      'studentCard',
      'человека',
    );
  }

  /** Показанный студент: действия карточки без него скрыты, вызов без студента — дефект кода. */
  private shown(data: Data): Student {
    return CardGuard.required(data.student, 'studentCard', 'студента');
  }

  /** Карточка показанной записи с тем же входом и фильтром: после возврата и при гонке. */
  private shownCard(params: Params, data: Data): Transition {
    return this.cardOf(params, this.shown(data).studentId);
  }

  /** Карточка записи `studentId` того же входа: потока и фильтра (А) или человека (Б). */
  private cardOf(params: Params, studentId: string): Transition {
    return params.userId === undefined
      ? this.streamCard(
          this.streamOf(params),
          studentId,
          params.showLeft === true,
        )
      : StudentCardScreenDef.at({ userId: params.userId, studentId });
  }

  private streamCard(
    streamId: string,
    studentId: string | undefined,
    showLeft: boolean,
  ): Transition {
    return StudentCardScreenDef.at({
      streamId,
      ...(studentId === undefined ? {} : { studentId }),
      ...(showLeft ? { showLeft } : {}),
    });
  }
}
