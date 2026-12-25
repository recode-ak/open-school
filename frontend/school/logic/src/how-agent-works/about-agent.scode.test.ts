import { describe, expect, test } from 'bun:test';
import { AboutAgentScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { SCHOOL_FACTS } from '../school-facts.test-kit';
import { SchoolTestSet } from '../school-test-set.test-kit';

const openAbout = () =>
  new RuntimeKit(SchoolTestSet.codes(SCHOOL_FACTS)).runtime.open(
    AboutAgentScreenDef.at({}),
    RuntimeKit.options(),
  );

describe('как работает агент', () => {
  test('открытие — число вопросов в день', async () => {
    const view = (await openAbout()).view();

    expect(view.status).toBe('ready');
    expect(view.data).toEqual({ questionsPerDay: 20 });
  });

  test('«Спросить» — новый разговор с агентом', async () => {
    const screen = await openAbout();

    expect(
      await screen.act({
        action: 'ask',
        revision: 1,
        trace: requestTrace('r-act'),
      }),
    ).toEqual({
      kind: 'moved',
      address: { screen: 'openSchoolUi/agent/agent', params: { fresh: true } },
    });
  });

  test('«Главное меню» — выход', async () => {
    const screen = await openAbout();

    expect(
      await screen.act({
        action: 'mainMenu',
        revision: 1,
        trace: requestTrace('r-act'),
      }),
    ).toEqual({ kind: 'exited', exit: 'mainMenu' });
  });
});
