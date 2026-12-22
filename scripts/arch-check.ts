/**
 * Контрактные проверки архитектуры (TST-06): граф Def, слои, единицы выноса,
 * долг, код UI, чтение роли MENTOR, тесты `*.ui-app.test.ts` и копии текстов
 * между фронт-модулями (D-OS-20).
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
} from 'dmg-core/arch';
import { DEBT_MD, DomainArch } from './domain-arch';
import { MentorRoleScanner } from './mentor-role-scanner';
import { TextCopyScanner } from './text-copy-scanner';
import { UiAppTestScanner } from './ui-app-test-scanner';
import { UiCodeScanner } from './ui-code-scanner';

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

/**
 * Проверки проекта сверх `ArchChecker`: поля записей долга, код UI (D-OS-7),
 * чтение роли MENTOR записи (D-OS-12), тесты приложения UI, кода экрана и
 * уведомления (TST-09), копии текстов (D-OS-20). Читают исходники раскладки
 * долга. Возвращает строки нарушений.
 */
export async function runProjectChecks(root = '.'): Promise<string[]> {
  const input = await DebtChecker.read(root, DEBT_LAYOUT);
  const packages = await runnerPackages(root);
  return [
    ...DEBT_CHECKER.report(input),
    ...new UiCodeScanner(packages).check(input.code),
    ...new MentorRoleScanner().check(input.code),
    ...new UiAppTestScanner().check(input.code),
    ...new TextCopyScanner().check(input.code),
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
