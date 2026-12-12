import {
  CoursesUiModuleDef,
  HomeUiModuleDef,
  LearningUiModuleDef,
  MentoringUiModuleDef,
  OpenSchoolUiSetDef,
  ProfileUiModuleDef,
  SchoolUiModuleDef,
  TasksUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { homeCodes } from './home-codes';

/**
 * Набор `home` под именем и приложением полного набора: тесты кода экрана не
 * зависят от прочих модулей (UI-06). Двери меню ведут в школу, курсы, учёбу,
 * мои задачи, менторинг и профиль — чужие модули, поэтому в наборе и они, с пустым
 * реестром: код чужого экрана в тесте не открывается, адрес перехода —
 * открывается.
 */
export class HomeTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор главного меню и его дверей для тестов кода меню.',
    app: OpenSchoolUiSetDef.app,
    modules: [
      HomeUiModuleDef,
      SchoolUiModuleDef,
      CoursesUiModuleDef,
      LearningUiModuleDef,
      MentoringUiModuleDef,
      ProfileUiModuleDef,
      TasksUiModuleDef,
    ],
  });

  private constructor() {}

  /** Реестр кода набора: настоящий для меню, пустой для чужих модулей. */
  static codes(): AppCodeLoaders {
    return AppCodeLoaders.ofSet(HomeTestSet.SET, [
      homeCodes(),
      ForeignCodes.of(SchoolUiModuleDef),
      ForeignCodes.of(CoursesUiModuleDef),
      ForeignCodes.of(LearningUiModuleDef),
      ForeignCodes.of(MentoringUiModuleDef),
      ForeignCodes.of(ProfileUiModuleDef),
      ForeignCodes.of(TasksUiModuleDef),
    ]);
  }
}
