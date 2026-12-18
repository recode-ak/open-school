import { GetModuleUcDef } from '@o-scl/domain/course/contract';
import { ListScopeFactsUcDef } from '@o-scl/domain/peer-review/contract';
import {
  GetGroupInviteUcDef,
  GetStreamEnrollmentKeyUcDef,
  GetStreamMembersUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  CardGuard,
  ProfilePerson,
  StreamStatusMarks,
  Visible,
} from '@o-scl/fe-app';
import {
  EnrollmentRequestsScreenDef,
  MentorStreamsScreenDef,
  ProfileScreenDef,
  ScopeReviewsScreenDef,
  StreamCardScreenDef,
  StreamDetailsScreenDef,
  StreamEditScreenDef,
  StreamEnrollScreenDef,
  StreamLeftScreenDef,
  StreamNextScreenDef,
  StreamProgramScreenDef,
  StudentCardScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';
import * as v from 'valibot';
import type { StreamsSubject } from '../shared/streams-subject';
import { CompleteBlockedText } from './complete-blocked-text';
import type { CompletionBlockers } from './complete-blocked-text.types';

type Card = typeof StreamCardScreenDef;

/** Ответ управления: тот же адрес — экран остаётся и перечитывает данные. */
const stay = ({
  params,
}: {
  readonly params: { readonly streamId: string };
}): Transition => StreamCardScreenDef.at({ streamId: params.streamId });

/** Данные карточки, по которым строится причина «Поток пока не завершить». */
type BlockedData = Pick<DataOf<Card>, 'memberNames'>;

/** Словарь «студент → имя» из данных показа. */
const namesOf = ({ memberNames }: BlockedData): ReadonlyMap<string, string> =>
  new Map((memberNames ?? []).map(({ userId, name }) => [userId, name]));

/**
 * Отказ завершения после нажатия (гонка, К-14): состав — свежий из отказа
 * (`payload.pending`: заявки — числом, остальные — без итога), имена — из
 * словаря показа; заметка — та же причина, что у отключённой кнопки, карточка
 * перечитывается.
 */
const blockedOnPress = (
  {
    params,
    data,
  }: {
    readonly params: { readonly streamId: string };
    readonly data: BlockedData;
  },
  error: DomainError,
): Transition => {
  const { pending } = v.parse(
    StreamErrors.STUDENTS_IN_PROGRESS.payload,
    error.payload,
  );
  const blockers: CompletionBlockers = {
    withoutOutcome: pending
      .filter((one) => one.status !== 'requested')
      .map((one) => one.userId),
    requests: pending.filter((one) => one.status === 'requested').length,
  };
  const reason = CompleteBlockedText.of(blockers, namesOf(data));
  const to = StreamCardScreenDef.at({ streamId: params.streamId });
  return reason === undefined
    ? to
    : { to, note: StreamCardScreenDef.notes.completeBlocked.with({ reason }) };
};

/**
 * Код карточки потока: права, признаки и статус — из ответа `GetStreamUcDef`,
 * живая запись зрителя — из `GetStudentInStreamUcDef` (запись этого потока);
 * экран их не пересчитывает (D-72).
 * Отказ `GetStreamUcDef` закрывает экран, отказ декоративных чтений — нет.
 * Недоступное человеку скрыто; правка потока — отдельный экран `streamEdit`.
 * Заявки читаются только при `canDecideRequests`: их число — на кнопке
 * «📨 Заявки», отказ чтения прячет только её. «Ментор» открывает профиль
 * ментора и скрыт, пока тот не прочитан. «Завершить» вправе завершить,
 * пока кто-то мешает (`completionBlockers` из `getStream`), отключена с
 * причиной `CompleteBlockedText`; имена — словарь «студент → имя» всех
 * студентов потока одним `getUsersByIds` с ментором; отказ завершения после
 * нажатия — заметка с той же причиной по свежему составу из отказа.
 *
 * @see ./stream-card.scode.test.ts
 */
export class StreamCardScreenCode extends ScreenCode<Card, StreamsSubject> {
  override readonly actions: Partial<ActionSteps<Card, StreamsSubject>> = {
    program: {
      done: ({ params }) =>
        StreamProgramScreenDef.at({ streamId: params.streamId }),
    },
    details: {
      done: ({ params }) =>
        StreamDetailsScreenDef.at({ streamId: params.streamId }),
    },
    students: {
      done: ({ params }) =>
        StudentCardScreenDef.at({ streamId: params.streamId }),
    },
    requests: {
      done: ({ params }) =>
        EnrollmentRequestsScreenDef.at({ streamId: params.streamId }),
    },
    profile: {
      done: ({ data }) =>
        ProfileScreenDef.at({
          userId: CardGuard.required(data.mentor, 'streamCard', 'ментора').uuid,
        }),
    },
    reviews: {
      done: ({ params }) =>
        ScopeReviewsScreenDef.at({ streamId: params.streamId, page: 0 }),
    },
    chooseNext: {
      done: ({ params }) =>
        StreamNextScreenDef.at({ streamId: params.streamId }),
    },
    enroll: {
      done: ({ params }) =>
        StreamEnrollScreenDef.at({ streamId: params.streamId }),
    },
    drop: {
      command: ({ params, data }) => ({
        streamId: params.streamId,
        studentId: CardGuard.required(
          data.activeStudentId,
          'streamCard',
          'живой записи',
        ),
      }),
      done: ({ params }) =>
        StreamLeftScreenDef.at({ streamId: params.streamId }),
      caught: stay,
    },
    activate: {
      command: ({ params }) => ({ streamId: params.streamId }),
      done: stay,
    },
    complete: {
      command: ({ params }) => ({ streamId: params.streamId }),
      done: stay,
      caught: blockedOnPress,
    },
    archive: {
      command: ({ params }) => ({ streamId: params.streamId }),
      done: stay,
    },
    edit: {
      done: ({ params }) =>
        StreamEditScreenDef.at({ streamId: params.streamId }),
    },
    myStreams: { done: () => MentorStreamsScreenDef.at({}) },
    mainMenu: { done: () => StreamCardScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<
    AvailabilityFns<Card, StreamsSubject>
  > = {
    profile: ({ data }) => Visible.when(data.mentor !== undefined),
    reviews: ({ data }) =>
      data.hasReviews ? Availability.yes() : Availability.hidden(),
    requests: ({ data }) => Visible.when(data.requestsCount !== undefined),
    // Недоступное человеку скрыто, а не отключено: кнопка видна, только когда
    // её можно нажать — карточка короче (статус и набор видны в тексте).
    chooseNext: ({ data }) => Visible.when(data.canChooseNext),
    enroll: ({ data }) =>
      Visible.when(
        !data.canManage &&
          data.acceptsEntry &&
          data.activeStudentId === undefined,
      ),
    drop: ({ data }) => Visible.when(data.activeStudentId !== undefined),
    activate: ({ data }) =>
      data.canActivate ? Availability.yes() : Availability.hidden(),
    // Вправе завершить, но мешают — видна и отключена с причиной (SC-4).
    complete: ({ data }) => {
      if (!data.canComplete) return Availability.hidden();
      const reason =
        data.completionBlockers === undefined
          ? undefined
          : CompleteBlockedText.of(data.completionBlockers, namesOf(data));
      return reason === undefined
        ? Availability.yes()
        : Availability.disabled(reason);
    },
    archive: ({ data }) =>
      data.canArchive ? Availability.yes() : Availability.hidden(),
    edit: ({ data }) =>
      Visible.when(data.canEditDescription || data.canEditEnrollment),
    myStreams: ({ data }) =>
      data.canManage ? Availability.yes() : Availability.hidden(),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Card, StreamsSubject>): Promise<
    Result<DataOf<Card>, DomainError>
  > {
    if (context.subject === undefined)
      throw new Error('streamCard без субъекта');

    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const value = stream.value;

    const members = await read(GetStreamMembersUcDef, {
      streamId: params.streamId,
    });
    // Имена всех студентов — только вправе завершить, одним чтением с
    // ментором: по ним причина «Поток пока не завершить» и отказ после
    // нажатия (решение П-3 брифа Ф2).
    const memberIds =
      value.canComplete && members.ok
        ? (members.value?.students ?? []).map((student) => student.userId)
        : [];
    const users = await read(GetUsersByIdsUcDef, {
      userIds: [value.mentorId, ...memberIds],
    });
    const module = await read(GetModuleUcDef, { moduleId: value.moduleId });
    const facts = await read(ListScopeFactsUcDef, { scopeId: params.streamId });
    const own = await read(GetStudentInStreamUcDef, {
      streamId: params.streamId,
    });

    const canSeeKey = value.canEditDescription || value.canEditEnrollment;
    const key = canSeeKey
      ? await read(GetStreamEnrollmentKeyUcDef, { streamId: params.streamId })
      : undefined;
    const enrollmentKey = key?.ok ? key.value.enrollmentKey : undefined;

    const mentorUser = users.ok
      ? users.value.find((user) => user.uuid === value.mentorId)
      : undefined;
    const memberNames = users.ok
      ? users.value
          .filter((user) => memberIds.includes(user.uuid))
          .map((user) => ({ userId: user.uuid, name: user.name }))
      : [];
    // Уход доступен только за своей живой записью этого потока: её id едет в данные.
    const activeStudentId =
      own.ok && own.value.student?.inProgress
        ? own.value.student.uuid
        : undefined;

    // «Войти в группу» — только своей живой записи этого потока; ссылку отдаёт домен при основании.
    const invite =
      activeStudentId === undefined
        ? undefined
        : await read(GetGroupInviteUcDef, {});
    const groupInviteUrl = invite?.ok ? invite.value.inviteUrl : undefined;

    // Выбор «что дальше» — у завершённой записи этого потока; отказ чтения — как «записи нет».
    const canChooseNext =
      own.ok && own.value.student?.outcome.category === 'completed';

    // Число ждущих заявок — только ментору потока; пусто или отказ чтения — кнопки нет.
    const requests = value.canDecideRequests
      ? await read(ListEnrollmentRequestsUcDef, { streamId: params.streamId })
      : undefined;
    const requestsCount =
      requests?.ok && requests.value.requests.length > 0
        ? requests.value.requests.length
        : undefined;

    return ok({
      title: value.title,
      description: value.description,
      ...(mentorUser === undefined
        ? {}
        : {
            mentor: ProfilePerson.of(mentorUser),
          }),
      startDate: value.startDate,
      ...(value.venue === undefined ? {} : { venue: value.venue }),
      studentsCount: members.ok ? (members.value?.students.length ?? 0) : 0,
      statusLabel: StreamStatusMarks.label(value.status),
      ...(module.ok ? { moduleTitle: module.value.title } : {}),
      hasReviews: facts.ok && facts.value.hasReviews,
      isEnrolling: value.isEnrolling,
      acceptsEntry: value.acceptsEntry,
      requiresEnrollmentKey: value.requiresEnrollmentKey,
      version: value.version,
      ...(value.goal === undefined ? {} : { goal: value.goal }),
      ...(value.result === undefined ? {} : { result: value.result }),
      ...(value.rules === undefined ? {} : { rules: value.rules }),
      ...(value.targetAudience === undefined
        ? {}
        : { targetAudience: value.targetAudience }),
      ...(value.additional === undefined
        ? {}
        : { additional: value.additional }),
      ...(enrollmentKey === undefined ? {} : { enrollmentKey }),
      canEditDescription: value.canEditDescription,
      canEditEnrollment: value.canEditEnrollment,
      canManage: value.canManage,
      canActivate: value.canActivate,
      canComplete: value.canComplete,
      canArchive: value.canArchive,
      canChooseNext,
      ...(activeStudentId === undefined ? {} : { activeStudentId }),
      ...(groupInviteUrl === undefined ? {} : { groupInviteUrl }),
      ...(requestsCount === undefined ? {} : { requestsCount }),
      ...(value.completionBlockers === undefined
        ? {}
        : { completionBlockers: value.completionBlockers }),
      ...(value.canComplete ? { memberNames } : {}),
    });
  }
}
