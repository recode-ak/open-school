import { describe, expect, it } from 'bun:test';
import * as v from 'valibot';
import { StreamArDef } from './stream.ar';
import { MENTOR, MODULE, SCHOOL, STREAM, snapshot } from './stream.fixture';
import { StreamState } from './stream.state';

const record = {
  uuid: STREAM,
  schoolId: SCHOOL,
  title: 'Поток JS-1',
  description: 'Основной поток',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: Date.UTC(2026, 5, 1, 12),
  status: 'enrollment',
  contentSnapshot: snapshot,
  createdAt: Date.UTC(2026, 5, 1, 10),
};

const parse = (value: unknown) => v.safeParse(StreamArDef.state, value);

describe('StreamState — поля', () => {
  it('заголовок и описание обрезаются по краям', () => {
    const res = parse({ ...record, title: '  Поток  ', description: ' Опис ' });
    expect(res.success && [res.output.title, res.output.description]).toEqual([
      'Поток',
      'Опис',
    ]);
  });

  it('принимает завершение и тему со сроком удаления', () => {
    const res = parse({
      ...record,
      status: 'completed',
      completedAt: Date.UTC(2026, 5, 2),
      topic: { handle: '-100123:42', removeAt: Date.UTC(2026, 5, 9) },
    });

    expect(res.success && res.output.topic).toEqual({
      handle: '-100123:42',
      removeAt: Date.UTC(2026, 5, 9),
    });
  });

  it('принимает момент удаления темы вместо самой темы', () => {
    const res = parse({
      ...record,
      status: 'completed',
      topicRemovedAt: Date.UTC(2026, 5, 9),
    });

    expect(res.success && 'topic' in res.output).toBe(false);
  });

  it('отклоняет тему с пустым handle', () => {
    const res = parse({ ...record, topic: { handle: '' } });

    expect(res.success).toBe(false);
    expect(res.issues?.[0]?.message).toBe(
      'Ссылка на тему не может быть пустой',
    );
  });

  it.each([
    ['пустой заголовок', { title: '   ' }, 'Название не может быть пустым'],
    ['пустое описание', { description: '' }, 'Описание не может быть пустым'],
  ])('отклоняет %s с текстом для человека (DOM-20)', (_, extra, issue) => {
    const res = parse({ ...record, ...extra });

    expect(res.success).toBe(false);
    expect(res.issues?.[0]?.message).toBe(issue);
  });

  it('отклоняет пустой заголовок проекта в снимке', () => {
    const res = parse({
      ...record,
      contentSnapshot: [{ ...snapshot[0], projectTitle: '' }],
    });

    expect(res.success).toBe(false);
  });
});

// Д-15 (Ф5): срок без занятий — необязательное поле. Поток без поля читается
// (срок 30), с полем — прежней схемой (откат): поле отбрасывается.
describe('StreamState — срок без занятий (Д-15)', () => {
  it('поток без поля читается, с полем — сохраняет его', () => {
    const plain = parse(record);
    const own = parse({ ...record, idleTermDays: 14 });

    expect(plain.success && 'idleTermDays' in plain.output).toBe(false);
    expect(own.success && own.output.idleTermDays).toBe(14);
  });

  it('поток с полем прежней схемой — успех, поле отброшено', () => {
    const previous = v.object(v.omit(StreamState, ['idleTermDays']).entries);
    const res = v.safeParse(previous, {
      ...record,
      updatedAt: record.createdAt,
      version: 0,
      idleTermDays: 14,
    });

    expect(res.success).toBe(true);
    expect(res.output).not.toHaveProperty('idleTermDays');
  });

  it.each([0, 1.5])('срок %p — не целое ≥ 1, отказ', (idleTermDays) => {
    expect(parse({ ...record, idleTermDays }).success).toBe(false);
  });
});

describe('StreamState — момент запуска (п2 Ф2, С1)', () => {
  it('поток без launchedAt (запущен до выкатки) читается, с полем — сохраняет его', () => {
    const plain = parse({ ...record, status: 'active' });
    const launched = parse({
      ...record,
      status: 'active',
      launchedAt: Date.UTC(2026, 5, 1, 14),
    });

    expect(plain.success && 'launchedAt' in plain.output).toBe(false);
    expect(launched.success && launched.output.launchedAt).toBe(
      Date.UTC(2026, 5, 1, 14),
    );
  });

  it('поток с полем прежней схемой (откат) — успех, поле отброшено', () => {
    const previous = v.object(v.omit(StreamState, ['launchedAt']).entries);
    const res = v.safeParse(previous, {
      ...record,
      status: 'active',
      updatedAt: record.createdAt,
      version: 0,
      launchedAt: Date.UTC(2026, 5, 1, 14),
    });

    expect(res.success).toBe(true);
    expect(res.output).not.toHaveProperty('launchedAt');
  });
});
