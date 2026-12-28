import {
  ContactNick,
  People,
  ProfileAchievements,
  ProfileWindows,
  Visible,
} from '@o-scl/fe-app';
import {
  ProfileAuthoringScreenDef,
  ProfileMentoringScreenDef,
  ProfileScreenDef,
  StudentCardScreenDef,
  TimeZoneScreenDef,
} from '@o-scl/ui';
import { type DomainError, err, ok, type Result } from 'dmg-core';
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
 * действия владельца. Человек — обязательное чтение (`People`): его нет,
 * он недоступен или чтение отказало — отказ экрана. Остальные идут параллельно и декоративны:
 * отказ скрывает строку сводки участия, молчание сервиса потоков — называет её
 * неполученной. Сводка — `ProfileAchievements`.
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

    const [people, earned] = await Promise.all([
      People.read(read, [userId]),
      ProfileAchievements.load(read, userId),
    ]);
    if (!people.ok) return people;
    const person = people.value.contactOf(userId);
    const createdAt = people.value.registeredAt(userId);
    if (person === undefined || createdAt === undefined) {
      return err(people.value.refusalOf(userId));
    }

    return ok({
      person,
      createdAt,
      owner: userId === context.subject.uuid,
      participation: earned.participation,
      ...(earned.silence === undefined
        ? {}
        : { silentKinds: earned.silence.kinds }),
      communityUrl: this.facts.communityUrl,
      schoolName: this.facts.schoolName,
    });
  }
}
