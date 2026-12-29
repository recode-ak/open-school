import { describe, expect, test } from 'bun:test';
import { createSchool, TEST_SCHOOL, U7_SCHOOL_STATIC } from './school';

const groups = {
  communityGroup: { id: -1, url: 'https://t.me/+c' },
  studentGroup: { id: -2, inviteUrl: 'https://t.me/+s' },
};

describe('createSchool', () => {
  test('без переопределений менторы и организаторы — из статики школы', () => {
    const school = createSchool(groups);

    expect(school.mentors).toEqual([...U7_SCHOOL_STATIC.mentors]);
    expect(school.organizers).toEqual([...U7_SCHOOL_STATIC.organizers]);
  });

  test('переопределённые менторы не меняют организаторов', () => {
    const customMentor = '44444444-4444-4444-8444-444444444444';
    const school = createSchool({ ...groups, mentors: [customMentor] });

    expect(school.mentors).toEqual([customMentor]);
    expect(school.organizers).toEqual([...U7_SCHOOL_STATIC.organizers]);
  });

  test('переопределённые организаторы не меняют менторов', () => {
    const school = createSchool({ ...groups, organizers: ['o-1'] });

    expect(school.organizers).toEqual(['o-1']);
    expect(school.mentors).toEqual([...U7_SCHOOL_STATIC.mentors]);
  });

  test('createSchool переносит timeZone из статики', () => {
    expect(createSchool(groups).timeZone).toBe('Asia/Oral');
  });
});

describe('статика школы', () => {
  test('полис живой школы — не полис тестовой, начало имён то же', () => {
    const { polis } = createSchool(groups);

    expect(polis).toEqual(U7_SCHOOL_STATIC.polis);
    expect(polis.id).not.toBe(TEST_SCHOOL.polis.id);
    expect(polis.namePrefix).toBe(TEST_SCHOOL.polis.namePrefix);
  });

  test('организатор — тот же uuid, что единственный ментор', () => {
    expect(U7_SCHOOL_STATIC.organizers).toEqual([...U7_SCHOOL_STATIC.mentors]);
  });
});
