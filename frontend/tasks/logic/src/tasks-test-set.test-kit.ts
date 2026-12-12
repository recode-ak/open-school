import {
  OpenSchoolUiSetDef,
  ProfileUiModuleDef,
  QuestionnaireUiModuleDef,
  TasksUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { tasksCodes } from './tasks-codes';

/**
 * Набор `tasks` под именем и приложением полного набора: тесты кода экрана не
 * зависят от прочих модулей (UI-06). «Профиль» и «Продолжить анкету» карточки
 * ведут в чужие модули, поэтому в наборе и они — с пустым реестром: код
 * чужого экрана в тесте не открывается, адрес перехода — открывается.
 */
export class TasksTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор «Моих задач», профиля и анкеты для тестов кода задач.',
    app: OpenSchoolUiSetDef.app,
    modules: [TasksUiModuleDef, ProfileUiModuleDef, QuestionnaireUiModuleDef],
  });

  private constructor() {}

  /** Реестр кода набора на часах `now`: настоящий для задач, пустой для профиля и анкеты. */
  static codes(now: () => number): AppCodeLoaders {
    return AppCodeLoaders.ofSet(TasksTestSet.SET, [
      tasksCodes({ now }),
      ForeignCodes.of(ProfileUiModuleDef),
      ForeignCodes.of(QuestionnaireUiModuleDef),
    ]);
  }
}
