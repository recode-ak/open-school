import { describe, expect, it } from 'bun:test';
import { StreamPolisSummary } from './stream-polis-summary';
import { StudentAr } from './student/student.ar';
import { OTHER_USER, stored, T0, T1, USER } from './student/student.fixture';
import type { StudentState } from './student/student.state';

const THIRD = '30000000-0000-4000-8000-000000000003';

const student = (
  userId: string,
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) =>
  StudentAr.restore(
    stored(status, { uuid: crypto.randomUUID(), userId, ...extra }),
  );
const gone = {
  abandonDetails: { who: 'self', cause: 'voluntary' },
  stays: [{ from: T0, came: 'self', gone: { at: T1, by: 'self' } }],
} satisfies Partial<StudentState>;
const text = (...students: StudentAr[]) =>
  new StreamPolisSummary(students).text();

describe('StreamPolisSummary', () => {
  it('учились все участники, прошли — только с исходом «пройден»', () => {
    expect(
      text(
        student(USER, 'advanced'),
        student(OTHER_USER, 'not_advanced'),
        student(THIRD, 'unfinished'),
      ),
    ).toBe('Поток завершён. Учились 3, прошли модуль 1');
  });

  it('ушедший тоже учился', () => {
    expect(
      text(student(USER, 'advanced'), student(OTHER_USER, 'abandoned', gone)),
    ).toBe('Поток завершён. Учились 2, прошли модуль 1');
  });

  it('повторная запись того же человека — один человек', () => {
    expect(
      text(student(USER, 'abandoned', gone), student(USER, 'advanced')),
    ).toBe('Поток завершён. Учились 1, прошли модуль 1');
    expect(text(student(USER, 'advanced'), student(USER, 'advanced'))).toBe(
      'Поток завершён. Учились 1, прошли модуль 1',
    );
  });

  it('заявка и отказ — не участие', () => {
    expect(
      text(
        student(USER, 'advanced'),
        student(OTHER_USER, 'requested'),
        student(THIRD, 'declined'),
      ),
    ).toBe('Поток завершён. Учились 1, прошли модуль 1');
  });

  it('никого не было', () => {
    expect(text()).toBe('Поток завершён. Учились 0, прошли модуль 0');
  });
});
