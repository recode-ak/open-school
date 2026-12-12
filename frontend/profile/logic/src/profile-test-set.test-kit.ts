import {
  OpenSchoolUiSetDef,
  ProfileUiModuleDef,
  StreamsUiModuleDef,
} from '@o-scl/ui';
import { AppCodeLoaders, UiSetDef } from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import { ProfileCodes } from './profile-codes';

/** Адрес группы сообщества, который сборка передаёт коду профиля. */
export const COMMUNITY_URL = 'https://t.me/+communityInvite';

/** Название школы, которое сборка передаёт коду профиля. */
export const SCHOOL_NAME = 'U7 School';

/**
 * Зона школы, которую сборка передаёт коду профиля. Нарочно не первая в списке
 * городов: зона школы берётся из сведений сборки, а не из порядка списка.
 */
export const SCHOOL_TIME_ZONE = 'Asia/Almaty';

/**
 * Набор `profile` под именем и приложением полного набора: тесты кода экрана
 * не зависят от прочих модулей (UI-06). Экраны профиля ведут друг к другу и
 * в `streams` (поток, студенты потока): код `streams` в тесте не открывается,
 * адрес перехода — открывается.
 */
export class ProfileTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description: 'Набор профиля для тестов кода профиля.',
    app: OpenSchoolUiSetDef.app,
    modules: [ProfileUiModuleDef, StreamsUiModuleDef],
  });

  private constructor() {}

  /** Реестр кода набора: настоящий код профиля с данными сборки теста, пустой — для `streams`. */
  static codes(): AppCodeLoaders {
    return AppCodeLoaders.ofSet(ProfileTestSet.SET, [
      ProfileCodes.of({
        communityUrl: COMMUNITY_URL,
        schoolName: SCHOOL_NAME,
        schoolTimeZone: SCHOOL_TIME_ZONE,
      }),
      ForeignCodes.of(StreamsUiModuleDef),
    ]);
  }
}
