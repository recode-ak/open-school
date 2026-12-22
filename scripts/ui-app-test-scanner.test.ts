import { describe, expect, it } from 'bun:test';
import { UiAppTestScanner } from './ui-app-test-scanner';

// TST-09: тесты приложения UI, кода экрана и кода уведомления
// (`*.ui-app.test.ts`, `*.scode.test.ts`, `*.ncode.test.ts`) не читают Def
// как данные (состав и схема).
// Файлы в памяти; тест фиксирует `path:line` и ID, формулировку — нет.

const file = (path: string, text: string) => ({ path, text });

const TEST = 'runners/bot/src/ui/open-school-bot.ui-app.test.ts';

const scan = (...files: { path: string; text: string }[]) =>
  new UiAppTestScanner().check(files);

const at = (lines: readonly string[], path: string, line: number) =>
  lines.filter((entry) => entry.includes(`${path}:${line}: `));

describe('UiAppTestScanner: нарушения', () => {
  it('каждая форма признака — нарушение TST-09 на своей строке', () => {
    const forms = [
      'expect(OpenSchoolBotUiAppDef.entries.study).toBeDefined();',
      'expect(Object.keys(ExploreSchoolStoryDef.outcomes)).toEqual([]);',
      'const a = SchoolHubScreenDef.actions;',
      'const s = OpenSchoolUiSetDef.screens.map((x) => x);',
      'const s = OpenSchoolUiSetDef.stories;',
      'const n = OpenSchoolUiSetDef.notifications;',
      'const m = OpenSchoolUiSetDef.modules;',
      'const p = SchoolHubScreenDef.params;',
      'const l = SchoolHubScreenDef.leads;',
      'const h = ExploreSchoolStoryDef.normalize().hint;',
      'const v = Object.values(SchoolHubScreenDef.actions);',
      'const e = Object.entries(OpenSchoolUiSetDef.screens);',
      'const k = Object.keys(OpenSchoolBotUiAppDef);',
      'const id = ids.screen(SchoolHubScreenDef);',
      'const id = ids.story(ExploreSchoolStoryDef);',
      'const id = ids.notification(SomeNotificationDef);',
    ];
    const lines = scan(file(TEST, forms.join('\n')));

    forms.forEach((_, i) => {
      const found = at(lines, TEST, i + 1);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain('TST-09');
    });
    expect(lines).toHaveLength(forms.length);
  });
});

describe('UiAppTestScanner: тесты кода экрана и уведомления', () => {
  it.each([
    'frontend/school/logic/src/explore-school/school-hub.scode.test.ts',
    'frontend/streams/logic/src/manage-stream/candidate-notice.ncode.test.ts',
  ])('%s — нарушение TST-09', (path) => {
    const text = [
      'const ok = SchoolHubScreenDef.at({});',
      'const a = Object.keys(SchoolHubScreenDef.actions);',
    ].join('\n');

    const lines = scan(file(path, text));

    expect(lines).toHaveLength(1);
    expect(at(lines, path, 2)[0]).toContain('TST-09');
  });
});

describe('UiAppTestScanner: без нарушений', () => {
  it('Def.at(…) — адрес для сценария', () => {
    const text = [
      'expect(entry.address).toEqual(StudyHubScreenDef.at({}));',
      'const a = SchoolHubScreenDef.at({ id: 1 });',
    ].join('\n');

    expect(scan(file(TEST, text))).toEqual([]);
  });

  it('строки-комментарии (//, *, /*) пропускаются', () => {
    const text = [
      '// не Object.keys(SchoolHubScreenDef.actions)',
      ' * не SchoolHubScreenDef.actions',
      '/* не ids.screen(SchoolHubScreenDef) */',
    ].join('\n');

    expect(scan(file(TEST, text))).toEqual([]);
  });

  it('файл не *.ui-app.test.ts — не проверяется', () => {
    const text = 'const a = Object.keys(ExploreSchoolStoryDef.outcomes);';

    expect(
      scan(
        file('runners/bot/src/infra/ui-app.test.ts', text),
        file('runners/bot/src/infra/create-ui-app.test.ts', text),
        file('runners/bot/src/ui/open-school-bot.ui-app.ts', text),
        file('runners/bot/src/ui/ui-app.test.ts', text),
        file('runners/bot/src/infra/infra.const.test.ts', text),
        file('runners/bot/src/ui/school-hub.scode.ts', text),
        file('runners/bot/src/ui/school-hub.ncode.ts', text),
      ),
    ).toEqual([]);
  });
});
