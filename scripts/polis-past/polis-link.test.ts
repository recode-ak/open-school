import { expect, test } from 'bun:test';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import type { ScriptApp } from '../_app';
import { PolisLink } from './polis-link';

test.each([
  ['completed', true],
  ['stopped', false],
])('проект уже закрыт как %s — сделано: %s', async (state, isDone) => {
  const error = { code: ProjectErrors.CLOSED.code, payload: { state } };
  const app = { run: async () => ({ ok: false, error }) };
  const link = new PolisLink(app as unknown as ScriptApp, async () => {});
  const step = { name: 'completeProject', input: {}, by: '' };
  expect((await link.perform(step as never)).ok).toBe(isDone);
});
