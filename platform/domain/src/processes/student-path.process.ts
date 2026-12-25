import { ProcessDef } from 'dmg-core';
import { OpenSchoolActors } from '../open-school.actors';
import {
  ActivateStreamUcDef,
  ApproveEnrollmentRequestUcDef,
  CompleteStepUcDef,
  CompleteStreamUcDef,
  CompleteStudentUcDef,
  CreateStreamUcDef,
  DeclineEnrollmentRequestUcDef,
  DeclineReturnRequestUcDef,
  DropStudentUcDef,
  EnrollStudentUcDef,
  NoticeStreamStartsJobDef,
  OpenEnrollmentRequestTaskErDef,
  OpenOutcomeDueTaskErDef,
  OpenReturnRequestTaskErDef,
  ReinstateStudentUcDef,
  RequestReturnUcDef,
  SetNextPreferenceUcDef,
  StartSessionUcDef,
  TakePauseUcDef,
} from '../stream/contract';
import {
  AbandonWishErDef,
  CancelWishUcDef,
  ConfirmWishErDef,
  CreateCourseWishUcDef,
  CreateModuleWishUcDef,
  FulfillWishErDef,
  InviteWishersErDef,
  WishFromNextChoiceErDef,
} from '../wish/contract';
import { IdleProcessDef } from './idle.process';
import { ReviewProcessDef } from './review.process';
import { SurveyProcessDef } from './survey.process';

/**
 * Путь студента: верхний процесс школы, один модуль — один круг. Начало —
 * первый этап.
 *
 * На этапах — операции, которые двигают человека по пути или зовут того, чей
 * сейчас ход. Вне процесса: закрытие и сверка задач, ход занятия (закончить,
 * продолжить, вернуть), правка, архив и обновление программы потока (новые
 * шаги снимают «ждёт итога»), группа студентов и темы потоков, чтения.
 */
export const StudentPathProcessDef = ProcessDef.define({
  name: 'student-path',
  label: 'Путь студента',
  description: 'От желания учиться до итога модуля и выбора, что дальше.',
  actors: OpenSchoolActors,
  outcomes: {
    done: 'Получил итог, дальше пока не идёт',
    left: 'Ушёл из потока',
    cancelled: 'Передумал до записи',
  },
  stages: {
    want: {
      label: 'Хочет учиться',
      description:
        'Отмечает желание пройти курс или модуль. Есть у курса анкета — сначала отвечает на неё.',
      who: ['student', 'program'],
      operations: [
        CreateCourseWishUcDef,
        CreateModuleWishUcDef,
        ConfirmWishErDef,
        AbandonWishErDef,
      ],
      nested: {
        process: SurveyProcessDef,
        outcomes: { full: { to: 'open' }, dropped: { outcome: 'cancelled' } },
      },
      next: [
        { when: 'анкеты нет, желание записано', to: 'open' },
        { when: 'поток уже открыт, записывается без желания', to: 'join' },
      ],
    },
    open: {
      label: 'Ждёт набора',
      description:
        'Ментор создаёт поток — приглашение уходит тем, кто ждёт этот модуль или курс, который с него начинается.',
      who: ['mentor', 'program', 'student'],
      operations: [CreateStreamUcDef, InviteWishersErDef, CancelWishUcDef],
      next: [
        { when: 'получил приглашение', to: 'join' },
        { when: 'поток уже открыт, записывается сам', to: 'join' },
        { when: 'выпускник сменил выбор или ментор исправил итог', to: 'next' },
        { when: 'отменил желание', outcome: 'cancelled' },
      ],
    },
    join: {
      label: 'Записывается в поток',
      description:
        'В набор — сразу. В идущий поток — заявкой, её решает ментор.',
      who: ['student', 'mentor', 'program'],
      operations: [
        EnrollStudentUcDef,
        OpenEnrollmentRequestTaskErDef,
        ApproveEnrollmentRequestUcDef,
        DeclineEnrollmentRequestUcDef,
        FulfillWishErDef,
      ],
      next: [
        { when: 'записан в набор', to: 'start' },
        { when: 'заявка в идущий поток принята', to: 'study' },
        { when: 'заявка отклонена, можно подать снова', to: 'join' },
        { when: 'не записался, желание осталось', to: 'open' },
        { when: 'не записался, желания не было', outcome: 'cancelled' },
      ],
    },
    start: {
      label: 'Ждёт запуска потока',
      description:
        'В день старта программа напоминает ментору запустить поток.',
      who: ['mentor', 'program', 'student'],
      operations: [
        NoticeStreamStartsJobDef,
        ActivateStreamUcDef,
        DropStudentUcDef,
      ],
      next: [
        { when: 'поток запущен', to: 'study' },
        { when: 'ушёл до старта', to: 'left' },
      ],
    },
    study: {
      label: 'Учится',
      description:
        'Проходит шаги на занятиях. Пауза — тоже учёба. Перестал заниматься — программа и ментор помогают вернуться или остановиться.',
      who: ['student', 'mentor'],
      operations: [
        StartSessionUcDef,
        CompleteStepUcDef,
        TakePauseUcDef,
        DropStudentUcDef,
        CompleteStudentUcDef,
      ],
      nested: {
        process: IdleProcessDef,
        outcomes: {
          resumed: { to: 'study' },
          paused: { to: 'study' },
          gone: { to: 'left' },
        },
      },
      next: [
        { when: 'прошёл программу', to: 'result' },
        { when: 'ментор поставил итог раньше', to: 'next' },
        { when: 'ушёл сам', to: 'left' },
      ],
    },
    result: {
      label: 'Ждёт итога',
      description:
        'Итог ставит ментор: пройден, пройден, но не освоен, или не пройден.',
      who: ['mentor', 'program', 'student'],
      operations: [
        OpenOutcomeDueTaskErDef,
        CompleteStudentUcDef,
        DropStudentUcDef,
      ],
      next: [
        { when: 'итог поставлен', to: 'next' },
        { when: 'ушёл, не дождавшись итога', to: 'left' },
      ],
    },
    next: {
      label: 'Выбирает, что дальше',
      description:
        'Учиться дальше (если модуль пройден), повторить его или пока не решать. Рядом 7 дней открыто окно отзывов — выбор его не ждёт.',
      who: ['student', 'mentor', 'program'],
      operations: [
        SetNextPreferenceUcDef,
        WishFromNextChoiceErDef,
        CompleteStudentUcDef,
      ],
      nested: {
        process: ReviewProcessDef,
        outcomes: { closed: { to: 'next' } },
      },
      next: [
        { when: 'хочет дальше или повторить', to: 'open' },
        { when: 'ментор исправил итог, выбор заново', to: 'next' },
        { when: 'не решил или модулей больше нет', outcome: 'done' },
      ],
    },
    left: {
      label: 'Ушёл, но может вернуться',
      description:
        'Просится обратно, решает ментор; ментор может вернуть и сам. Рядом открыто окно отзывов — вернуться оно не мешает.',
      who: ['student', 'mentor', 'program'],
      operations: [
        RequestReturnUcDef,
        OpenReturnRequestTaskErDef,
        ReinstateStudentUcDef,
        DeclineReturnRequestUcDef,
        CompleteStreamUcDef,
      ],
      nested: {
        process: ReviewProcessDef,
        outcomes: { closed: { to: 'left' } },
      },
      next: [
        { when: 'ментор вернул в поток', to: 'study' },
        { when: 'ментор вернул, программа уже пройдена', to: 'result' },
        { when: 'ушёл до старта и записывается снова', to: 'join' },
        { when: 'ментор отказал, можно попроситься снова', to: 'left' },
        { when: 'поток завершён, вернуться нельзя', outcome: 'left' },
      ],
    },
  },
});
