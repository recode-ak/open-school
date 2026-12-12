import {
  CoursesUiModuleDef,
  OpenSchoolUiSetDef,
  QuestionnaireUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { questionnaireCodes } from './questionnaire-codes';

/**
 * Набор `questionnaire` под именем и приложением полного набора: тесты кода
 * экрана и уведомлений не зависят от прочих модулей набора (UI-06). Ссылка
 * уведомления «анкета закрыта» ведёт на экран желания курса, поэтому в наборе
 * и модуль курсов — с пустым реестром: код чужого экрана в тесте не
 * открывается, адрес перехода — открывается. Восьмая копия `foreign`
 * (DISC-UI-15): общий помощник появится вместе с `CodeLoaders.unused` пакета.
 */
export class QuestionnaireTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор анкеты и курсов для тестов кода анкеты.',
    app: OpenSchoolUiSetDef.app,
    modules: [QuestionnaireUiModuleDef, CoursesUiModuleDef],
  });

  private constructor() {}

  /** Реестр кода набора: настоящий для анкеты, пустой для чужих модулей. */
  static codes(): AppCodeLoaders {
    return AppCodeLoaders.ofSet(QuestionnaireTestSet.SET, [
      questionnaireCodes(),
      ForeignCodes.of(CoursesUiModuleDef),
    ]);
  }
}
