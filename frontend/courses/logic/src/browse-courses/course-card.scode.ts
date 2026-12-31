import {
  type CourseView,
  GetCourseUcDef,
  ListCoursesUcDef,
} from '@o-scl/domain/course/contract';
import { ListUserWishesUcDef } from '@o-scl/domain/wish/contract';
import { CardGuard, Visible } from '@o-scl/fe-app';
import {
  CourseCardScreenDef,
  CourseWishScreenDef,
  ModuleCardScreenDef,
  NOT_NOW_TEXTS,
  QuestionnaireScreenDef,
  StageCardScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  type ReadPort,
  ScreenCode,
} from 'dmg-ui';
import { CourseProgram } from '../shared/course-program';
import type { CoursesSubject } from '../shared/courses-subject';
import { ModuleRows } from '../shared/module-rows';
import { PublishedCatalog } from '../shared/published-catalog';
import { TargetWish } from '../shared/target-wish';

type Card = typeof CourseCardScreenDef;
type CardData = DataOf<Card>;

/**
 * Код карточки курса: этапы курса или модули программы, листание курсов,
 * желание пройти. Курса нет в каталоге — данных карточки нет; отказ чтения
 * закрывает экран.
 */
export class CourseCardScreenCode extends ScreenCode<Card, CoursesSubject> {
  override readonly actions: Partial<ActionSteps<Card, CoursesSubject>> = {
    openStage: {
      done: ({ data, input }) =>
        StageCardScreenDef.at({
          courseId: CourseCardScreenCode.card(data).courseId,
          stage: input.stage,
        }),
    },
    openModule: {
      done: ({ data, input }) =>
        ModuleCardScreenDef.at({
          courseId: CourseCardScreenCode.card(data).courseId,
          moduleId: input.moduleId,
        }),
    },
    prev: {
      done: ({ data }) =>
        CourseCardScreenDef.at({
          courseId: CardGuard.neighbor(
            CourseCardScreenCode.card(data).prevId,
            'courseCard',
          ),
        }),
    },
    next: {
      done: ({ data }) =>
        CourseCardScreenDef.at({
          courseId: CardGuard.neighbor(
            CourseCardScreenCode.card(data).nextId,
            'courseCard',
          ),
        }),
    },
    want: {
      command: ({ data }) => ({
        courseId: CourseCardScreenCode.card(data).courseId,
      }),
      done: ({ data }, output) =>
        output.questionnaireId === undefined
          ? CourseWishScreenDef.at({
              courseId: CourseCardScreenCode.card(data).courseId,
            })
          : QuestionnaireScreenDef.at({
              questionnaireId: output.questionnaireId,
              intro: true,
            }),
      caught: ({ params, data }, { code }) => {
        const { courseId } = CourseCardScreenCode.card(data);
        return Object.hasOwn(NOT_NOW_TEXTS, code)
          ? {
              to: CourseCardScreenDef.at(params),
              note: CourseCardScreenDef.notes.notNow.with(),
            }
          : CourseWishScreenDef.at({ courseId });
      },
    },
    myWish: {
      done: ({ data }) =>
        CourseWishScreenDef.at({
          courseId: CourseCardScreenCode.card(data).courseId,
        }),
    },
    mainMenu: { done: () => CourseCardScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<
    AvailabilityFns<Card, CoursesSubject>
  > = {
    openStage: ({ data }) =>
      Visible.when((data.course?.stageRows.length ?? 0) > 0),
    openModule: ({ data }) =>
      Visible.when((data.course?.moduleRows.length ?? 0) > 0),
    prev: ({ data }) => Visible.when(data.course?.prevId !== undefined),
    next: ({ data }) => Visible.when(data.course?.nextId !== undefined),
    want: ({ data }) => Visible.when(data.course?.canWant === true),
    myWish: ({ data }) => Visible.when(data.course?.canWant === false),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Card, CoursesSubject>): Promise<
    Result<CardData, DomainError>
  > {
    const listed = await read(ListCoursesUcDef, {});
    if (!listed.ok) return listed;
    const catalog = PublishedCatalog.of(listed.value);
    const found = await CourseCardScreenCode.course(
      params.courseId,
      catalog,
      read,
    );
    if (!found.ok) return found;
    const course = found.value;
    if (course === undefined) return ok({});
    const wishes = await read(ListUserWishesUcDef, {});
    if (!wishes.ok) return wishes;
    const subject = context.subject;
    if (subject === undefined) throw new Error('courseCard без субъекта');
    const program = CourseProgram.of(course);
    const wish = TargetWish.of(wishes.value, subject.uuid, {
      kind: 'course',
      courseId: course.uuid,
    });
    const stageTitle = program.stageTitle;
    return ok({
      course: {
        courseId: course.uuid,
        title: program.title,
        ...catalog.place(course.uuid),
        ...(stageTitle === undefined ? {} : { stageTitle }),
        stageRows: program.showsStages ? program.stageRows : [],
        moduleRows: program.showsStages
          ? []
          : await ModuleRows.of(program.ownModuleIds, read),
        canWant: wish.canWant,
      },
    });
  }

  /** Карточка курса для шагов действий: доступные действия приходят с ней. */
  private static card(data: CardData): NonNullable<CardData['course']> {
    return CardGuard.required(data.course, 'courseCard', 'карточки');
  }

  /** Курс адреса; без `courseId` — первый опубликованный, вне списка — `getCourse`. */
  private static async course(
    courseId: string | undefined,
    catalog: PublishedCatalog,
    read: ReadPort<Card>,
  ): Promise<Result<CourseView | undefined, DomainError>> {
    if (courseId === undefined) return ok(catalog.first);
    const listedCourse = catalog.course(courseId);
    if (listedCourse !== undefined) return ok(listedCourse);
    const read1 = await read(GetCourseUcDef, { courseId });
    return read1.ok ? ok(read1.value) : read1;
  }
}
