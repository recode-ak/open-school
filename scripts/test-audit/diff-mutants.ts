// Дифференциальные мутации прод-кода модулей фазы: мутант, которого тесты HEAD не роняют, прогоняется на тестах базы фазы.
// Убит на базе — потерянная защита (удалённый или ослабленный в фазе тест её давал). Жив и там — дыра, которая была и до фазы.
// Убитый на базе мутант зовёт имя, которого нет во всём дереве базы (сосед — метод, новый в фазе), — «нет имени»: база упала на самом имени, не на защите.
// Выживший на тестах head сперва сверяется со снимком (`docs:gen --check`): расхождение — его держит снимок (Б-7), базу не гоняет.
// Снятая проверка результата (`if (!x.ok) return x;`) — ещё `tsc` пакета файла: ошибка типов — его держит тип.
//
// bun scripts/test-audit/diff-mutants.ts --base <sha начала фазы> \
//   --modules stream,course,user,peer-review,questionnaire,wish,dossier [--layers backend/{m}/src,platform/domain/src/{m}] \
//   [--head <sha, по умолчанию HEAD>] [--tests <каталог тестов для всех модулей>] [--ops <подстроки имён операторов через запятую>] \
//   [--work <каталог копий>] [--jobs 4] [--timeout <с, 60>] [--only <подстроки путей через запятую>] [--dry — только список в <work>/mutants.jsonl]
//
// Копии дерева head и базы — `git worktree` в --work (по паре на поток); рабочее дерево репозитория не меняется.
// Прогон мутанта — `bun test` по каталогам слоёв модуля и --tests; на базе — плюс тесты, удалённые в фазе вне этих каталогов.
// Фронт (Ф6): --layers frontend/{m}/logic/src,frontend/{m}/chat/src,platform/ui/src/{m} --tests runners/bot/src/ui
// Итог — <work>/diff-mutants.jsonl (каждый выживший на HEAD) и сводка в stdout.
import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { Glob } from 'bun';
import { Args, repoRoot, run, ScratchTree, TestRun, workDir } from './lib';

/** Оператор: строка файла (и её индекс) → её мутации (пусто — не применим). */
type Op = {
  name: string;
  apply: (line: string, file: FileFacts, index: number) => string[];
};
type Mutant = {
  module: string;
  rel: string;
  line: number;
  op: string;
  src: string;
  next: string;
};
type Verdict = Mutant & {
  base: 'убит' | 'жив' | 'нет строки' | 'нет имени' | 'снимок' | 'тип';
  fails: string[];
};

const args = new Args(Bun.argv.slice(2));
const repo = repoRoot();
const base = args.one('base');
const headSha = args.one('head', 'HEAD');
const modules = args.many('modules');
const layers = args.many('layers', [
  'backend/{m}/src',
  'platform/domain/src/{m}',
]);
const jobs = Number(args.one('jobs', '4'));
/** Потолок прогона тестов мутанта, с: e2e бота на базе — около минуты (Ф8). */
const timeoutSec = Number(args.one('timeout', '60'));
const only = args.many('only');
const opFilter = args.many('ops');
const extraTests = args.many('tests');
const work = workDir(args);
const out = join(work, 'diff-mutants.jsonl');
/** Дерево, с которого берутся мутанты: репозиторий или копия на --head (проверка операторов на прошлой фазе). */
const headRoot =
  headSha === 'HEAD'
    ? repo
    : ScratchTree.open(repo, join(work, 'head-0'), headSha).root;

const rep = (name: string, from: string | RegExp, to: string): Op => ({
  name,
  apply: (line) => {
    const next = line.replace(from, () => to);
    return next === line ? [] : [next];
  },
});

/** Простой оператор: одна мутация строки или ни одной. */
const one = (
  name: string,
  apply: (line: string) => string | undefined,
): Op => ({
  name,
  apply: (line) => {
    const next = apply(line);
    return next === undefined ? [] : [next];
  },
});

const PROD_ROOTS = ['platform', 'backend', 'frontend'];

/**
 * Факты репозитория для операторов подмены: правила каждой Policy (по обращениям `XPolicy.rules.Y`),
 * роли субъекта (`subject.isX()` в Policy), союзы строковых литералов (`'a' | 'b'`, `['a', 'b'] as const`, `v.picklist(['a', 'b'])`).
 */
class RepoFacts {
  readonly rules = new Map<string, Set<string>>();
  readonly roles = new Set<string>();
  private readonly unions: string[][] = [];

  constructor(root: string) {
    for (const top of PROD_ROOTS)
      for (const rel of new Glob(`${top}/**/*.ts`).scanSync(root)) {
        if (/node_modules|\.test\.ts$/.test(rel)) continue;
        const text = readFileSync(join(root, rel), 'utf8');
        for (const m of text.matchAll(
          /export const (\w+Policy) = PolicyDef\.define\(/g,
        ))
          this.rules.set(
            m[1] ?? '',
            new Set(RepoFacts.ruleKeys(text, m.index ?? 0)),
          );
        if (rel.endsWith('.policy.ts'))
          for (const m of text.matchAll(/\bsubject\??\.(is\w+)\(\)/g))
            this.roles.add(m[1] ?? '');
        for (const m of text.matchAll(
          /'[\w-]+'(?:\s*\|\s*'[\w-]+')+|\[\s*'[\w-]+'(?:\s*,\s*'[\w-]+')+\s*,?\s*\]\s*as const|picklist\(\s*\[\s*'[\w-]+'(?:\s*,\s*'[\w-]+')+\s*,?\s*\]/g,
        ))
          this.unions.push(
            [...m[0].matchAll(/'([\w-]+)'/g)].map((x) => x[1] ?? ''),
          );
      }
  }

  /** Ключи верхнего уровня объекта `rules: {…}` после позиции `from`. */
  private static ruleKeys(text: string, from: number): string[] {
    const open = text.indexOf('rules: {', from);
    if (open < 0) return [];
    const keys: string[] = [];
    let depth = 0;
    let item = true;
    for (let i = open + 'rules: '.length; i < text.length; i++) {
      const c = text[i] ?? '';
      if ('{(['.includes(c)) {
        depth++;
        if (depth === 1) item = true;
        continue;
      }
      if ('})]'.includes(c)) {
        if (--depth === 0) break;
        continue;
      }
      if (depth !== 1) continue;
      if (c === ',') item = true;
      else if (item && /\w/.test(c)) {
        const key = /^\w+/.exec(text.slice(i))?.[0] ?? '';
        keys.push(key);
        i += key.length - 1;
        item = false;
      }
    }
    return keys;
  }

  /** Соседи литерала по союзам, где он есть. */
  siblings(literal: string): string[] {
    const out = new Set<string>();
    for (const u of this.unions)
      if (u.includes(literal)) for (const x of u) if (x !== literal) out.add(x);
    return [...out];
  }
}

/** Факты файла: правила `Rule.*` файла Policy, признаки объектов (`stream.isRunning()`), имя субъекта. */
class FileFacts {
  readonly ruleConsts: string[];
  readonly predicates = new Map<string, Set<string>>();
  /** Псевдонимы `const rules = XPolicy.rules` → имя Policy. */
  readonly aliases = new Map<string, string>();
  /** Выражение субъекта для добавленной роли: `subject` файла или `caller.subject()`. */
  readonly subject: string | undefined;
  readonly roles: string[];
  /** Ключи констант-раскладок файла (`DATA_FILES.user`, `DATA_FILES['group-setup']`). */
  readonly constKeys = new Map<string, Set<string>>();
  /** Индексы строк-имён многострочной деструктуризации с `...rest` (`const {`, имена, `...rest`, `} = …`). */
  readonly restNames = new Set<number>();

  constructor(
    text: string,
    readonly repo: RepoFacts,
  ) {
    this.ruleConsts = [
      ...text.matchAll(/^const (\w+) = Rule\.(?:of|anyOf|allOf)\(/gm),
    ].map((m) => m[1] ?? '');
    for (const m of text.matchAll(
      /\b([a-z]\w*)\??\.((?:is|can|has)[A-Z]\w*)\(\)/g,
    )) {
      const set = this.predicates.get(m[1] ?? '') ?? new Set<string>();
      set.add(m[2] ?? '');
      this.predicates.set(m[1] ?? '', set);
    }
    for (const m of text.matchAll(
      /\b([A-Z][A-Z0-9_]+)(?:\.(\w+)|\['([\w-]+)'\])/g,
    )) {
      const set = this.constKeys.get(m[1] ?? '') ?? new Set<string>();
      set.add(m[2] ?? m[3] ?? '');
      this.constKeys.set(m[1] ?? '', set);
    }
    for (const m of text.matchAll(/\bconst (\w+) = (\w+Policy)\.rules;/g))
      this.aliases.set(m[1] ?? '', m[2] ?? '');
    this.markRestNames(text.split('\n'));
    this.subject = /\bconst subject = /.test(text)
      ? 'subject'
      : /\bcaller\.subject\(\)/.test(text)
        ? 'caller.subject()'
        : undefined;
    // в Policy — роли из её типа субъекта, иначе — все роли Policy проекта
    const own = [...repo.roles].filter((r) => text.includes(r));
    this.roles = own.length ? own : [...repo.roles];
  }

  private markRestNames(lines: string[]): void {
    lines.forEach((line, open) => {
      if (!/^\s*(?:const|let) \{$/.test(line)) return;
      const names: number[] = [];
      for (let k = open + 1; k < lines.length; k++) {
        const item = lines[k] ?? '';
        if (/^\s*[\w$]+(?:: [\w$]+)?,$/.test(item)) names.push(k);
        else if (
          /^\s*\.\.\.[\w$]+,?$/.test(item) &&
          /^\s*\} = /.test(lines[k + 1] ?? '')
        ) {
          for (const n of names) this.restNames.add(n);
          return;
        } else return;
      }
    });
  }
}

/** Все замены одного совпадения `re` в строке на варианты `alts(match)`. */
const swaps = (
  line: string,
  re: RegExp,
  alts: (m: RegExpExecArray) => string[],
): string[] =>
  [...line.matchAll(new RegExp(re.source, 'g'))].flatMap((m) =>
    alts(m).map(
      (to) =>
        line.slice(0, m.index) + to + line.slice((m.index ?? 0) + m[0].length),
    ),
  );

/** Операнд сравнения с литералом: цепочка имён, `()` без аргументов, `[…]`; префикс вызова (`Visible.when(`) не захватывается — иначе мутант битый. */
const UNION_OPERAND =
  /(?<![\w$.])([A-Za-z_$][\w$]*(?:\??\.[\w$]+|\(\)|\[[^\]]*\])*) (===|!==) '([\w-]+)'/;

/** Операторы: снятие записи и стража, смена сравнения, логики, границы, значения по умолчанию. */
const ALL_OPS: Op[] = [
  one('без delete', (l) =>
    /^\s*delete [\w.?[\]]+;$/.test(l) ? '' : undefined,
  ),
  one('без присваивания поля', (l) =>
    /^\s*(draft|this)\.[\w.]+ = [^;]*;$/.test(l) ? '' : undefined,
  ),
  one('без push', (l) =>
    /^\s*[\w.]+\.push\([^;]*\);$/.test(l) ? '' : undefined,
  ),
  one('без стража', (l) =>
    /^\s*if \(.*\) (return\b.*|continue|break);$/.test(l) ? '' : undefined,
  ),
  one('?? → правый', (l) => {
    const m = /^(.*?)([\w.?]+(?:\(\))?) \?\? ([^;,)]+)(.*)$/.exec(l);
    return m ? `${m[1]}${m[3]}${m[4]}` : undefined;
  }),
  one('тернар наоборот', (l) => {
    const m = /^(.*) \? ([^:?]+) : ([^;,]+)([;,]?)$/.exec(l);
    return m ? `${m[1]} ? ${m[3]} : ${m[2]}${m[4]}` : undefined;
  }),
  rep('=== → !==', '===', '!=='),
  rep('!== → ===', '!==', '==='),
  rep('&& → ||', ' && ', ' || '),
  rep('|| → &&', ' || ', ' && '),
  rep('< → <=', ' < ', ' <= '),
  rep('<= → <', ' <= ', ' < '),
  rep('> → >=', ' > ', ' >= '),
  rep('>= → >', ' >= ', ' > '),
  rep('!x → x', /!(?=[a-zA-Z_(])/, ''),
  rep('+ → -', ' + ', ' - '),
  rep('- → +', ' - ', ' + '),
  rep('some → every', '.some(', '.every('),
  rep('every → some', '.every(', '.some('),
  rep('max → min', 'Math.max', 'Math.min'),
  rep('min → max', 'Math.min', 'Math.max'),
  // ревью Ф7: проводка сборки — пустой аргумент, соседний ключ раскладки, первый токен вместо любого
  one('аргумент → []', (l) => {
    const m = /^(\s*)[a-z]\w*(?:\.\w+)+,$/.exec(l);
    return m ? `${m[1]}[],` : undefined;
  }),
  {
    name: 'ключ константы → соседний',
    apply: (l, f) =>
      swaps(l, /\b([A-Z][A-Z0-9_]+)(?:\.(\w+)|\['([\w-]+)'\])/, (m) =>
        [...(f.constKeys.get(m[1] ?? '') ?? [])]
          .filter((k) => k !== (m[2] ?? m[3]))
          .map((k) => `${m[1]}['${k}']`),
      ),
  },
  // ревью Т3 Ф5: имя, снятое из списка перед `...rest`, утекает в остаток — вид отдаёт закрытое поле
  {
    name: 'убрать имя из деструктуризации',
    apply: (l, f, index) => {
      // многострочная форма: строка-имя между `const {` и `...rest`
      if (f.restNames.has(index)) return [''];
      const m = /^(\s*(?:const|let) \{ )(.+?), (\.\.\.[\w$]+ \} = .+)$/.exec(l);
      const items = m?.[2]?.split(', ') ?? [];
      if (!m || !items.every((x) => /^[\w$]+(?:: [\w$]+)?$/.test(x))) return [];
      return items.map(
        (item) =>
          `${m[1]}${[...items.filter((x) => x !== item), m[3]].join(', ')}`,
      );
    },
  },
  rep('includes → первый', /\.includes\(/, '[0] === ('),
  rep('true → false', /\btrue\b/, 'false'),
  rep('false → true', /\bfalse\b/, 'true'),
  // ревью Ф5: подмена правила или признака соседним — тест на одном субъекте её не видит
  {
    name: 'правило → соседнее',
    apply: (l, f) => [
      ...swaps(l, /\b(\w+)\.rules\.(\w+)\b|\b(\w+)\.(\w+)\b/, (m) => {
        const policy = m[1] ?? f.aliases.get(m[3] ?? '');
        const prefix = m[1] ? `${m[1]}.rules` : m[3];
        const rule = m[2] ?? m[4];
        if (!policy || (!m[1] && !f.aliases.has(m[3] ?? ''))) return [];
        return [...(f.repo.rules.get(policy) ?? [])]
          .filter((r) => r !== rule)
          .map((r) => `${prefix}.${r}`);
      }),
      // в файле Policy: аргумент `Rule.anyOf` и вызов `rule.check(` — другое правило файла
      ...swaps(l, /^(\s*)(\w+)(,?)$|\b(\w+)\.check\(/, (m) => {
        const name = m[2] ?? m[4] ?? '';
        if (!f.ruleConsts.includes(name)) return [];
        return f.ruleConsts
          .filter((r) => r !== name)
          .map((r) => (m[2] ? `${m[1]}${r}${m[3]}` : `${r}.check(`));
      }),
    ],
  },
  {
    name: 'признак → соседний',
    apply: (l, f) =>
      swaps(l, /\b([a-z]\w*)(\??)\.((?:is|can|has)[A-Z]\w*)\(\)/, (m) =>
        [...(f.predicates.get(m[1] ?? '') ?? [])]
          .filter((p) => p !== m[3])
          .flatMap((p) => [`${m[1]}${m[2]}.${p}()`, `!${m[1]}${m[2]}.${p}()`]),
      ),
  },
  {
    name: '|| соседняя роль',
    apply: (l, f) => {
      // в файле Policy: `Rule.anyOf` получает ещё одно правило файла
      const arg = /^(\s*)(\w+),$/.exec(l);
      if (arg && f.ruleConsts.includes(arg[2] ?? ''))
        return f.ruleConsts
          .filter((r) => r !== arg[2])
          .map((r) => `${arg[1]}${arg[2]}, ${r},`);
      // признак права в UC и коде экрана: `canX: выражение,` / `const isX = выражение;`
      const flag =
        /^(\s*(?:(?:can|is|has)\w*: |const (?:can|is|has)\w* = ))(.+?)([,;])$/.exec(
          l,
        );
      if (!flag || !f.subject || /^(true|false)$/.test(flag[2] ?? ''))
        return [];
      const expr = flag[2] ?? '';
      const head = /^(.+?) && (.+)$/.exec(expr);
      return f.roles.flatMap((role) => {
        const or = `${f.subject}?.${role}?.() === true`;
        return [
          `${flag[1]}(${expr}) || ${or}${flag[3]}`,
          ...(head
            ? [`${flag[1]}(${head[1]} || ${or}) && ${head[2]}${flag[3]}`]
            : []),
        ];
      });
    },
  },
  {
    name: 'литерал союза',
    apply: (l, f) =>
      swaps(l, UNION_OPERAND, (m) =>
        f.repo
          .siblings(m[3] ?? '')
          .map((x) =>
            m[2] === '==='
              ? `(${m[1]} === '${m[3]}' || ${m[1]} === '${x}')`
              : `(${m[1]} !== '${m[3]}' && ${m[1]} !== '${x}')`,
          ),
      ),
  },
];
const OPS = ALL_OPS.filter(
  (op) => !opFilter.length || opFilter.some((o) => op.name.includes(o)),
);

/** Проверка результата чтения или вызова: её снятие держит сужение типа `Result`. */
const RESULT_GUARD = /^\s*if \(!(\w+)\.ok\) return \1;$/;

/** Строки без поведения: комментарии, импорты, типы, тексты Def. */
const inert = (line: string) => {
  const t = line.trim();
  return (
    t === '' ||
    /^(\*|\/\/|\/\*|import |export type |type |} from |interface )/.test(t) ||
    /^(label|description|denyMessage|name|title|summary|text):/.test(t)
  );
};

const prodFiles = (m: string) =>
  layers
    .map((l) => l.replace('{m}', m))
    .filter((dir) => existsSync(join(headRoot, dir)))
    .flatMap((dir) => [...new Glob(`${dir}/**/*.ts`).scanSync(headRoot)])
    .filter(
      (f) =>
        !/\.test\.ts$|\.test-kit\.ts$|fixture|\/testing\//.test(f) &&
        (!only.length || only.some((o) => f.includes(o))),
    );

const testDirs = (m: string) =>
  layers
    .map((l) => l.replace('{m}', m).replace(/\/src$/, ''))
    .filter((d) => existsSync(join(headRoot, d)));

/** Тесты, удалённые в фазе вне каталогов модулей (перенос, слияние): база гоняет и их. */
const movedAway = run(
  ['git', 'diff', '--name-only', '--diff-filter=D', `${base}..${headSha}`],
  repo,
)
  .out.split('\n')
  .filter((f) => f.endsWith('.test.ts'));

const facts = new RepoFacts(headRoot);

const mutants = (m: string): Mutant[] =>
  prodFiles(m).flatMap((rel) => {
    const text = readFileSync(join(headRoot, rel), 'utf8');
    const file = new FileFacts(text, facts);
    return text.split('\n').flatMap((src, i) =>
      inert(src)
        ? []
        : OPS.flatMap((op) =>
            [...new Set(op.apply(src, file, i))]
              .filter((next) => next !== src)
              .map((next) => ({
                module: m,
                rel,
                line: i + 1,
                op: op.name,
                src,
                next,
              })),
          ),
    );
  });

/** Мутант на копии: подменить строку, прогнать, вернуть файл. */
class Bench {
  /** Модули, чьи тесты на копии без мутаций уже прошли. */
  private readonly clean = new Set<string>();

  constructor(
    private readonly tree: ScratchTree,
    private readonly extra: (m: string) => string[],
    private readonly snapshot = false,
  ) {}

  private dirs(module: string): string[] {
    return [...testDirs(module), ...extraTests, ...this.extra(module)].filter(
      (d) => existsSync(this.tree.file(d)),
    );
  }

  /** Прогон без мутаций зелёный: иначе каждый мутант «убит» ложно (Ф7 — копия без `data/fixtures`). */
  private async ensureClean(module: string): Promise<void> {
    if (this.clean.has(module)) return;
    const paths = this.dirs(module).map((d) => `./${d}`);
    // один повтор: под нагрузкой потоков тест с таймером бывает красным (планировщик сборки, Ф8)
    let run = await TestRun.exec(this.tree.root, paths, timeoutSec);
    if (run.killed) run = await TestRun.exec(this.tree.root, paths, timeoutSec);
    if (run.killed)
      throw new Error(
        `${this.tree.root}: тесты ${module} без мутаций красные — счёт мутантов неверен: ${run.fails.slice(0, 5).join(' | ')}`,
      );
    this.clean.add(module);
  }

  async try(
    mut: Mutant,
    lineIndex: number,
  ): Promise<TestRun | 'нет строки' | 'снимок' | 'тип'> {
    const file = this.tree.file(mut.rel);
    if (!existsSync(file)) return 'нет строки';
    const original = readFileSync(file, 'utf8');
    const lines = original.split('\n');
    const k = lineIndex >= 0 ? lineIndex : this.locate(lines, mut);
    if (k < 0) return 'нет строки';
    await this.ensureClean(mut.module);
    lines[k] = mut.next;
    try {
      writeFileSync(file, lines.join('\n'));
      const dirs = this.dirs(mut.module);
      const tests = await TestRun.exec(
        this.tree.root,
        dirs.map((d) => `./${d}`),
        timeoutSec,
      );
      if (tests.killed || !this.snapshot) return tests;
      if (
        run(['bun', 'run', 'docs:gen', '--check'], this.tree.root, 60_000)
          .code !== 0
      )
        return 'снимок';
      return RESULT_GUARD.test(mut.src) && this.typeFails(mut.rel)
        ? 'тип'
        : tests;
    } finally {
      writeFileSync(file, original);
    }
  }

  /**
   * Имя, которое мутант зовёт впервые (в строке до мутации его нет) и которого нет во всём дереве копии:
   * соседа взяли из head (метод, новый в фазе), и на базе мутант падает на самом имени
   * (`TypeError: … is not a function`) — ложная потерянная защита (ревью Т3 Ф4, Ф5). Имя есть где-то
   * в дереве (ключевое слово, встроенное, метод другого файла) — мутант на базе исполнялся, вердикт прежний.
   * Имена — вне строковых литералов; `undefined` — такого имени нет.
   */
  absentName(mut: Mutant): string | undefined {
    const before = new Set(Bench.names(mut.src));
    return Bench.names(mut.next).find(
      (name) =>
        !before.has(name) &&
        run(
          ['git', 'grep', '-q', '-w', '-F', name, '--', '*.ts'],
          this.tree.root,
        ).code === 1,
    );
  }

  private static names(line: string): string[] {
    return (
      line
        .replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`/g, ' ')
        .match(/[A-Za-z_$][\w$]*/g) ?? []
    );
  }

  /** `tsc --noEmit` ближайшего пакета файла (каталог с `package.json`) не сходится. */
  private typeFails(rel: string): boolean {
    let dir = dirname(rel);
    while (
      dir !== '.' &&
      !existsSync(this.tree.file(join(dir, 'package.json')))
    )
      dir = dirname(dir);
    return (
      run(['bunx', 'tsc', '--noEmit'], this.tree.file(dir), 120_000).code !== 0
    );
  }

  /** Та же строка в файле базы: совпадение соседей решает между повторами, затем — ближайшая по номеру. */
  private locate(lines: string[], mut: Mutant): number {
    const head = readFileSync(join(headRoot, mut.rel), 'utf8').split('\n');
    const i = mut.line - 1;
    const cands = lines.flatMap((l, k) => (l === mut.src ? [k] : []));
    const ctx = cands.filter(
      (k) => lines[k - 1] === head[i - 1] && lines[k + 1] === head[i + 1],
    );
    return (
      (ctx.length ? ctx : cands).sort(
        (a, b) => Math.abs(a - i) - Math.abs(b - i),
      )[0] ?? -1
    );
  }
}

const all = modules.flatMap(mutants);
console.log(
  `мутантов: ${all.length} (${modules.map((m) => `${m} ${all.filter((x) => x.module === m).length}`).join(', ')})`,
);
if (args.has('dry')) {
  writeFileSync(
    join(work, 'mutants.jsonl'),
    all.map((x) => JSON.stringify(x)).join('\n'),
  );
  process.exit(0);
}

writeFileSync(out, '');
const queue = [...all];
let done = 0;
const verdicts: Verdict[] = [];
const worker = async (k: number) => {
  const head = new Bench(
    ScratchTree.open(repo, join(work, `head-${k}`), headSha),
    () => [],
    true,
  );
  const old = new Bench(
    ScratchTree.open(repo, join(work, `base-${k}`), base),
    () => movedAway,
  );
  for (let mut = queue.shift(); mut; mut = queue.shift()) {
    const now = await head.try(mut, mut.line - 1);
    if (++done % 100 === 0) console.log(`… ${done}/${all.length}`);
    if (now === 'нет строки' || (typeof now !== 'string' && now.killed))
      continue;
    const was = typeof now === 'string' ? now : await old.try(mut, -1);
    const v: Verdict =
      typeof was === 'string'
        ? { ...mut, base: was, fails: [] }
        : {
            ...mut,
            base: !was.killed
              ? 'жив'
              : old.absentName(mut) !== undefined
                ? 'нет имени'
                : 'убит',
            fails: was.fails.slice(0, 8),
          };
    verdicts.push(v);
    appendFileSync(out, `${JSON.stringify(v)}\n`);
  }
};
// потоки: у каждого своя пара копий — мутант одного не виден прогону другого
await Promise.all(Array.from({ length: jobs }, (_, k) => worker(k)));

const lost = verdicts.filter((v) => v.base === 'убит');
console.log(
  `\nвыжили на HEAD: ${verdicts.length}; из них убиты на базе (потерянная защита): ${lost.length}; живы и на базе: ${verdicts.filter((v) => v.base === 'жив').length}; строки нет на базе: ${verdicts.filter((v) => v.base === 'нет строки').length}; имени нет на базе: ${verdicts.filter((v) => v.base === 'нет имени').length}; держит снимок: ${verdicts.filter((v) => v.base === 'снимок').length}; держит тип: ${verdicts.filter((v) => v.base === 'тип').length}`,
);
for (const v of lost)
  console.log(
    `\n${v.rel}:${v.line} [${v.op}] ${v.src.trim()}\n  на базе падают: ${v.fails.join(' | ')}`,
  );
// «нет имени» — построчно: вердикт снимает «убит», читатель сверяет, что база упала на имени
for (const v of verdicts.filter((x) => x.base === 'нет имени'))
  console.log(
    `\nнет имени на базе: ${v.rel}:${v.line} [${v.op}] ${v.next.trim()}\n  на базе падают: ${v.fails.join(' | ')}`,
  );
console.log(`\nподробно: ${out}`);
