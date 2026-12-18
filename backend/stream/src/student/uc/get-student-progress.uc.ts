import {
  GetStudentProgressUcDef,
  SchoolDay,
  StreamMembersDqs,
  type StreamModuleDef,
  StudentErrors,
  StudentIdleFacts,
  StudentProgressDqs,
} from '@o-scl/domain/stream';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof GetStudentProgressUcDef>;

/**
 * Запись студента и расчёты по снимку контента потока (`StudentProgressDqs`).
 * Отставание в карточке — из `StreamMembersDqs.roster` по студентам потока.
 * Потока нет — `progress` не заполняется. Прогресс виден любому (`allowAll`):
 * пауза — состояние без сроков «📅» и менторских полей (они — `getStudentIdle`).
 */
export class GetStudentProgressUc extends UseCaseFromDef<
  typeof GetStudentProgressUcDef,
  StreamDeps,
  undefined,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetStudentProgressUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(
    { studentId, stepId, lessonId }: Input,
    _: undefined,
    __: UnitOfWork,
  ) {
    const { students, streams, schoolZone } = this.resolve;
    const student = await students.findById(studentId);
    if (!student) return StudentErrors.NOT_FOUND.err();
    const view = student.viewAt(this.now());
    const stream = await streams.findById(view.streamId);
    if (!stream) return ok({ student: view });

    // Медиана отставания — по учащимся потока, поэтому нужен весь состав.
    const lag = new StreamMembersDqs(
      stream,
      await students.findByStream(stream.uuid),
    )
      .roster(this.now())
      .find((row) => row.studentId === student.uuid);

    const dqs = new StudentProgressDqs(stream.view().contentSnapshot, student);
    const studyMs = dqs.studyTime();
    const graduatedAt = student.graduatedAt();
    const awaitsOutcome = dqs.awaitsOutcome();
    const day = new SchoolDay(schoolZone);
    const awaitsOutcomeSince = awaitsOutcome
      ? student.programDoneAt()
      : undefined;
    return ok({
      student: view,
      progress: {
        module: dqs.computeProgress(),
        projects: dqs.computeStreamProjectProgress(),
        awaitsOutcome,
        ...(awaitsOutcomeSince === undefined ? {} : { awaitsOutcomeSince }),
        days: dqs.daysInStudy(day, this.now()),
        ...(studyMs === undefined ? {} : { studyMs }),
        ...(graduatedAt === undefined ? {} : { graduatedAt }),
        standing: dqs.standing(this.now(), lag),
        card: dqs.computeStudentCard(this.now(), day, lag),
        pause: student.pauseState(
          this.now(),
          StudentIdleFacts.of(stream, student),
          day,
        ),
        tree: dqs.buildNavigationTree(),
        step:
          stepId === undefined
            ? undefined
            : {
                position: dqs.stepPosition(stepId) ?? undefined,
                lessonProgress: dqs.getStepLessonProgress(stepId),
              },
        lesson:
          lessonId === undefined
            ? undefined
            : (dqs.buildLessonSteps(lessonId) ?? undefined),
      },
    });
  }
}
