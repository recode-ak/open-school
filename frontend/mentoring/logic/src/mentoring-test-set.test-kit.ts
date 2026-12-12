import {
  LearningUiModuleDef,
  MentoringUiModuleDef,
  OpenSchoolUiSetDef,
  PeerReviewUiModuleDef,
  ProfileUiModuleDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { mentoringCodes } from './mentoring-codes';

/**
 * Набор `mentoring` под именем и приложением полного набора: тесты кода
 * экранов не зависят от прочих модулей (UI-06). Переходы ведут в карточку
 * потока, мастер потока, прогресс студента и хаб отзывов — чужие модули, поэтому в наборе и
 * они, с пустым реестром: код чужого экрана в тесте не открывается, адрес
 * перехода — открывается.
 */
export class MentoringTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description:
      'Набор менторинга, потоков и учёбы для тестов кода менторинга.',
    app: OpenSchoolUiSetDef.app,
    modules: [
      MentoringUiModuleDef,
      StreamsUiModuleDef,
      LearningUiModuleDef,
      PeerReviewUiModuleDef,
      ProfileUiModuleDef,
    ],
  });

  private constructor() {}

  /** Реестр кода набора: настоящий для менторинга, пустой для чужих модулей. */
  static codes(): AppCodeLoaders {
    return AppCodeLoaders.ofSet(MentoringTestSet.SET, [
      mentoringCodes(),
      ForeignCodes.of(StreamsUiModuleDef),
      ForeignCodes.of(LearningUiModuleDef),
      ForeignCodes.of(PeerReviewUiModuleDef),
      ForeignCodes.of(ProfileUiModuleDef),
    ]);
  }
}
