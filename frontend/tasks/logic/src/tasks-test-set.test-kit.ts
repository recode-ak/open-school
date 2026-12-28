import { ServiceSilent } from '@o-scl/fe-app';
import {
  OpenSchoolUiSetDef,
  ProfileUiModuleDef,
  TaskKindSocketDef,
  TasksUiModuleDef,
} from '@o-scl/ui';
import { CoreErrors, F } from 'dmg-core';
import {
  AppCodeLoaders,
  CodeLoader,
  CodeLoaders,
  PlugCode,
  PlugDef,
  type PlugLoadContext,
  type PlugLoaded,
  UiModuleDef,
  UiSetDef,
} from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';
import * as v from 'valibot';
import { tasksCodes } from './tasks-codes';

/** Вид задачи условного вклада — ключ в месте «вид задачи». */
export const TEST_CASE_KIND = 'test.case';

/**
 * Условный вклад в место «вид задачи»: сервис не знает своих потребителей,
 * поэтому его тест берёт свой вклад, а не вклады потоков и анкет. Вариант —
 * ссылка: решение и заметки вклада держат тесты кода вкладов у владельцев.
 */
const TestCasePlugDef = PlugDef.define({
  name: 'testCase',
  label: 'Условная задача',
  description: 'Задача условного модуля для тестов кода «Моих задач».',
  socket: TaskKindSocketDef,
  key: TEST_CASE_KIND,
  reads: [],
  data: v.object({
    caseId: F.uuid('задачи'),
    url: F.string('Адрес задачи'),
  }),
  texts: { title: '📌 Задача {caseId}', lines: ['Сведения задачи'] },
  variants: {
    open: {
      label: '🔗 Открыть',
      description: 'Ссылка на задачу.',
      effect: 'откроет задачу',
      link: 'url',
    },
  },
});

/**
 * Код условного вклада: ответ — по `refs` задачи. `gone` — «задачи нет»;
 * `refused` — чтение вклада отказало: `silent` — сервис молчит, `broken` — дефект;
 * `who` и `since` — о ком и с какого момента задача ждёт (нет — поля нет).
 */
class TestCasePlugCode extends PlugCode<typeof TestCasePlugDef> {
  override async load({
    given,
  }: PlugLoadContext<typeof TestCasePlugDef>): Promise<
    PlugLoaded<typeof TestCasePlugDef> | undefined
  > {
    const { caseId, who, since, gone, refused } = given.refs;
    if (refused !== undefined) {
      throw ServiceSilent.faultOf(
        refused === 'silent'
          ? CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })
          : CoreErrors.SERVER_INTERNAL.make(),
        'testCase: отказ чтения',
      );
    }
    if (gone !== undefined || caseId === undefined) return undefined;
    return {
      data: { caseId, url: `https://example.org/case/${caseId}` },
      take: {
        ...(who === undefined ? {} : { who }),
        ...(since === undefined ? {} : { since: Number(since) }),
      },
    };
  }
}

/** Условный модуль-потребитель места «вид задачи». */
const TestUiModuleDef = UiModuleDef.define({
  name: 'test',
  label: 'Условный модуль',
  description: 'Потребитель места «вид задачи» для тестов кода «Моих задач».',
  screens: [],
  stories: [],
  plugs: [TestCasePlugDef],
});

/**
 * Набор `tasks` под именем и приложением полного набора: тесты кода экрана не
 * зависят от прочих модулей (UI-06). «Профиль» ведёт в чужой модуль — он в
 * наборе с пустым реестром: код чужого экрана в тесте не открывается, адрес
 * перехода — открывается. Карточку задачи приносит условный вклад.
 */
export class TasksTestSet {
  private static readonly SET = UiSetDef.define({
    name: OpenSchoolUiSetDef.name,
    label: 'UI платформы',
    description:
      'Набор «Моих задач», профиля и условного вклада для тестов кода задач.',
    app: OpenSchoolUiSetDef.app,
    modules: [TasksUiModuleDef, ProfileUiModuleDef, TestUiModuleDef],
  });

  private constructor() {}

  /** Реестр кода набора на часах `now`: настоящий для задач, пустой для профиля, условный вклад. */
  static codes(now: () => number): AppCodeLoaders {
    return AppCodeLoaders.ofSet(TasksTestSet.SET, [
      tasksCodes({ now }),
      ForeignCodes.of(ProfileUiModuleDef),
      CodeLoaders.of(TestUiModuleDef, [
        CodeLoader.plug(TestCasePlugDef, async () => new TestCasePlugCode()),
      ]),
    ]);
  }
}
