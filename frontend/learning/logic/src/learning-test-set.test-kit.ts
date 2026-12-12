import {
  LearningUiModuleDef,
  MentoringUiModuleDef,
  OpenSchoolUiSetDef,
  PeerReviewUiModuleDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { learningCodes } from './learning-codes';

/**
 * Набор `learning` под именем и приложением полного набора: тесты кода экранов
 * не зависят от прочих модулей (UI-06). «⬅️ К потоку», итог, история шагов и хаб отзывов ведут
 * в чужие модули, поэтому в наборе и они — с пустым реестром: код чужого экрана в тесте не
 * открывается, адрес перехода — открывается.
 */
export class LearningTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор учёбы и потоков для тестов кода программы.',
    app: OpenSchoolUiSetDef.app,
    modules: [
      LearningUiModuleDef,
      StreamsUiModuleDef,
      MentoringUiModuleDef,
      PeerReviewUiModuleDef,
    ],
  });

  private constructor() {}

  /** Реестр кода набора: настоящий для учёбы, пустой для чужих модулей. */
  static codes(): AppCodeLoaders {
    return AppCodeLoaders.ofSet(LearningTestSet.SET, [
      learningCodes(),
      ForeignCodes.of(StreamsUiModuleDef),
      ForeignCodes.of(MentoringUiModuleDef),
      ForeignCodes.of(PeerReviewUiModuleDef),
    ]);
  }
}
