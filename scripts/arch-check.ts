/**
 * Контрактные проверки архитектуры (TST-06): граф Def, слои, единицы выноса,
 * долг, код UI, чтение роли MENTOR, тесты `*.ui-app.test.ts`, снятые пути
 * старого UI (D-OS-14), копии текстов между фронт-модулями (D-OS-20),
 * закрытые работы вне архива (D-OS-21) и литералы снимка в тестах (D-OS-22).
 * Запуск — `bun run arch:check`, код выхода 1 при нарушениях.
 * @see docs/guides/architecture/naming.md
 */
import { Glob } from 'bun';
import {
  type ArchApp,
  DebtChecker,
  type DebtLayout,
  RULES_DOC,
  reportArchCheck,
  type SourceFile,
} from 'dmg-core/arch';
import { DEBT_MD, DomainArch } from './domain-arch';
import { LegacyUiImportScanner } from './legacy-ui-import-scanner';
import { MentorRoleScanner } from './mentor-role-scanner';
import { SnapshotLiteralScanner } from './snapshot-literal-scanner';
import { TextCopyScanner } from './text-copy-scanner';
import { UiAppTestScanner } from './ui-app-test-scanner';
import { UiCodeScanner } from './ui-code-scanner';
import { WorkIndexCheck } from './work-index-check';

/** Приложения под проверкой (D-97): состав — из входа графа. */
export const ARCH_APPS: readonly ArchApp[] = [DomainArch];

/**
 * Раскладка долга для `DebtChecker` (ARC-12): исходники пакетов (с тестами в
 * `src`) и скрипты без их тестов — в них маркеры долга встречаются как данные.
 */
const DEBT_LAYOUT: DebtLayout = {
  code: [
    '{platform,backend,authoring,runners}/*/src/**/*.ts',
    'frontend/*/*/src/**/*.ts',
    'frontend/app/src/**/*.ts',
    'scripts/**/*.ts',
  ],
  exclude: ['scripts/**/*.test.ts'],
  registries: {
    code: DEBT_MD,
    tests: 'docs/roadmap/debt/tests.md',
    product: 'docs/roadmap/debt/product.md',
  },
};

/** Проверка долга пакета: префикс `C-DEBT`, маркеры временности в `scripts/` не ищутся. */
const DEBT_CHECKER = new DebtChecker({
  idPrefix: 'C-DEBT',
  tempMarkers: { skip: ['scripts/**'] },
  registryPaths: DEBT_LAYOUT.registries,
});

/** Сборка: её вход `@o-scl/assembly` каналу UI открыт (D-OS-7). */
const ASSEMBLY_DIR = 'runners/assembly/';

/** Имя пакета раннера по каталогу `runners/<r>/`, без сборки — каналу UI закрыты по имени (D-OS-7). */
async function runnerPackages(root: string): Promise<Record<string, string>> {
  const byDir: Record<string, string> = {};
  for await (const path of new Glob('runners/*/package.json').scan(root)) {
    const dir = path.slice(0, -'package.json'.length);
    if (dir === ASSEMBLY_DIR) continue;
    byDir[dir] = (await Bun.file(`${root}/${path}`).json()).name;
  }
  return byDir;
}

/** Код раннеров вне раскладки долга (тесты и скрипты): снятые пути ищутся и в нём (D-OS-14). */
async function runnerExtraCode(root: string): Promise<SourceFile[]> {
  const files: SourceFile[] = [];
  for await (const path of new Glob('runners/*/{tests,scripts}/**/*.ts').scan(
    root,
  )) {
    files.push({ path, text: await Bun.file(`${root}/${path}`).text() });
  }
  return files;
}

/** Снимки `.snap` пакетов: источник литералов снимка в тестах (D-OS-22). */
async function snapshotFiles(root: string): Promise<SourceFile[]> {
  const files: SourceFile[] = [];
  for await (const path of new Glob(
    '{platform,backend,frontend,runners}/**/__snapshots__/*.snap',
  ).scan(root)) {
    files.push({ path, text: await Bun.file(`${root}/${path}`).text() });
  }
  return files;
}

/**
 * Проверки проекта сверх `ArchChecker`: поля записей долга, код UI (D-OS-7),
 * чтение роли MENTOR записи (D-OS-12), тесты приложения UI, кода экрана и
 * уведомления (TST-09), снятые пути старого UI (D-OS-14), литералы снимка в
 * тестах (D-OS-22), работы `work/` вне живых разделов `work/index.md`
 * (D-OS-21). Читают исходники раскладки долга; D-OS-14 и D-OS-22 — ещё тесты
 * и скрипты раннеров, D-OS-22 — и снимки `.snap`. Возвращает строки нарушений.
 */
export async function runProjectChecks(root = '.'): Promise<string[]> {
  const input = await DebtChecker.read(root, DEBT_LAYOUT);
  const packages = await runnerPackages(root);
  const runnerExtra = await runnerExtraCode(root);
  return [
    ...DEBT_CHECKER.report(input),
    ...new UiCodeScanner(packages).check(input.code),
    ...new MentorRoleScanner().check(input.code),
    ...new UiAppTestScanner().check(input.code),
    ...new TextCopyScanner().check(input.code),
    ...new LegacyUiImportScanner(packages).check([
      ...input.code,
      ...runnerExtra,
    ]),
    ...new SnapshotLiteralScanner().check(
      [...input.code, ...runnerExtra],
      await snapshotFiles(root),
    ),
    ...new WorkIndexCheck().check(await WorkIndexCheck.read(root)),
  ];
}

if (import.meta.main) {
  const code = reportArchCheck(ARCH_APPS, console.log, {
    strict: process.argv.includes('--strict'),
  });
  const project = await runProjectChecks();
  console.log(`arch:check project: нарушений — ${project.length}`);
  for (const line of project) console.log(line);
  // reportArchCheck уже напечатал ссылку, если нарушения были у приложений.
  if (project.length > 0 && code === 0)
    console.log(`Правила по ID: ${RULES_DOC}`);
  process.exit(code === 0 && project.length === 0 ? 0 : 1);
}
