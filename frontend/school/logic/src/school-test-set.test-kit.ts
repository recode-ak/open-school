import {
  OpenSchoolAgentUi,
  OpenSchoolUiSetDef,
  SchoolUiModuleDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { SchoolCodes } from './school-codes';
import type { SchoolFacts } from './school-facts.types';

/**
 * Набор `school` под именем и приложением полного набора: тесты кода экранов
 * не зависят от прочих модулей набора (UI-06). Хаб ведёт в каталог потоков,
 * рассказ об агенте — в разговор, поэтому в наборе и эти модули — с пустым
 * реестром: код чужого экрана в тесте не открывается, адрес перехода — открывается.
 */
export class SchoolTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор школы, потоков и агента для тестов кода школы.',
    app: OpenSchoolUiSetDef.app,
    modules: [SchoolUiModuleDef, StreamsUiModuleDef, OpenSchoolAgentUi.module],
  });

  private constructor() {}

  /** Реестр кода набора над сведениями школы. */
  static codes(facts: SchoolFacts): AppCodeLoaders {
    return AppCodeLoaders.ofSet(SchoolTestSet.SET, [
      SchoolCodes.of(facts),
      ForeignCodes.of(StreamsUiModuleDef),
      ForeignCodes.of(OpenSchoolAgentUi.module),
    ]);
  }
}
