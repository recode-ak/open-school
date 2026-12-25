import { expect, test } from 'bun:test';
import { OpenSchoolAgentManifest } from '@o-scl/domain';
import { OPEN_SCHOOL_AGENT_PROMPT } from './open-school-agent.prompt';

// Качество ответов по правилам проверяет проба с живой моделью (Ф5).

test('чтения, названные в правилах, агенту открыты', () => {
  const open: readonly string[] = OpenSchoolAgentManifest.operations.map(
    ({ name }) => name,
  );
  const named = OPEN_SCHOOL_AGENT_PROMPT.match(/\b(?:get|list)[A-Z]\w+/g) ?? [];
  expect(named).toContain('getUserStudy');
  expect(named.filter((name) => !open.includes(name))).toEqual([]);
});
