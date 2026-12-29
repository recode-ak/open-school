import { describe, expect, it } from 'bun:test';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { err, ok } from 'dmg-core';
import { testUuid } from 'dmg-core/testing';
import { PolisMarks } from './polis-marks';
import type { CallReports } from './study-past.types';

const SCHOOL = testUuid('полис школы');

const marksOver = (answer: unknown) => {
  const calls: unknown[] = [];
  const call = (async ({ name }: { name: string }, input: unknown) => {
    calls.push([name, input]);
    return answer;
  }) as unknown as CallReports;
  return { marks: new PolisMarks(call), calls };
};

describe('PolisMarks', () => {
  it('действующая метка — какая стоит, хоть и снаружи', async () => {
    const { marks, calls } = marksOver(ok({ active: { mark: 'sensitive' } }));
    expect(await marks.active(SCHOOL)).toBe('sensitive');
    expect(calls).toEqual([['getReportingMark', { polisId: SCHOOL }]]);
  });

  it('не помечен — ничего', async () => {
    const { marks } = marksOver(ok({}));
    expect(await marks.active(SCHOOL)).toBeUndefined();
  });

  it('ставит auto на один полис', async () => {
    const { marks, calls } = marksOver(ok({}));
    await marks.setAuto(SCHOOL);
    expect(calls).toEqual([
      ['setReportingMark', { polisId: SCHOOL, mark: 'auto' }],
    ]);
  });

  it('polis отказал — ошибка с кодом, а не «метки нет»', async () => {
    const { marks } = marksOver(err(PolisErrors.NOT_FOUND.make({})));
    const code = PolisErrors.NOT_FOUND.code;
    expect(marks.active(SCHOOL)).rejects.toThrow(code);
    expect(marks.setAuto(SCHOOL)).rejects.toThrow(code);
  });
});
