import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import type { ReadPort } from 'dmg-ui';

type CourseRead = ReadPort<{
  readonly reads: readonly [typeof GetCourseUcDef];
}>;

/** Название курса в текстах об анкете: оно только украшает, поэтому отказ чтения — без него. */
export class CourseTitle {
  private constructor() {}

  static async of(
    courseId: string,
    read: CourseRead,
  ): Promise<string | undefined> {
    const course = await read(GetCourseUcDef, { courseId });
    return course.ok ? course.value.title : undefined;
  }
}
