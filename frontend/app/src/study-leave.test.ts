import { expect, test } from 'bun:test';
import { StudyLeave } from './study-leave';

// Как ушёл ушедший — одно место для всех модулей фронта: признаки исхода
// записи, которые отдаёт домен, → сам (`self`) или перестал учиться
// (`stopped`). «Не начинал» на вывод не влияет; признака ухода нет — прежняя
// запись без причины или запись не в уходе.

test.each([
  [['left_voluntarily'], 'self'],
  [['stopped_studying'], 'stopped'],
  [['never_started', 'left_voluntarily'], 'self'],
] as const)('признаки %j — %s', (signs, kind) => {
  expect(StudyLeave.of(signs)).toBe(kind);
});

test.each([[[]], [['passed']], [['never_started']]] as const)(
  'признаки %j — признака ухода нет',
  (signs) => {
    expect(StudyLeave.of(signs)).toBeUndefined();
  },
);
