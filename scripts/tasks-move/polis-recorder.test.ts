import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import {
  ListAppTasksUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { expectOk } from 'dmg-core/testing';
import { PolisLink } from '../polis-link';
import { PolisRecorder } from './polis-recorder';

let asked: { path: string; uc: string }[];
let polis: Bun.Server<undefined>;
let recorder: PolisRecorder;

beforeEach(() => {
  asked = [];
  polis = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: async (request) => {
      const { uc } = JSON.parse(await request.text());
      asked.push({ path: new URL(request.url).pathname, uc });
      return Response.json({ ok: true, value: [] });
    },
  });
  recorder = new PolisRecorder(polis.url.origin, [ProjectsModuleDef]);
});
afterEach(async () => {
  await recorder.stop();
  await polis.stop(true);
});

const call: PolisLink['call'] = (uc, input) =>
  new PolisLink(recorder.url, ProjectsModuleDef, 'test').call(uc, input);

describe('PolisRecorder', () => {
  it('чтение доходит до polis и возвращается', async () => {
    const read = await call(ListAppTasksUcDef, { app: SCHOOL_APP });

    expect(expectOk(read)).toEqual([]);
    expect(asked).toEqual([
      { path: `/api/${ProjectsModuleDef.name}`, uc: ListAppTasksUcDef.name },
    ]);
    expect(recorder.refused).toEqual([]);
  });

  it('сверка записана, а до polis не дошла', async () => {
    const list = { kind: 'stream.x', items: [] };

    const res = await call(SyncAppTasksUcDef, list);

    expect(expectOk(res)).toEqual({ opened: 0, closed: 0, refused: [] });
    expect(recorder.syncs).toEqual([list]);
    expect(asked).toEqual([]);
  });

  it('другая команда — отказ и помеха, polis о ней не узнал', async () => {
    const res = await fetch(`${recorder.url}/api/${ProjectsModuleDef.name}`, {
      method: 'POST',
      body: JSON.stringify({ uc: 'createProject', input: {} }),
    });

    expect(res.status).toBe(500);
    expect(recorder.refused).toEqual([
      `${ProjectsModuleDef.name}.createProject`,
    ]);
    expect(asked).toEqual([]);
  });
});
