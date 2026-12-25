import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo, userOf, usersFound } from '@o-scl/fe-app/testing';
import { SchoolHubScreenDef } from '@o-scl/ui';
import { CoreErrors, ErrorDef, err } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { MENTOR_1, MENTOR_2, SCHOOL_FACTS } from '../school-facts.test-kit';
import type { SchoolFacts } from '../school-facts.types';
import { SchoolTestSet } from '../school-test-set.test-kit';

// Код хаба школы: имена менторов — декоративная строка, её
// отсутствие или отказ чтения хаб не закрывают; «Отзывы» открывают первую
// страницу (остальные двери — адреса без параметров, их держат Def и тип).

const REVIEWS_ID = 'openSchoolUi/school/schoolReviews';
const trace = requestTrace('r-act');

const kitOf = (facts: SchoolFacts = SCHOOL_FACTS) =>
  new RuntimeKit(SchoolTestSet.codes(facts));

const openHub = (kit: RuntimeKit) =>
  kit.runtime.open(SchoolHubScreenDef.at({}), RuntimeKit.options());

/** `getUsersByIds` отвечает профилями из `names` по порядку входа. */
const answerNames = (kit: RuntimeKit, names: Record<string, string>) =>
  kit.ucs.answer(GetUsersByIdsUcDef, (call) =>
    usersFound(
      ...(call.input as { userIds: string[] }).userIds.flatMap((id) => {
        const name = names[id];
        return name === undefined
          ? []
          : [userOf({ uuid: id, name, createdAt: STARTED })];
      }),
    ),
  );

/** Момент регистрации менторов в ответе `getUsersByIds`. */
const STARTED = Date.UTC(2026, 5, 1, 10);

const NAMES = { [MENTOR_1]: 'Алиса', [MENTOR_2]: 'Боб' };

describe('хаб школы — открытие', () => {
  test('данные из сведений школы и имена менторов, статус ready', async () => {
    const kit = kitOf();
    answerNames(kit, NAMES);

    const view = (await openHub(kit)).view();

    expect(view.status).toBe('ready');
    expect(view.data).toEqual({
      name: SCHOOL_FACTS.name,
      description: SCHOOL_FACTS.description,
      mentors: ['Алиса', 'Боб'],
    });
  });

  test('имена менторов читаются одним вызовом getUsersByIds по менторам школы', async () => {
    const kit = kitOf();
    answerNames(kit, NAMES);

    await openHub(kit);

    expect(kit.ucs.calls).toEqual([
      {
        module: 'user',
        uc: 'getUsersByIds',
        input: { userIds: [MENTOR_1, MENTOR_2] },
        requestId: 'r-open',
      },
    ]);
  });

  test('менторов у школы нет — getUsersByIds не вызывается, список менторов пуст', async () => {
    const kit = kitOf({ ...SCHOOL_FACTS, mentors: [] });

    const view = (await openHub(kit)).view();

    expect(kit.ucs.calls).toEqual([]);
    expect(view.status).toBe('ready');
    expect(view.data).toEqual({
      name: SCHOOL_FACTS.name,
      description: SCHOOL_FACTS.description,
      mentors: [],
    });
  });

  test('отказ getUsersByIds — хаб открыт без менторов, статус ready', async () => {
    const kit = kitOf();
    const denied = CoreErrors.ACCESS_DENIED.make({
      rule: 'allowAll',
      denyMessage: 'Профили недоступны.',
    });
    kit.ucs.answer(GetUsersByIdsUcDef, err(ErrorDef.serialize(denied)));

    const view = (await openHub(kit)).view();

    expect(view.status).toBe('ready');
    expect((view.data as { mentors: string[] }).mentors).toEqual([]);
  });
});

describe('хаб школы — действия', () => {
  const readyHub = async () => {
    const kit = kitOf();
    answerNames(kit, NAMES);
    return openHub(kit);
  };

  test('«Отзывы» — moved на отзывы с первой страницы', async () => {
    const hub = await readyHub();

    const outcome = await hub.act({ action: 'reviews', revision: 1, trace });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: REVIEWS_ID, params: { page: 0 } },
    });
  });
});

describe('хаб школы — двери без параметров', () => {
  test.each([
    ['community', movedTo('schoolCommunity', {})],
    ['info', movedTo('schoolInfo', {})],
    ['agent', movedTo('aboutAgent', {})],
    ['streams', movedTo('streamCatalog', {})],
    ['mainMenu', { kind: 'exited', exit: 'mainMenu' }],
  ] as const)('дверь «%s» → экран', async (action, expected) => {
    const kit = kitOf();
    answerNames(kit, NAMES);
    const screen = await openHub(kit);

    expect(await screen.act({ action, revision: 1, trace })).toEqual(expected);
  });
});
