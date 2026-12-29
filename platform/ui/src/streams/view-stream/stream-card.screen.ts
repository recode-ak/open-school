import { GetModuleUcDef } from '@o-scl/domain/course/contract';
import { ListScopeFactsUcDef } from '@o-scl/domain/peer-review/contract';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import {
  ActivateStreamUcDef,
  ArchiveStreamUcDef,
  CompleteStreamUcDef,
  DropStudentUcDef,
  GetCompletionHoldsUcDef,
  GetGroupInviteUcDef,
  GetStreamEnrollmentKeyUcDef,
  GetStreamMembersUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamProgramScreenDef } from '../../learning/shared/stream-program.screen';
import { MentorStreamsScreenDef } from '../../mentoring/my-streams/mentor-streams.screen';
import { ScopeReviewsScreenDef } from '../../peer-review/read-scope-reviews/scope-reviews.screen';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import { StreamNextScreenDef } from '../choose-next/stream-next.screen';
import { EnrollmentRequestsScreenDef } from '../decide-enrollment-request/enrollment-requests.screen';
import { StreamEnrollScreenDef } from '../enroll-in-stream/stream-enroll.screen';
import { ReturnRequestConfirmScreenDef } from '../request-return/return-request-confirm.screen';
import {
  GROUP_INVITE_EXAMPLE_URL,
  GROUP_INVITE_TEXTS,
} from '../shared/group-invite-data';
import { DROP_STUDY_CONFIRM } from '../shared/idle-data';
import {
  RETURN_REQUEST_EXAMPLE,
  RETURN_REQUEST_TEXTS,
} from '../shared/return-request-data';
import { STREAM_COMPLETE_CONFIRM } from '../shared/stream-complete-data';
import { StreamCardFields } from '../shared/stream-data';
import { STREAM_ACTIVATE_CONFIRM } from '../shared/stream-launch-data';
import { StudentCardScreenDef } from '../view-stream-students/student-card.screen';
import { StreamDetailsScreenDef } from './stream-details.screen';
import { StreamEditScreenDef } from './stream-edit.screen';
import { StreamLeftScreenDef } from './stream-left.screen';
import { StreamRecordsScreenDef } from './stream-records.screen';
import { StudentReportsScreenDef } from './student-reports.screen';

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';
const OTHER_STREAM = 'e1a2b3c4-5555-4a5b-8c6d-7e8f90a1b205';
const STUDENT_RECORD = 'e1a2b3c4-6666-4a5b-8c6d-7e8f90a1b206';
/** Студенты без итога в примере «завершать рано». */
const BLOCKER_1 = 'e1a2b3c4-7777-4a5b-8c6d-7e8f90a1b207';
const BLOCKER_2 = 'e1a2b3c4-8888-4a5b-8c6d-7e8f90a1b208';

/** Старт потока примеров: 01.09.2026 19:00 по Уральску (UTC+5). */
const START = Date.UTC(2026, 8, 1, 14);

/** Ментор примеров: имя задано, ник есть; `uuid` — человек для профиля. */
const MENTOR = {
  uuid: 'e1a2b3c4-cccc-4a5b-8c6d-7e8f90a1b2c1',
  name: 'Алексей Ментор',
  nick: 'alexey_mentor',
  nameSource: 'given',
} as const;

/** Поля карточки потока примеров. */
const CARD = {
  title: 'Fullstack JavaScript — осень',
  description:
    'Девять недель практики: от синтаксиса до первого проекта в команде.',
  mentor: MENTOR,
  startDate: START,
  venue: 'ул. Щукина, 5',
  studentsCount: 8,
  statusLabel: '🔵 Идёт обучение',
  moduleTitle: 'Fullstack JavaScript',
  hasReviews: true,
  isEnrolling: false,
  acceptsEntry: true,
  requiresEnrollmentKey: false,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  canChooseNext: false,
  version: 3,
} as const;

/**
 * Карточка потока: описание, ментор, старт, студенты, отзывы и действия по
 * правам. Признаки и статус — из ответа `GetStreamUcDef`, живая запись — из
 * `GetStudentInStreamUcDef` (запись этого потока); экран их не пересчитывает
 * (D-72). Ментор с ником — из `GetUsersByIdsUcDef`. Запись и отзывы — переходы, «Покинуть учёбу» — команда `dropStudent`
 * с подтверждением; отказ команды возвращает на карточку и перечитывает её.
 * Своя ушедшая запись идущего или закрытого потока — строки ухода и просьбы
 * вернуться (`left`): «Попроситься обратно» — переход на подтверждение,
 * «Записаться» у ушедшего из идущего потока скрыта. Ушёл из потока в наборе —
 * строка «записаться снова» (`leftInEnrollment`) и «Записаться», как у
 * новичка.
 * «Завершить», пока кто-то без итога, ждёт заявка или поток держат отзывы и
 * другие дела его полиса, отключена с причиной;
 * отказ завершения после нажатия — заметка с той же причиной.
 *
 * @see ../../../../../frontend/streams/logic/src/view-stream/stream-card.scode.test.ts
 */
export const StreamCardScreenDef = ScreenDef.define({
  name: 'streamCard',
  label: 'Карточка потока',
  description:
    'Поток: описание, ментор с ником-ссылкой (без ника — только имя), старт, студенты, отзывы и действия по правам — «Ментор» (профиль), запись, уход из потока, программа, детали, запуск, завершение, архив и правка (отдельный экран). Недоступное человеку — скрыто: «Записаться» и «Что дальше?» видны, только когда их можно нажать; «Завершить» у вправе завершить видна и тогда, когда завершать рано, — отключена с причиной. Отказ чтения ментора — карточка без него.',
  hint: 'Что за поток, кто ведёт и как записаться',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [
    GetStreamUcDef,
    GetStreamMembersUcDef,
    GetUsersByIdsUcDef,
    GetModuleUcDef,
    ListScopeFactsUcDef,
    GetStreamEnrollmentKeyUcDef,
    GetStudentInStreamUcDef,
    GetStudentProgressUcDef,
    GetGroupInviteUcDef,
    ListEnrollmentRequestsUcDef,
    GetCompletionHoldsUcDef,
  ],
  data: v.object({
    ...StreamCardFields,
    ownsRecords: v.pipe(
      v.optional(v.literal(true)),
      v.description('Зритель — ментор потока: записи в polis разбирает он'),
    ),
    hasOwnReports: v.pipe(
      v.optional(v.literal(true)),
      v.description(
        'Зритель учится, учился или закончил в этом потоке, и поток уже шёл: школа пишет о его днях в polis',
      ),
    ),
  }),
  actions: {
    program: {
      label: '📖 Программа модуля',
      description: 'Программа модуля потока: проекты, уроки и шаги.',
      hint: 'Посмотри, что учат в этом потоке',
      to: (): readonly AnyScreenDef[] => [StreamProgramScreenDef],
    },
    details: {
      label: '📋 Детали',
      description: 'Цель, результат, правила и дополнительная информация.',
      hint: 'Цель, результат и правила потока',
      to: (): readonly AnyScreenDef[] => [StreamDetailsScreenDef],
    },
    students: {
      label: '👥 Студенты',
      description:
        'Студенты потока: метрики и один студент с листанием, сравнение всех в таблице; видят все.',
      hint: 'Кто учится в потоке и как продвигается',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
    requests: {
      label: '📨 Заявки',
      description:
        'Список ждущих заявок в идущий поток; видна ментору потока, пока заявки есть, число заявок — в подписи.',
      hint: 'Реши, кого пустить в идущий поток',
      to: (): readonly AnyScreenDef[] => [EnrollmentRequestsScreenDef],
    },
    records: {
      label: '📒 Записи в polis',
      description:
        'Что школа записала о потоке в polis и стирание её записей; только ментору потока.',
      hint: 'Что записано о потоке в polis',
      to: (): readonly AnyScreenDef[] => [StreamRecordsScreenDef],
    },
    ownReports: {
      label: '📒 Мои записи в polis',
      description:
        'Что школа записала в polis о днях студента и стирание этих записей; у своей записи запущенного потока, в том числе после ухода и итога.',
      hint: 'Что записано о твоих днях в polis',
      to: (): readonly AnyScreenDef[] => [StudentReportsScreenDef],
    },
    profile: {
      label: '👤 Ментор',
      description:
        'Профиль ментора потока: имя, достижения, связь с ним; видна, когда профиль ментора прочитан.',
      hint: 'Посмотреть профиль',
      to: (): readonly AnyScreenDef[] => [ProfileScreenDef],
    },
    joinGroup: {
      label: GROUP_INVITE_TEXTS.button,
      description:
        'Ссылка школы в группу студентов с заявкой — у своей живой записи; адреса нет — кнопки нет.',
      link: 'groupInviteUrl',
    },
    reviews: {
      label: '💬 Отзывы',
      description: 'Отзывы участников потока.',
      hint: 'Что участники потока пишут друг о друге',
      to: (): readonly AnyScreenDef[] => [ScopeReviewsScreenDef],
    },
    chooseNext: {
      label: '🤔 Что дальше?',
      description:
        'Выбор выпускника: учиться дальше, повторить модуль или пока не решать. Кнопка видна студенту этого потока при любой своей записи, а до итога недоступна с причиной.',
      hint: 'Скажи, что планируешь после потока',
      to: (): readonly AnyScreenDef[] => [StreamNextScreenDef],
    },
    enroll: {
      label: '📝 Записаться',
      description:
        'Открывает экран записи на поток: кодовое слово, если оно задано, спрашивается там; в идущем потоке запись — заявка, решит ментор.',
      hint: 'Записаться на этот поток',
      to: (): readonly AnyScreenDef[] => [StreamEnrollScreenDef],
    },
    askReturn: {
      label: RETURN_REQUEST_TEXTS.button,
      description:
        'Ушедший из идущего потока просится обратно: экран-подтверждение сторис `requestReturn`. Видна, пока просьба не ждёт решения и поток идёт.',
      hint: 'Ментор получит просьбу и решит',
      to: (): readonly AnyScreenDef[] => [ReturnRequestConfirmScreenDef],
    },
    drop: {
      label: '🚪 Покинуть учёбу',
      description:
        'Студент сам покидает учёбу в этом потоке; прогресс сохраняется.',
      hint: 'Выйти из потока — прогресс останется',
      uc: DropStudentUcDef,
      to: (): readonly AnyScreenDef[] => [StreamLeftScreenDef],
      confirm: DROP_STUDY_CONFIRM,
    },
    activate: {
      label: '🚀 Запустить',
      description: 'Переводит поток из набора в идущие.',
      hint: 'Начать обучение: поток перейдёт из набора в идущие',
      uc: ActivateStreamUcDef,
      confirm: STREAM_ACTIVATE_CONFIRM,
    },
    complete: {
      label: '✅ Завершить',
      description:
        'Завершает поток, когда у каждого студента есть итог и заявок без решения нет; пока мешают — видна, но отключена с причиной: кто без итога и сколько заявок. Потом держат отзывы — причина называет, кого ждём и до какого дня.',
      hint: 'Закрыть обучение в потоке',
      uc: CompleteStreamUcDef,
      confirm: STREAM_COMPLETE_CONFIRM,
    },
    archive: {
      label: '📁 В архив',
      description: 'Убирает завершённый поток из витрины.',
      hint: 'Убрать завершённый поток из витрины',
      uc: ArchiveStreamUcDef,
      confirm: {
        label: '⚠️ Отправить поток в архив?',
        description:
          'Поток больше нельзя будет менять, в каталоге он уйдёт в архивные. Материалы студентам останутся.',
      },
    },
    edit: {
      label: '✏️ Изменить',
      description:
        'Правка потока: описание (название, место, тексты) и набор (старт и кодовое слово) — на отдельном экране.',
      hint: 'Изменить описание, старт или кодовое слово',
      to: (): readonly AnyScreenDef[] => [StreamEditScreenDef],
    },
    myStreams: {
      label: '📋 Мои потоки',
      description: 'Список потоков ментора.',
      hint: 'Вернуться к списку своих потоков',
      to: (): readonly AnyScreenDef[] => [MentorStreamsScreenDef],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню и выбрать другой раздел',
    },
  },
  catches: [
    StudentErrors.NOT_STUDYING,
    StudentErrors.NOT_FOUND,
    StreamErrors.STUDENTS_IN_PROGRESS,
    StreamErrors.REVIEWS_OPEN,
    ProjectErrors.INSIDE_OPEN,
  ],
  notes: {
    completeBlocked: {
      label: '{reason}',
      description:
        'Завершение отказало после нажатия. Пока подтверждали, вернули студента или подали заявку — причина та же, что у отключённой «Завершить», по свежему составу из отказа. Поток держат открытые отзывы или другие дела — причина об этом. Карточка перечитана.',
      data: v.object({
        reason: v.pipe(
          v.string(),
          v.description(
            'Причина «Поток пока не завершить»: кто без итога (имена или число) и сколько заявок, куда идти; или что держит поток — отзывы, другие дела',
          ),
        ),
      }),
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    viewer: {
      label: 'Зритель',
      description:
        'Права нет, живой записи в этом потоке нет: записаться можно, менторских действий нет — в том числе когда человек учится в другом потоке.',
      params: { streamId: OTHER_STREAM },
      data: {
        ...CARD,
        statusLabel: '🟡 Набор открыт',
        isEnrolling: true,
        studentsCount: 0,
      },
    },
    enrolled: {
      label: 'Студент этого потока',
      description:
        'Живая запись в этом потоке — «Записаться» скрыта, доступно «Покинуть учёбу», внизу кнопка «Войти в группу».',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        statusLabel: '🟡 Набор открыт',
        isEnrolling: true,
        activeStudentId: STUDENT_RECORD,
        groupInviteUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    graduate: {
      label: 'Выпускник потока',
      description:
        'Завершённая запись этого потока: доступна «🤔 Что дальше?»; живой записи нет, набор закрыт.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        statusLabel: '🟢 Завершён',
        acceptsEntry: false,
        canChooseNext: true,
        hasOwnReports: true,
      },
    },
    otherStream: {
      label: 'Студент другого потока',
      description:
        'Живая запись в другом потоке на карточку не влияет: «Записаться» видна, как у зрителя.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        statusLabel: '🟡 Набор открыт',
        isEnrolling: true,
      },
    },
    mentor: {
      label: 'Ментор потока',
      description:
        'Права управления: запуск, «✏️ Изменить» и «Мои потоки»; слово потока на карточке; записи нет.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        statusLabel: '🟡 Набор открыт',
        isEnrolling: true,
        requiresEnrollmentKey: true,
        enrollmentKey: 'зимний-набор',
        canManage: true,
        canActivate: true,
        canComplete: false,
        canArchive: false,
        canEditDescription: true,
        canEditEnrollment: true,
        ownsRecords: true,
      },
    },
    mentorRequests: {
      label: 'Ментор, ждут заявки',
      description:
        'Поток идёт, есть ждущие заявки: «📨 Заявки (N)» — вход в список.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        canManage: true,
        canComplete: true,
        canEditDescription: true,
        requestsCount: 3,
      },
    },
    organizer: {
      label: 'Организатор школы',
      description:
        'Вправе править поток, но не управлять им: «✏️ Изменить», слово не задано, запуска нет.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        statusLabel: '🟡 Набор открыт',
        isEnrolling: true,
        canEditDescription: true,
        canEditEnrollment: true,
      },
    },
    completeBlocked: {
      label: 'Поток идёт, завершать рано',
      description:
        'Двое без итога и заявка ждёт решения: «Завершить» видна, но отключена — нажатие называет, кто мешает.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        canManage: true,
        canComplete: true,
        canEditDescription: true,
        requestsCount: 1,
        completionBlockers: {
          withoutOutcome: [BLOCKER_1, BLOCKER_2],
          requests: 1,
        },
        memberNames: [
          { userId: BLOCKER_1, name: 'Мадина Оразова' },
          { userId: BLOCKER_2, name: 'Айдар Сейтказы' },
        ],
      },
    },
    reviewsAwaited: {
      label: 'Итоги есть, ждём отзывы',
      description:
        'Итог у каждого, но отзывы ещё пишут: «Завершить» видна, но отключена — нажатие называет, кого ждём и до какого дня.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        canManage: true,
        canComplete: true,
        canEditDescription: true,
        completionBlockers: { withoutOutcome: [], requests: 0 },
        completionHolds: {
          held: true,
          reviews: {
            userIds: [BLOCKER_1, MENTOR.uuid],
            until: '2026-12-30',
          },
        },
        memberNames: [{ userId: BLOCKER_1, name: 'Мадина Оразова' }],
      },
    },
    started: {
      label: 'Поток идёт, правка',
      description:
        'Поток идёт: «Завершить» и «✏️ Изменить» (набор там отключён с причиной).',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        requiresEnrollmentKey: true,
        enrollmentKey: 'зимний-набор',
        canManage: true,
        canComplete: true,
        canEditDescription: true,
      },
    },
    left: {
      label: 'Ушёл сам, поток идёт',
      description:
        'Своя запись — «ушёл сам»: строка ухода с прогрессом и строка о просьбе, «Попроситься обратно»; «Записаться» нет.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        left: {
          how: 'self',
          progress: { completed: 7, total: 20 },
          closed: false,
        },
      },
    },
    lapsed: {
      label: 'Перестал учиться',
      description:
        'Записано «перестал учиться»: своя строка ухода, кнопка та же.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        left: {
          how: 'lapsed',
          progress: { completed: 7, total: 20 },
          closed: false,
        },
      },
    },
    leftNoProgress: {
      label: 'Ушёл, прогресс не прочитан',
      description: 'Прогресс не прочитан: строка ухода без «пройдено».',
      params: { streamId: STREAM },
      data: { ...CARD, left: { how: 'other', closed: false } },
    },
    returnPending: {
      label: 'Просьба ждёт',
      description:
        'Просьба ждёт решения: строка «попросился обратно» с датой вместо строки о кнопке, кнопки нет; прошлый отказ не показан.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        left: {
          how: 'lapsed',
          progress: { completed: 7, total: 20 },
          closed: false,
          pendingAt: RETURN_REQUEST_EXAMPLE.requestedAt,
          lastDecline: RETURN_REQUEST_EXAMPLE.reason,
        },
      },
    },
    returnDeclined: {
      label: 'Просьбу не приняли',
      description:
        'Ментор отклонил прошлую просьбу: строка с причиной, строка о кнопке и снова «Попроситься обратно».',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        left: {
          how: 'self',
          progress: { completed: 7, total: 20 },
          closed: false,
          lastDecline: RETURN_REQUEST_EXAMPLE.reason,
        },
      },
    },
    leftClosed: {
      label: 'Ушёл, поток завершён',
      description:
        'Поток завершён: вернуться в него нельзя — строка с путём в другой поток, кнопки нет.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        statusLabel: '🟢 Завершён',
        acceptsEntry: false,
        left: { how: 'self', closed: true },
      },
    },
    leftEnrolling: {
      label: 'Ушёл, поток в наборе',
      description:
        'Своя запись — «ушёл», поток ещё в наборе: строка «записаться снова можно, пока идёт набор» и «📝 Записаться», как у новичка.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        statusLabel: '🟡 Набор открыт',
        isEnrolling: true,
        leftInEnrollment: true,
      },
    },
    noNick: {
      label: 'Ментор без ника',
      description:
        'У ментора нет ника: строки со ссылкой нет, связаться — через «Ментор».',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        mentor: {
          uuid: MENTOR.uuid,
          name: MENTOR.name,
          nameSource: 'given',
        },
        statusLabel: '🟡 Набор открыт',
        isEnrolling: true,
        activeStudentId: STUDENT_RECORD,
        groupInviteUrl: GROUP_INVITE_EXAMPLE_URL,
      },
    },
    temporary: {
      label: 'Ментор с временным именем',
      description: 'Ментор ещё не указал имя: показано как есть — «Без имени».',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        mentor: {
          ...MENTOR,
          name: 'Алексей',
          nameSource: 'default',
        },
      },
    },
    longDescription: {
      label: 'Длинное описание',
      description:
        'Худший случай длины описания: представление обрезает текст по лимиту сообщения.',
      params: { streamId: STREAM },
      data: {
        ...CARD,
        description:
          `${'Девять недель практики и работы в команде. '.repeat(100)}`.slice(
            0,
            4000,
          ),
      },
    },
  },
});
