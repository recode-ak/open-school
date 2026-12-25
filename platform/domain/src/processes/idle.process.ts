import { ProcessDef } from 'dmg-core';
import { OpenSchoolActors } from '../open-school.actors';
import {
  DropStudentUcDef,
  EditStreamUcDef,
  InactivitySweepJobDef,
  KeepStudentUcDef,
  OpenStudentIdleTaskErDef,
  OpenStudyStalledTaskErDef,
  StartSessionUcDef,
  TakePauseUcDef,
} from '../stream/contract';

/**
 * Простой студента в идущем потоке. Ждущих итога обход не трогает: простой
 * идёт только на этапе «Учится».
 */
export const IdleProcessDef = ProcessDef.define({
  name: 'idle',
  label: 'Перестал заниматься',
  description: 'Помочь продолжить или честно остановиться.',
  actors: OpenSchoolActors,
  outcomes: {
    resumed: 'Снова занимается',
    paused: 'Взял паузу',
    gone: 'Больше не учится в потоке',
  },
  stages: {
    noticed: {
      label: 'Программа замечает простой',
      description:
        'Три дня без занятий (после запуска ни разу не занимался — сутки) или пауза кончилась, а человек не вернулся, — студенту приходит задача «Учёба стоит».',
      who: ['program'],
      operations: [InactivitySweepJobDef, OpenStudyStalledTaskErDef],
      next: [{ when: 'студенту написали', to: 'decides' }],
    },
    decides: {
      label: 'Студент решает, что делать',
      description: 'Заняться, взять паузу или уйти. Может и промолчать.',
      who: ['student'],
      operations: [StartSessionUcDef, TakePauseUcDef, DropStudentUcDef],
      next: [
        { when: 'начал занятие', outcome: 'resumed' },
        { when: 'взял паузу', outcome: 'paused' },
        { when: 'ушёл сам', outcome: 'gone' },
        { when: 'не занимается уже неделю', to: 'told' },
        { when: 'вышел срок потока без занятий', to: 'lapse' },
      ],
    },
    told: {
      label: 'Ментор узнаёт о простое',
      description:
        'Ментору приходит задача «не занимается»; после паузы — через 2 дня после её конца. Напоминание можно отложить.',
      who: ['program', 'mentor'],
      operations: [
        InactivitySweepJobDef,
        OpenStudentIdleTaskErDef,
        KeepStudentUcDef,
      ],
      next: [
        { when: 'решил поговорить', to: 'talk' },
        { when: 'выбрал «Напомнить позже»', to: 'told' },
        { when: 'выбрал «Не напоминать»', to: 'decides' },
        { when: 'студент отозвался сам', to: 'decides' },
        { when: 'вышел срок потока без занятий', to: 'lapse' },
      ],
    },
    talk: {
      label: 'Ментор говорит со студентом',
      description: 'Звонок или личное сообщение — вне программы.',
      who: ['mentor', 'student'],
      outside: true,
      next: [{ when: 'поговорили', to: 'decides' }],
    },
    lapse: {
      label: 'Программа предупреждает, что учёба закончится',
      description:
        'Срок без занятий у потока свой. Сначала предупреждение студенту, через 2 дня — ментору, ещё через 2 — запись «перестал учиться». Ментор увеличил срок — предупреждения снимаются.',
      who: ['program', 'mentor'],
      operations: [InactivitySweepJobDef, EditStreamUcDef],
      next: [
        { when: 'студент отозвался или срок увеличен', to: 'decides' },
        { when: 'ментор решил поговорить', to: 'talk' },
        { when: 'так и не отозвался', outcome: 'gone' },
      ],
    },
  },
});
