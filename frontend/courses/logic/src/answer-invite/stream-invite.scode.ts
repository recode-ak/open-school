import {
  type CourseView,
  GetCourseUcDef,
  GetModuleUcDef,
} from '@o-scl/domain/course/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { ListUserWishesUcDef } from '@o-scl/domain/wish/contract';
import {
  ContactNick,
  ProfilePerson,
  TelegramNicks,
  Visible,
} from '@o-scl/fe-app';
import {
  CourseWishScreenDef,
  ModuleWishScreenDef,
  StreamEnrollScreenDef,
  StreamInviteScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { CoursesSubject } from '../shared/courses-subject';
import { TargetWish } from '../shared/target-wish';
import type { WishTarget } from '../shared/target-wish.types';

type Invite = typeof StreamInviteScreenDef;
type InviteData = DataOf<Invite>;

/**
 * Код `streamInvite`: данные читаются при открытии, поэтому набор и право
 * отмены свежие; отмена — переход на экран желания цели. Профиль ментора
 * необязателен: без него экран открывается без строки «Ментор»; с ним ментор
 * идёт в данные вместе с адресом сообщества — связь с ним строит вид. Ник
 * ментора — `TelegramNicks`; отказ его чтения — ментор без ника.
 */
export class StreamInviteScreenCode extends ScreenCode<Invite, CoursesSubject> {
  /** @param communityUrl Группа сообщества школы: связь с ментором без ника. */
  constructor(private readonly communityUrl: string) {
    super();
  }

  override readonly actions: Partial<ActionSteps<Invite, CoursesSubject>> = {
    enroll: {
      done: ({ params }) =>
        StreamEnrollScreenDef.at({ streamId: params.streamId }),
    },
    cancelWish: {
      done: ({ params }) =>
        params.kind === 'course'
          ? CourseWishScreenDef.at({ courseId: params.targetId })
          : ModuleWishScreenDef.at({ moduleId: params.targetId }),
    },
    mainMenu: { done: () => StreamInviteScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<
    AvailabilityFns<Invite, CoursesSubject>
  > = {
    community: ({ data }) =>
      Visible.when(
        data.mentor !== undefined && !ContactNick.has(data.mentor.person),
      ),
    enroll: ({ data }) =>
      data.acceptsEntry
        ? Availability.yes()
        : Availability.disabled('Набор на поток закрыт'),
    cancelWish: ({ data }) =>
      data.canCancel ? Availability.yes() : Availability.hidden(),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Invite, CoursesSubject>): Promise<
    Result<InviteData, DomainError>
  > {
    if (context.subject === undefined) {
      throw new Error('streamInvite без субъекта');
    }
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const target: WishTarget =
      params.kind === 'course'
        ? { kind: 'course', courseId: params.targetId }
        : { kind: 'module', moduleId: params.targetId };
    const title = await StreamInviteScreenCode.titleOf(read, target);
    if (!title.ok) return title;
    const wishes = await read(ListUserWishesUcDef, {});
    if (!wishes.ok) return wishes;
    const userIds = [stream.value.mentorId];
    const [mentor, nicks] = await Promise.all([
      read(GetUsersByIdsUcDef, { userIds }),
      TelegramNicks.read(read, userIds),
    ]);
    const profile = mentor.ok ? mentor.value[0] : undefined;
    return ok({
      kind: params.kind,
      title: title.value,
      stream: stream.value.title,
      start: stream.value.startDate,
      requiresEnrollmentKey: stream.value.requiresEnrollmentKey,
      isEnrolling: stream.value.isEnrolling,
      acceptsEntry: stream.value.acceptsEntry,
      ...(profile === undefined
        ? {}
        : {
            mentor: {
              person: ProfilePerson.of(profile, nicks.of(profile.uuid)),
              communityUrl: this.communityUrl,
            },
          }),
      canCancel: TargetWish.of(wishes.value, context.subject.uuid, target)
        .canCancel,
    });
  }

  /** Название цели желания: курс или модуль по виду. */
  private static async titleOf(
    read: LoadContext<Invite, CoursesSubject>['read'],
    target: WishTarget,
  ): Promise<Result<string, DomainError>> {
    if (target.kind === 'course') {
      const course: Result<CourseView, DomainError> = await read(
        GetCourseUcDef,
        { courseId: target.courseId },
      );
      return course.ok ? ok(course.value.title) : course;
    }
    const module = await read(GetModuleUcDef, { moduleId: target.moduleId });
    return module.ok ? ok(module.value.title) : module;
  }
}
