import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';
import { SESSION_REMINDERS_MINUTES_LEFT } from './student.types';

/**
 * Детали ухода студента: кто инициировал и по какой причине. Сам — `voluntary`;
 * платформа по сроку без занятий — `inactivity`; `mentor` — только в прежних
 * записях (учёбу ментор больше не заканчивает, D-OS-23), записи не правятся.
 */
export const AbandonDetailsVo = v.pipe(
  v.object({
    who: F.picklist(
      ['self', 'mentor', 'platform'],
      'инициатора ухода: сам, платформа по сроку без занятий; mentor — только в прежних записях',
    ),
    cause: F.picklist(
      ['voluntary', 'inactivity', 'by_mentor'],
      'причины ухода',
    ),
  }),
  v.description('Детали ухода студента'),
);

/** Детали завершения: пожелание студента о следующем шаге обучения. */
export const CompletionDetailsVo = v.pipe(
  v.object({
    nextPreference: F.picklist(
      ['wants_next', 'wants_repeat', 'undecided'],
      'пожелания о следующем шаге обучения',
    ),
  }),
  v.description('Детали завершения модуля потока'),
);

/**
 * Запись о прохождении шага: выдан или завершён. `completionSource` —
 * шаг зачтён синхронизацией контента (F-80), а не пройден студентом.
 */
export const StepRecordVo = v.pipe(
  v.object({
    stepId: F.uuid('шага'),
    status: F.picklist(['issued', 'completed'], 'статуса прохождения шага'),
    issuedAt: F.timestamp('выдачи шага'),
    completedAt: v.optional(F.timestamp('завершения шага')),
    completionSource: v.optional(
      F.picklist(['content_sync'], 'источника завершения шага'),
    ),
  }),
  v.description('Запись о прохождении шага студентом'),
);

/**
 * Вид отметки простоя: студенту или ментору сообщено в этот простой. По
 * отметке обход не сообщает второй раз, а задача простоя «ждёт» (`StudentAr`).
 */
export const StudentNoticeKind = F.picklist(
  ['inactivity_warn_student', 'inactivity_warn_mentor'],
  'вида отметки простоя: студенту или ментору сообщено',
);

/** Отметка простоя: кому и когда сообщено (до минуты). */
export const StudentNoticeVo = v.pipe(
  v.object({
    kind: StudentNoticeKind,
    sentAt: F.timestamp('когда сообщено о простое'),
  }),
  v.description('Отметка простоя: кому и когда сообщено'),
);

/**
 * Решение ментора «Оставить»: держится до сброса цепочки простоя. `until` —
 * с какого момента напомнить снова; нет — не напоминать до нового простоя.
 */
export const MentorKeepVo = v.pipe(
  v.object({
    at: F.timestamp('решения ментора «Оставить»'),
    until: v.optional(
      F.timestamp('до какого момента не напоминать ментору; нет — без срока'),
    ),
  }),
  v.description('Решение ментора «Оставить»: держится до сброса цепочки'),
);

/**
 * Предупреждения о записи «перестал учиться» в этот простой: студенту и,
 * не раньше чем через 2 дня, ментору. Отдельное поле, а не вид отметки:
 * прежний код при откате его отбрасывает.
 */
export const LapseWarningsVo = v.pipe(
  v.object({
    studentAt: F.timestamp(
      'предупреждения студенту о записи «перестал учиться»',
    ),
    mentorAt: v.optional(
      F.timestamp('предупреждения ментору о записи «перестал учиться»'),
    ),
  }),
  v.description('Предупреждения о записи «перестал учиться» в этот простой'),
);

/**
 * Чем кончилась пауза: сроком (`term`), занятием (`study`), уходом (`left`)
 * или итогом модуля (`outcome`).
 */
export const STUDY_PAUSE_ENDINGS = [
  'term',
  'study',
  'left',
  'outcome',
] as const;

/**
 * Пауза в учёбе: взята в `takenAt` (первый день — день взятия), длится до
 * `until` — начала дня школы после последнего дня. Конец — одно поле
 * `ended`, а не пара полей: несогласованной пары не бывает по форме.
 * Без `ended` при `at ≥ until` — кончилась сроком в `until` (`StudyPauses`).
 * Взята снова после занятия в тот же день — `resumedAt`: для счёта простоя
 * пауза идёт с него, дни паузы — по-прежнему от `takenAt`. Конец, о котором
 * сообщено ментору (правило 11), — `mentorToldUntil`: сдвиг конца даёт новое
 * сообщение.
 */
export const StudyPauseVo = v.pipe(
  v.object({
    takenAt: F.timestamp('взятия паузы'),
    until: F.timestamp(
      'конца паузы по сроку: начало дня школы после последнего дня',
    ),
    extensions: F.int('Сколько раз пауза продлена'),
    resumedAt: v.optional(
      F.timestamp(
        'повторного взятия после занятия в тот же день: простой считается от него',
      ),
    ),
    mentorToldUntil: v.optional(
      F.timestamp('конца паузы, о котором сообщено ментору'),
    ),
    ended: v.optional(
      v.pipe(
        v.object({
          at: F.timestamp('конца паузы'),
          by: F.picklist(
            STUDY_PAUSE_ENDINGS,
            'Чем кончилась пауза: сроком, занятием, уходом или итогом модуля',
          ),
        }),
        v.description('Конец паузы; нет — идёт или кончилась сроком'),
      ),
    ),
  }),
  v.description('Пауза в учёбе студента'),
);

/** Кто или что закрыло занятие. `reconstructed` — восстановлено по шагам. */
export const STUDY_SESSION_CLOSERS = [
  'self',
  'timeout',
  'program_end',
  'record_closed',
  'reconstructed',
] as const;

/**
 * Занятие студента: отрезок учёбы с таймером бездействия. Открыто, пока нет
 * `endedAt`; `closedBy` задаётся ровно с ним — проверка схемы, а не Ar:
 * запись пишет и миграция, неконсистентная отсекается при разборе. Число
 * шагов не хранится — выводится из шагов записи.
 */
export const StudySessionVo = v.pipe(
  v.object({
    startedAt: F.timestamp('начала занятия'),
    lastActionAt: F.timestamp('последнего действия в занятии'),
    endedAt: v.optional(F.timestamp('окончания занятия')),
    closedBy: v.optional(
      F.picklist(
        STUDY_SESSION_CLOSERS,
        'Кто закрыл занятие: сам студент, таймер, конец программы, исход записи или восстановление',
      ),
    ),
    returned: v.optional(
      F.boolean('занятие возвращено после закрытия по таймеру'),
    ),
    idleMinutes: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Минут без действий до автозакрытия (снимок при старте)'),
    ),
    remindersSent: v.optional(
      F.service(
        v.pipe(
          v.number(),
          v.integer(),
          v.minValue(0),
          v.maxValue(SESSION_REMINDERS_MINUTES_LEFT.length),
          v.description(
            'Отправлено напоминаний перед автозакрытием: 1 — первое, 2 — второе (в том числе при пропуске первого)',
          ),
        ),
      ),
    ),
  }),
  v.check(
    (session) =>
      (session.endedAt === undefined) === (session.closedBy === undefined),
    'Время и причина закрытия занятия задаются только вместе',
  ),
  v.description('Занятие студента'),
);

/**
 * Просьба ушедшего вернуться в поток: когда подана (`at`), день ухода
 * (`leftAt` — запомнен при первой просьбе и дальше переносится: «дни в
 * обучении» не сдвигаются) и отказ ментора (`declined`). Ждёт — отказа нет
 * или он раньше `at`; прошлый отказ хранится до решения новой просьбы.
 * Отдельное поле: прежний код при откате его отбрасывает.
 */
export const ReturnRequestVo = v.pipe(
  v.object({
    at: F.timestamp('подачи просьбы вернуться'),
    leftAt: F.timestamp('ухода из потока, запомненного при первой просьбе'),
    declined: v.optional(
      v.pipe(
        v.object({
          at: F.timestamp('отказа ментора по просьбе'),
          reason: F.string('Причина отказа: её видит попросившийся'),
        }),
        v.description('Отказ ментора по просьбе вернуться'),
      ),
    ),
  }),
  v.description('Просьба ушедшего вернуться в поток'),
);

/**
 * Период участия в потоке: `came` — как пришёл (записался сам, принят или
 * возвращён ментором), `gone` — чем кончился; нет — участвует. `unknown` —
 * период восстановлен по записи, сделанной до появления поля. `idleDays` —
 * сколько дней без занятий было, когда запись кончила платформа.
 */
export const StudentStayVo = v.pipe(
  v.object({
    // Нет — период до хранения участия в polis: id считается из записи
    periodId: v.optional(F.uuid('периода участия в polis')),
    from: F.timestamp('начала участия в потоке'),
    came: F.picklist(
      ['self', 'accepted', 'unknown'],
      'того, как человек пришёл: сам, принят ментором, неизвестно (прежние записи)',
    ),
    gone: v.optional(
      v.pipe(
        v.object({
          at: F.timestamp('ухода из потока'),
          by: F.picklist(
            ['self', 'platform', 'mentor', 'unknown'],
            'инициатора ухода: сам, платформа по сроку без занятий; mentor и unknown — только в прежних записях',
          ),
          idleDays: v.optional(F.int('Дней без занятий на момент ухода')),
        }),
        v.description('Уход из потока; нет — участвует'),
      ),
    ),
  }),
  v.description('Период участия студента в потоке'),
);

/**
 * Решение организатора при пересмотре выпускников: «оставить» или
 * «убрать». Последнее решение одно: новое заменяет предыдущее, «убрано»
 * окончательно для этой записи.
 */
export const AlumniReviewVo = v.pipe(
  v.object({
    decision: F.picklist(['kept', 'removed'], 'решения о выпускнике'),
    at: F.timestamp('принятия решения'),
  }),
  v.description('Решение организатора о выпускнике'),
);

/**
 * Исходы модуля, которые ставит ментор: «Пройден», «Пройден, но не освоен»,
 * «Не пройден». Имя `unfinished` — «не пройден»; `not_advanced` — прежнее
 * значение данных «не прошёл», теперь «пройден, но не освоен» (без миграции).
 */
export const MODULE_OUTCOMES = [
  'advanced',
  'not_advanced',
  'unfinished',
] as const;
export type ModuleOutcome = (typeof MODULE_OUTCOMES)[number];

/**
 * Статусы участника потока: зачислен, учится, ушёл и исходы модуля. Их видят
 * состав потока и его потребители; заявки в составе нет.
 */
export const MEMBER_STATUSES = [
  'enrolled',
  'active',
  'abandoned',
  ...MODULE_OUTCOMES,
] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

/**
 * Статусы записи студента — единственный перечень (остальные места
 * выводятся из него): статусы участника плюс заявка в идущий поток и
 * отклонённая заявка.
 */
export const STUDENT_STATUSES = [
  ...MEMBER_STATUSES,
  'requested',
  'declined',
] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

/**
 * Действия, которые хранит polis: `enroll` — новая запись, `completeStep` —
 * завершение шага, которым кончается урок, остальные — переходы
 * `StudentArDef.transitions` под теми же именами.
 */
export const BEGUN_ACTIONS = [
  'enroll',
  'approve',
  'reinstate',
  'reenroll',
  'drop',
  'abandon',
  'advance',
  'notAdvance',
  'markUnfinished',
  'completeStep',
] as const;

/**
 * «Начато»: действие отдано polis, ответ ещё не записан (D-OS-28). Повтор
 * берёт id, момент и автора отсюда, поэтому второй записи в polis не бывает.
 * Пока поле стоит, других перемен у записи нет.
 */
export const BegunVo = v.pipe(
  v.object({
    action: F.picklist(BEGUN_ACTIONS, 'начатого действия'),
    at: F.timestamp('действия: им датируется всё, что оно запишет'),
    by: v.optional(F.uuid('начавшего действие; нет — само приложение')),
    calledAt: F.timestamp('последнего вызова polis'),
    periodId: v.optional(F.uuid('нового периода участия в polis')),
    stepId: v.optional(F.uuid('завершаемого шага; только у `completeStep`')),
    was: v.optional(
      v.pipe(
        v.object({
          status: F.picklist(STUDENT_STATUSES, 'статуса до исхода'),
          by: v.optional(F.uuid('поставившего прежний исход')),
        }),
        v.description(
          'Прежний исход: в polis он уже мог смениться; только у исходов',
        ),
      ),
    ),
    refused: v.optional(
      F.boolean('polis отверг новую запись: хранить её незачем'),
    ),
  }),
  v.description('Действие, начатое в polis и ещё не записанное в школе'),
);

/** Цель учебного проекта в polis: вложена в цель студента. */
const ProjectGoalVo = v.object({
  goalId: F.uuid('цели проекта в polis'),
  projectId: F.uuid('учебного проекта'),
  closed: v.optional(F.boolean('цель закрыта; нет — открыта')),
});

/**
 * Цель студента в polis. Вторая — только у вернувшегося: закрытую цель не
 * открывают, поэтому с возвращением заводят новую.
 */
const StudentGoalVo = v.object({
  goalId: F.uuid('цели студента в polis'),
  closed: v.optional(F.boolean('цель закрыта; нет — открыта')),
  projects: v.pipe(
    v.array(ProjectGoalVo),
    v.description('Цели учебных проектов от старых к новым'),
  ),
});

/** Урок, который открыт в polis задачей приложения. */
const OpenLessonVo = v.object({
  lessonId: F.uuid('урока'),
  since: F.timestamp('выдачи первого шага урока'),
});

/** Ссылки записи на её учёбу в polis: сами цели и задачи хранит polis. */
const StudyLinkFields = {
  goals: v.optional(
    v.pipe(
      v.array(StudentGoalVo),
      v.description('Цели студента в polis от старых к новым'),
    ),
  ),
  lesson: v.optional(
    v.pipe(OpenLessonVo, v.description('Урок, открытый в polis')),
  ),
};

/**
 * Entity студента (записи на потоке) — единственное место структуры
 * состояния. Записи без полей читаются: нет `updatedAt` → `createdAt`, нет `version` → 0 (D-36).
 */
export const StudentState = v.object({
  ...BaseEntityFields,
  streamId: F.uuid('потока'),
  userId: F.uuid('пользователя'),
  // У заявки — момент подачи: на него опирается «самая новая запись потока».
  enrolledAt: F.timestamp('зачисления'),
  activeSince: v.optional(
    F.timestamp('начала учёбы после одобрения заявки или возврата'),
  ),
  status: F.picklist(
    STUDENT_STATUSES,
    'Статус студента: зачислен, учится, ушёл, исход модуля (пройден; пройден, но не освоен; не пройден), заявка в идущий поток или отклонённая заявка',
  ),
  declineReason: v.optional(
    F.string('Причина отклонения заявки: ставит ментор потока при отказе'),
  ),
  abandonDetails: v.optional(AbandonDetailsVo),
  // Только у ушедших, попросившихся обратно; прежний код при откате его
  // отбрасывает
  returnRequest: v.optional(ReturnRequestVo),
  completionDetails: v.optional(CompletionDetailsVo),
  // Момент завершения модуля: от него идёт срок пересмотра выпускника.
  // У старых записей поля нет — срок берётся от `updatedAt`.
  completedAt: v.optional(F.timestamp('завершения модуля')),
  // Только у тех, кому исход сменили: `completedAt` — уже момент смены. У
  // сменённых до появления поля первый момент утрачен
  firstOutcomeAt: v.optional(F.timestamp('первой постановки исхода')),
  // Кто поставил нынешний исход; у прежних записей неизвестен
  outcomeBy: v.optional(F.uuid('поставившего исход')),
  // Нет — запись сделана до поля: период восстанавливает `StudentStays`;
  // прежний код при откате поле отбрасывает
  stays: v.optional(
    v.pipe(
      v.array(StudentStayVo),
      v.description(
        'Периоды участия от старых к новым; открыт только последний',
      ),
    ),
  ),
  begun: v.optional(BegunVo),
  ...StudyLinkFields,
  alumniReview: v.optional(AlumniReviewVo),
  currentStepId: F.uuid('текущего шага'),
  steps: v.pipe(v.array(StepRecordVo), v.description('Шаги студента')),
  notices: v.optional(
    v.pipe(
      v.array(StudentNoticeVo),
      v.description(
        'Отметки простоя: студенту / ментору сообщено в этот простой',
      ),
    ),
  ),
  // Отдельное поле, а не вид отметки: прежний код при откате его отбрасывает
  mentorKeep: v.optional(MentorKeepVo),
  // Тоже отдельное поле: прежний код при откате его отбрасывает
  lapseWarnings: v.optional(LapseWarningsVo),
  studySessions: v.optional(
    v.pipe(
      v.array(StudySessionVo),
      v.description(
        'Занятия студента по времени начала; открытым бывает только последнее',
      ),
    ),
  ),
  // Без умолчания: ключ ставит только «Взять паузу»; прежний код при откате
  // его отбрасывает
  pauses: v.optional(
    v.pipe(
      v.array(StudyPauseVo),
      v.description('Паузы в учёбе по времени взятия; идёт только последняя'),
    ),
  ),
});

export type StudentState = v.InferOutput<typeof StudentState>;
export type StepRecord = StudentState['steps'][number];
export type StudentStay = v.InferOutput<typeof StudentStayVo>;
export type Begun = v.InferOutput<typeof BegunVo>;
export type StudentNoticeKind = v.InferOutput<typeof StudentNoticeKind>;
export type MentorKeep = v.InferOutput<typeof MentorKeepVo>;
export type LapseWarnings = v.InferOutput<typeof LapseWarningsVo>;
export type StudySession = v.InferOutput<typeof StudySessionVo>;
export type StudySessionClosedBy = (typeof STUDY_SESSION_CLOSERS)[number];
export type StudyPause = v.InferOutput<typeof StudyPauseVo>;
export type StudyPauseEnding = (typeof STUDY_PAUSE_ENDINGS)[number];
export type ReturnRequest = v.InferOutput<typeof ReturnRequestVo>;
export type ReturnDecline = NonNullable<ReturnRequest['declined']>;
export type ProjectGoal = v.InferOutput<typeof ProjectGoalVo>;
export type StudentGoal = v.InferOutput<typeof StudentGoalVo>;
/** Учёба записи в polis; целей нет — ни одной ещё не заводили. */
export type StudyLinks = {
  readonly goals: readonly StudentGoal[];
  readonly lesson?: v.InferOutput<typeof OpenLessonVo>;
};
