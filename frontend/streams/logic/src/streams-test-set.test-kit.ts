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
import { streamsCodes } from './streams-codes';

/** Ссылка на сообщество школы в заглушке: источник — параметр фабрики `streamsCodes`. */
export const COMMUNITY_URL = 'https://t.me/+school';

/**
 * Набор `streams` под именем и приложением полного набора: тесты кода экранов
 * не зависят от прочих модулей (UI-06). Переходы карточки на отзывы потока
 * и программу ведут в чужие модули, поэтому в наборе и они — с пустым
 * реестром: код чужого экрана в тесте не открывается, адрес перехода —
 * открывается.
 */
export class StreamsTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор потоков и отзывов для тестов кода потоков.',
    app: OpenSchoolUiSetDef.app,
    modules: [
      StreamsUiModuleDef,
      PeerReviewUiModuleDef,
      LearningUiModuleDef,
      MentoringUiModuleDef,
      ProfileUiModuleDef,
    ],
  });

  private constructor() {}

  /** Реестр кода набора: настоящий для потоков, пустой для чужих модулей. */
  static codes(now?: () => number): AppCodeLoaders {
    return AppCodeLoaders.ofSet(StreamsTestSet.SET, [
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: 'Asia/Oral',
        ...(now === undefined ? {} : { now }),
      }),
      ForeignCodes.of(PeerReviewUiModuleDef),
      ForeignCodes.of(LearningUiModuleDef),
      ForeignCodes.of(MentoringUiModuleDef),
      ForeignCodes.of(ProfileUiModuleDef),
    ]);
  }
}
