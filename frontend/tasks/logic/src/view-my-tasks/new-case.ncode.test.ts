import { describe, expect, test } from 'bun:test';
import { ServiceSilent } from '@o-scl/fe-app';
import { MyTasksScreenDef, TaskKindSocketDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import type { PlugShowOf } from 'dmg-ui';
import { ReadStub } from 'dmg-ui/testing';
import { NewCaseNotificationCode } from './new-case.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код «📋 Новая задача»: строка задачи — из показа вклада вида задачи (событие задач
// даёт вид, ключ и `refs`); сборку показа по коду вклада и чтение от имени
// получателя держит пакет, здесь — выбор строки и ссылка.

const KIND = 'test.case';
const OTHER_KIND = 'test.other';
const KEY = '00000000-0000-4000-8000-0000000c0001';
const REFS = { caseId: KEY };

const payload = {
  kind: KIND,
  key: KEY,
  refs: REFS,
  executorId: '00000000-0000-4000-8000-0000000e0001',
};

type Show = PlugShowOf<typeof TaskKindSocketDef>;

const showOf = (texts: Show['texts']): Show => ({
  plug: 'testCase',
  key: KIND,
  texts,
  variants: [],
  given: { refs: REFS },
  take: {},
  data: {},
});

const code = new NewCaseNotificationCode();

describe('newCase — строка задачи', () => {
  test('Н-1. показ с notice → строка — notice, показ в данных; вклад спрошен видом и refs из события', async () => {
    const show = showOf({ title: 'Что случилось', notice: 'Строка задачи' });
    const stub = new ReadStub().answerShow(TaskKindSocketDef, KIND, show);

    expect(
      await code.load(stub.notificationContext({ place: PLACE, payload })),
    ).toEqual(ok({ line: 'Строка задачи', case: show }));
    expect(stub.shown).toEqual([
      { socket: TaskKindSocketDef.name, key: KIND, given: { refs: REFS } },
    ]);
  });

  test('Н-2. показ без notice → строка — «что случилось»', async () => {
    const show = showOf({ title: 'Что случилось' });
    const stub = new ReadStub().answerShow(TaskKindSocketDef, KIND, show);

    expect(
      await code.load(stub.notificationContext({ place: PLACE, payload })),
    ).toEqual(ok({ line: 'Что случилось', case: show }));
  });

  test('Н-3. вклад ответил «задачи нет» → данных нет', async () => {
    const stub = new ReadStub().answerShow(TaskKindSocketDef, KIND, undefined);

    expect(
      await code.load(stub.notificationContext({ place: PLACE, payload })),
    ).toEqual(ok({}));
  });

  test('Н-3. вида нет среди вкладов места → данных нет, вклад чужого вида не спрошен', async () => {
    const stub = new ReadStub().answerShow(
      TaskKindSocketDef,
      OTHER_KIND,
      showOf({ title: 'Чужое' }),
    );

    expect(
      await code.load(stub.notificationContext({ place: PLACE, payload })),
    ).toEqual(ok({}));
    expect(stub.shown).toEqual([]);
  });
});

describe('newCase — вклад бросил', () => {
  const loadWith = (fault: unknown) =>
    code.load({
      ...new ReadStub().notificationContext({ place: PLACE, payload }),
      plugs: {
        keys: () => [KIND],
        show: async () => {
          throw fault;
        },
      },
    });

  test('Н-5. сервис молчит → данные с признаком, сообщение уходит', async () => {
    const silent = ServiceSilent.faultOf(
      CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }),
      'testCase: отказ чтения',
    );

    expect(await loadWith(silent)).toEqual(ok({ silent: true }));
  });

  test('Н-5. прочий бросок вклада — наружу', async () => {
    const fault = new Error('дефект вклада');

    await expect(loadWith(fault)).rejects.toBe(fault);
  });
});

describe('newCase — ссылка', () => {
  test('Н-4. «▶️ К задаче» — «Мои задачи» на задаче: вид и ключ из события', () => {
    expect(code.links(undefined, payload)).toEqual([
      MyTasksScreenDef.at({ kind: KIND, key: KEY }),
    ]);
  });
});
