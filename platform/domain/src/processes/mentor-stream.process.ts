import { ProcessDef } from 'dmg-core';
import { OpenSchoolActors } from '../open-school.actors';
import {
  ActivateStreamUcDef,
  ApproveEnrollmentRequestUcDef,
  ArchiveStreamUcDef,
  CompleteStreamUcDef,
  CompleteStudentUcDef,
  CreateStreamUcDef,
  DeclineEnrollmentRequestUcDef,
  DeclineReturnRequestUcDef,
  EditStreamUcDef,
  EnrollStudentUcDef,
  NoticeStreamStartsJobDef,
  OpenCompletableTaskErDef,
  OpenEnrollmentRequestTaskErDef,
  OpenOutcomeDueTaskErDef,
  OpenReturnRequestTaskErDef,
  ReinstateStudentUcDef,
  SyncStartDueTaskErDef,
} from '../stream/contract';
import { ConfirmWishErDef, InviteWishersErDef } from '../wish/contract';
import { IdleProcessDef } from './idle.process';
import { ReviewProcessDef } from './review.process';

/**
 * Поток ментора: верхний процесс, один поток — один круг. Начало — первый
 * этап. Отменить набор нельзя: из него один ход — запуск.
 *
 * Запустить, завершить, убрать в архив и поставить итог может и
 * модератор; изменить поток — ещё и организатор школы. Вне процесса:
 * закрытие и сверка задач, правка текстов потока, обновление программы потока
 * (скрипт), исправление итога после завершения, темы потоков и группа
 * студентов.
 */
export const MentorStreamProcessDef = ProcessDef.define({
  name: 'mentor-stream',
  label: 'Поток ментора',
  description: 'От решения открыть поток до завершения и архива.',
  actors: OpenSchoolActors,
  outcomes: {
    archived: 'Поток в архиве',
    finished: 'Поток завершён, в архив не убран',
  },
  stages: {
    plan: {
      label: 'Решает открыть поток',
      description:
        'Человек заполнил анкету курса — программа пишет менторам, которые вели или ведут потоки этого курса. Ментор выбирает модуль, дату старта и, если нужно, кодовое слово.',
      who: ['mentor', 'program'],
      operations: [ConfirmWishErDef, CreateStreamUcDef],
      next: [{ when: 'поток создан', to: 'recruit' }],
    },
    recruit: {
      label: 'Набирает студентов',
      description:
        'Программа приглашает тех, кто ждёт этот модуль или курс, который с него начинается; люди записываются сами. Дату старта и кодовое слово можно поменять.',
      who: ['mentor', 'student', 'program'],
      operations: [InviteWishersErDef, EnrollStudentUcDef, EditStreamUcDef],
      next: [
        { when: 'настал день старта', to: 'launch' },
        { when: 'группа готова раньше', to: 'launch' },
      ],
    },
    launch: {
      label: 'Запускает поток',
      description:
        'В день старта программа заводит ментору задачу «пора запустить». Студенты получают первый шаг.',
      who: ['mentor', 'program'],
      operations: [
        NoticeStreamStartsJobDef,
        ActivateStreamUcDef,
        EditStreamUcDef,
        SyncStartDueTaskErDef,
      ],
      next: [
        { when: 'поток запущен', to: 'lead' },
        { when: 'перенёс старт на другой день', to: 'recruit' },
      ],
    },
    lead: {
      label: 'Ведёт поток',
      description:
        'Решает по заявкам в идущий поток и по просьбам вернуться. Кто-то перестал заниматься — помогает вернуться, может увеличить срок без занятий. Кто-то ушёл — 7 дней открыто окно отзывов о нём.',
      who: ['mentor', 'program', 'student'],
      operations: [
        OpenEnrollmentRequestTaskErDef,
        ApproveEnrollmentRequestUcDef,
        DeclineEnrollmentRequestUcDef,
        OpenReturnRequestTaskErDef,
        ReinstateStudentUcDef,
        DeclineReturnRequestUcDef,
        EditStreamUcDef,
      ],
      nested: {
        process: IdleProcessDef,
        outcomes: {
          resumed: { to: 'lead' },
          paused: { to: 'lead' },
          gone: { to: 'lead' },
        },
      },
      next: [
        { when: 'студенту пора поставить итог', to: 'outcomes' },
        { when: 'никто не учится, заявок и просьб нет', to: 'finish' },
      ],
    },
    outcomes: {
      label: 'Ставит итоги',
      description:
        'Каждому студенту свой: пройден, пройден, но не освоен, или не пройден. Прошёл программу — ментору приходит задача; поставить итог можно и раньше. Рядом 7 дней открыто окно отзывов о студенте.',
      who: ['mentor', 'program'],
      operations: [OpenOutcomeDueTaskErDef, CompleteStudentUcDef],
      nested: {
        process: ReviewProcessDef,
        outcomes: { closed: { to: 'outcomes' } },
      },
      next: [
        { when: 'кто-то ещё учится или ждёт решения', to: 'lead' },
        {
          when: 'итог есть у всех, кто не ушёл, заявок и просьб нет',
          to: 'finish',
        },
      ],
    },
    finish: {
      label: 'Завершает поток',
      description:
        'Если студенты были, программа заводит ментору задачу «поток можно завершить». После завершения ни записаться, ни вернуться нельзя.',
      who: ['mentor', 'program'],
      operations: [OpenCompletableTaskErDef, CompleteStreamUcDef],
      next: [
        { when: 'поток завершён', to: 'archive' },
        { when: 'пришла заявка или просьба вернуться', to: 'lead' },
        { when: 'ментор сам вернул ушедшего', to: 'lead' },
      ],
    },
    archive: {
      label: 'Убирает поток в архив',
      description:
        'Поток больше нельзя менять, в каталоге он — среди архивных. Материалы студентам остаются. Можно и не убирать.',
      who: ['mentor'],
      operations: [ArchiveStreamUcDef],
      next: [
        { when: 'убрал в архив', outcome: 'archived' },
        { when: 'оставил как есть', outcome: 'finished' },
      ],
    },
  },
});
