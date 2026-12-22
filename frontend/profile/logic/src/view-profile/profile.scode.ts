import { GetUserUcDef } from '@o-scl/domain/user/contract';
import {
  ContactNick,
  ProfileAchievements,
  ProfilePerson,
  ProfileWindows,
  TelegramNicks,
  Visible,
} from '@o-scl/fe-app';
import {
  ProfileAuthoringScreenDef,
  ProfileMentoringScreenDef,
  ProfileScreenDef,
  StudentCardScreenDef,
  TimeZoneScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { ProfileFacts } from '../profile-facts.types';
import type { ProfileSubject } from '../profile-subject.types';

type Screen = typeof ProfileScreenDef;

/**
 * Код карточки «Профиль»: цель — `userId` адреса, без него — субъект; свой —
 * цель совпала с субъектом. Данные от «свой» не зависят: от него только
 * действия владельца. Запись человека — обязательное чтение, остальные
 * идут параллельно и декоративны: отказ скрывает строку сводки участия, отказ
 * ников — карточка как без ника. Сводка участия — `ProfileAchievements`, ник —
 * `TelegramNicks`.
 *
 * @see ./profile.scode.test.ts
 */
export class ProfileScreenCode extends ScreenCode<Screen, ProfileSubject> {
  override readonly actions: Partial<ActionSteps<Screen, ProfileSubject>> = {
    rename: { done: () => ProfileScreenDef.exits.renamed.with() },
    timeZone: { done: () => TimeZoneScreenDef.at({}) },
    study: {
      done: ({ data }) => StudentCardScreenDef.at({ userId: data.person.uuid }),
    },
    mentoring: {
      done: ({ data }) =>
        ProfileMentoringScreenDef.at({ userId: data.person.uuid, page: 0 }),
    },
    authoring: {
      done: ({ data }) =>
        ProfileAuthoringScreenDef.at({ userId: data.person.uuid, page: 0 }),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Screen, ProfileSubject>
  > = {
    rename: ({ data }) => Visible.when(data.owner),
    timeZone: ({ data }) => Visible.when(data.owner),
    community: ({ data }) =>
      Visible.when(!data.owner && !ContactNick.has(data.person)),
    ...ProfileWindows.availability(),
  };

  constructor(private readonly facts: ProfileFacts) {
    super();
  }

  override async load({
    params,
    read,
    context,
  }: LoadContext<Screen, ProfileSubject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    if (context.subject === undefined) throw new Error('profile без субъекта');
    const userId = params.userId ?? context.subject.uuid;

    const [user, earned, nicks] = await Promise.all([
      read(GetUserUcDef, { uuid: userId }),
      ProfileAchievements.load(read, userId),
      TelegramNicks.read(read, [userId]),
    ]);
    if (!user.ok) return user;

    return ok({
      person: ProfilePerson.of(user.value, nicks.of(userId)),
      createdAt: user.value.createdAt,
      owner: userId === context.subject.uuid,
      participation: earned.participation,
      communityUrl: this.facts.communityUrl,
      schoolName: this.facts.schoolName,
    });
  }
}
