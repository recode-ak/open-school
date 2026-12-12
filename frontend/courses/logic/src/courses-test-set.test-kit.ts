import {
  CoursesUiModuleDef,
  OpenSchoolUiSetDef,
  QuestionnaireUiModuleDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { coursesCodes } from './courses-codes';

/** Ссылка на сообщество школы в заглушке: источник — параметр фабрики `coursesCodes`. */
export const COMMUNITY_URL = 'https://t.me/+school';

/**
 * Набор `courses` под именем и приложением полного набора: тесты кода экранов
 * не зависят от прочих модулей набора (UI-06). Приглашение ведёт переходом на
 * экран записи на поток, поэтому в наборе и модуль потоков — с пустым
 * реестром; так же модуль анкеты, на экран которого ведёт «Хочу»: код
 * чужого экрана в тесте не открывается, адрес перехода — открывается.
 */
export class CoursesTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор курсов и потоков для тестов кода курсов.',
    app: OpenSchoolUiSetDef.app,
    modules: [CoursesUiModuleDef, StreamsUiModuleDef, QuestionnaireUiModuleDef],
  });

  private constructor() {}

  /** Реестр кода набора. */
  static codes(): AppCodeLoaders {
    return AppCodeLoaders.ofSet(CoursesTestSet.SET, [
      coursesCodes({ communityUrl: COMMUNITY_URL }),
      ForeignCodes.of(StreamsUiModuleDef),
      ForeignCodes.of(QuestionnaireUiModuleDef),
    ]);
  }
}
