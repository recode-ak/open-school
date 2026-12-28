/**
 * Контракт модуля course: вход для других модулей (D-42) — определения UC
 * через фасад `Facade<typeof CourseModuleDef>` (D-43), общие типы и схемы
 * снимка; Ar, Policy и DQS — по нужде зависимых (D-45, D-69).
 */
export type { ContentSnapshot } from './content-snapshot';
export { ContentSnapshotVo } from './content-snapshot';
export { ContentSnapshotTree } from './content-snapshot-tree';
export type { CourseStage } from './course/course.ar';
export { CourseView } from './course/course.ar';
export { CourseErrors } from './course/course.errors';
export { GetCourseUcDef } from './course/uc/get-course.uc';
export { GetCourseByModuleUcDef } from './course/uc/get-course-by-module.uc';
export {
  type CourseEnrollment,
  GetCourseEnrollmentUcDef,
} from './course/uc/get-course-enrollment.uc';
export {
  type CoursesIncludingModule,
  GetCoursesIncludingModuleUcDef,
} from './course/uc/get-courses-including-module.uc';
export {
  type CoursesStartingWithModule,
  GetCoursesStartingWithModuleUcDef,
} from './course/uc/get-courses-starting-with-module.uc';
export {
  GetModuleEnrollmentUcDef,
  type ModuleEnrollment,
} from './course/uc/get-module-enrollment.uc';
export {
  GetModulePlaceUcDef,
  type ModulePlace,
} from './course/uc/get-module-place.uc';
export {
  GetModulePrerequisiteUcDef,
  type ModulePrerequisite,
} from './course/uc/get-module-prerequisite.uc';
export {
  GetSameModulesUcDef,
  type SameModules,
} from './course/uc/get-same-modules.uc';
export { ListCoursesUcDef } from './course/uc/list-courses.uc';
export { CourseModuleDef } from './course.module';
export type { LessonView } from './lesson/lesson.ar';
export { LessonErrors } from './lesson/lesson.errors';
export { GetLessonUcDef } from './lesson/uc/get-lesson.uc';
/**
 * Агрегат модуля для клиента: `ModuleAr.readonly(view)` — вопросы к выходу
 * `getModule` без мутаций. Потребитель — строки модулей каталога (`ModuleRows`
 * во `frontend/courses/logic`): число опубликованных проектов без снимка.
 */
export {
  ModuleAr,
  type ModuleSummary,
  type ModuleView,
} from './module/module.ar';
export { ModuleErrors } from './module/module.errors';
export { GetModuleUcDef } from './module/uc/get-module.uc';
export { GetModuleSnapshotUcDef } from './module/uc/get-module-snapshot.uc';
/** Кто: `createStream` и `finishPolisSteps` модуля stream. Зачем: имя полиса потока. */
export { GetModuleTitleUcDef } from './module/uc/get-module-title.uc';
export { ListModulesUcDef } from './module/uc/list-modules.uc';
export { StepView } from './step/step.ar';
export { StepErrors } from './step/step.errors';
export { GetSnapshotStepsUcDef } from './step/uc/get-snapshot-steps.uc';
export { GetStepUcDef } from './step/uc/get-step.uc';
export {
  GetStepsByLessonsUcDef,
  type StepsByLesson,
  StepsByLessonVo,
} from './step/uc/get-steps-by-lessons.uc';
