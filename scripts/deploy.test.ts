import {
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from 'bun:test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';
import { TempGitRepo } from './git-repo.test-kit';

const SCRIPT = join(import.meta.dir, 'deploy.sh');

// Тест — десятки процессов git: под нагрузкой полного гейта 5 с мало.
setDefaultTimeout(30_000);

/**
 * Рабочая копия «прода» с локальным `origin`: настоящий скрипт выкатки идёт
 * целиком, `pm2`, `bun`, `sleep` и бэкап — заглушки, которые пишут вызов и
 * развёрнутый в этот миг тег; `fail` роняет шаг. Выпущены `v0.1.0` и `v0.2.0`, стоит `v0.2.0`.
 */
class ProdRepo extends TempGitRepo {
  private readonly calls: string;
  private readonly failures: string;

  constructor(work: string, origin: string, bin: string) {
    super(work, origin);
    this.calls = join(bin, 'calls.log');
    this.failures = join(bin, 'failures');
    const log = (name: string) =>
      [
        '#!/bin/sh',
        `echo "${name} $* @$(git describe --tags)" >> "${this.calls}"`,
        `! grep -qxF "${name} $1" "${this.failures}"`,
        '',
      ].join('\n');
    mkdirSync(bin);
    this.fail();
    for (const name of ['pm2', 'bun', 'sleep']) {
      writeFileSync(join(bin, name), log(name), { mode: 0o755 });
    }
    this.env.PATH = `${bin}${delimiter}${process.env.PATH}`;
    this.env.HOME = bin;

    mkdirSync(join(work, 'scripts'));
    this.commit('scripts/backup.sh', log('backup'));
    this.release('v0.1.0');
    this.commit('feature.txt', 'фича');
    this.release('v0.2.0');
    this.git('checkout', '-q', 'v0.2.0');
  }

  /** Тег на `HEAD`, отправленный в origin */
  release(tag: string): void {
    this.git('tag', '-a', tag, '-m', tag);
    this.git('push', '-q', 'origin', `refs/tags/${tag}`);
  }

  /** Тег с новым коммитом выпущен с другой машины: здесь его ещё нет */
  releaseElsewhere(tag: string): void {
    this.git('checkout', '-q', 'main');
    this.commit(`${tag}.txt`, tag);
    this.release(tag);
    this.git('checkout', '-q', 'v0.2.0');
    this.git('branch', '-f', 'main', 'v0.2.0');
    this.git('tag', '-d', tag);
  }

  /** Шаги («команда аргумент»), которые дальше завершаются кодом 1 */
  fail(...steps: string[]): void {
    writeFileSync(this.failures, steps.map((step) => `${step}\n`).join(''));
  }

  /** Файлы потоков в `data`: git их не видит, как и на проде */
  layStreams(...names: string[]): void {
    for (const name of names) this.layStream(name, '[]');
  }

  layStream(name: string, text: string): void {
    this.lay(`streams/${name}`, text);
  }

  /** Отметка: задачи школы перенесены в polis */
  layMoved(): void {
    this.lay('task/moved-to-polis.json', '{}');
  }

  /** Живые данные: в git их нет */
  private lay(name: string, text: string): void {
    writeFileSync(join(this.work, '.git/info/exclude'), 'data/\n');
    const path = join(this.work, 'data', name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }

  /** Тег, чей код читает потоки из этих файлов */
  releaseReading(tag: string, files: string[]): void {
    const src = 'runners/assembly/src';
    mkdirSync(join(this.work, src), { recursive: true });
    this.commit(`${src}/data-layout.ts`, `${tag} ${files}`);
    this.release(tag);
  }

  /** Тег, чей код ведёт учёбу в polis */
  releaseStudying(tag: string): void {
    const src = 'platform/domain/src/stream';
    mkdirSync(join(this.work, src), { recursive: true });
    const text = `// ${tag}\nexport const STUDY_LESSON = 'study.lesson';\n`;
    this.commit(`${src}/study-tasks.const.ts`, text);
    this.release(tag);
  }

  /** Проверка соседей сервера (server-ops) отвечает этим кодом; без вызова её нет */
  neighbours(code: number): void {
    const file = join(
      this.env.HOME ?? '',
      'server-ops/services/health-check/neighbours.sh',
    );
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `echo "не работают: сосед"\nexit ${code}\n`);
  }

  /** Занятый индекс git: checkout сорвётся, чтение — нет */
  lockIndex(): void {
    writeFileSync(join(this.work, '.git', 'index.lock'), '');
  }

  /** Срочное исправление `v0.1.1` от `v0.1.0`, в `main` не перенесённое */
  hotfix(): void {
    this.git('checkout', '-q', '--detach', 'v0.1.0');
    this.commit('fix.txt', 'исправление');
    this.release('v0.1.1');
  }

  deploy(...args: string[]) {
    return this.bash(SCRIPT, ...args);
  }

  write(file: string): void {
    writeFileSync(join(this.work, file), 'черновик');
  }

  deployed(): string {
    return this.git('describe', '--tags');
  }

  /** Всё, что выкатка могла бы изменить; кроме тегов: их приносит `git fetch` ворот */
  state(): string {
    return [
      this.git('rev-parse', 'HEAD'),
      this.git('branch', '--show-current'),
      this.git('status', '--porcelain', '--ignored'),
      this.git('for-each-ref', 'refs/heads'),
      ...this.called(),
    ].join('\n');
  }

  called(): string[] {
    if (!existsSync(this.calls)) return [];
    return readFileSync(this.calls, 'utf8').trim().split('\n');
  }
}

describe('scripts/deploy.sh', () => {
  const dir = useTempDir('deploy-');
  let repo: ProdRepo;

  beforeEach(() => {
    const tmp = dir();
    repo = new ProdRepo(
      tmp.file('work'),
      tmp.file('origin.git'),
      tmp.file('bin'),
    );
  });

  /** Отказ: код 1, причина названа, бот не остановлен, код на месте */
  const expectRefusal = (args: string | string[], reason: string) => {
    const before = repo.git('rev-parse', 'HEAD');
    const { code, out } = repo.deploy(...[args].flat());
    expect(out).toContain(reason);
    expect(code).toBe(1);
    expect(repo.called()).toEqual([]);
    expect(repo.git('rev-parse', 'HEAD')).toBe(before);
  };

  const steps = (reason: string, from: string, to: string) => [
    `pm2 stop o-school-bot @${from}`,
    `backup ${reason} @${from}`,
    `pm2 delete pm2.config.cjs @${from}`,
    `bun install --frozen-lockfile @${to}`,
    `pm2 start pm2.config.cjs --env production @${to}`,
    `pm2 save @${to}`,
  ];

  describe('вперёд', () => {
    test('остановка и снимок — на прежнем теге, запуск — на новом', () => {
      repo.git('checkout', '-q', 'v0.1.0');
      repo.git('branch', '-f', 'main', 'v0.1.0');
      const { code, out } = repo.deploy('0.2.0');
      expect(out).not.toContain('Откат:');
      expect(code).toBe(0);
      expect(repo.called().slice(0, 6)).toEqual(
        steps('before-deploy', 'v0.1.0', 'v0.2.0'),
      );
    });

    test('тег, о котором копия ещё не знает', () => {
      repo.releaseElsewhere('v0.3.0');
      expect(repo.deploy('0.3.0').code).toBe(0);
      expect(repo.deployed()).toBe('v0.3.0');
    });

    test('та же версия ещё раз — выкатка, не откат', () => {
      const { code, out } = repo.deploy('0.2.0');
      expect(out).not.toContain('Откат:');
      expect(code).toBe(0);
    });

    test('развёрнутое срочное исправление не вошло в тег — отказ', () => {
      repo.hotfix();
      expectRefusal('0.2.0', 'v0.1.1');
    });

    test('неотправленный тег новее не выдаёт потерю за откат', () => {
      repo.hotfix();
      repo.git('tag', 'v9.0.0');
      expectRefusal(['0.2.0', '--rollback'], 'v0.1.1');
    });
  });

  describe('откат', () => {
    test('на выпущенный тег: снимок before-rollback, код прежний', () => {
      const { code, out } = repo.deploy('0.1.0', '--rollback');
      expect(out).toContain('Откат: v0.2.0 → v0.1.0');
      expect(code).toBe(0);
      expect(out).toContain('bash <(git show v0.2.0:scripts/deploy.sh)');
      expect(repo.deployed()).toBe('v0.1.0');
      expect(repo.called().slice(0, 6)).toEqual(
        steps('before-rollback', 'v0.2.0', 'v0.1.0'),
      );
    });

    test('после отката — снова вперёд', () => {
      expect(repo.deploy('0.1.0', '--rollback').code).toBe(0);
      expect(repo.deploy('0.2.0').code).toBe(0);
      expect(repo.deployed()).toBe('v0.2.0');
    });

    test('на срочный патч прежней версии, которого нет в развёрнутой', () => {
      repo.hotfix();
      repo.git('checkout', '-q', 'v0.2.0');
      expect(repo.deploy('0.1.1', '--rollback').code).toBe(0);
      expect(repo.deployed()).toBe('v0.1.1');
    });

    test('версии сравниваются числами: 0.10.0 новее 0.2.0', () => {
      repo.commit('ten.txt', 'десятая');
      repo.release('v0.10.0');
      const { code, out } = repo.deploy('0.2.0', '--rollback');
      expect(out).toContain('Откат: v0.10.0 → v0.2.0');
      expect(code).toBe(0);
    });

    test('без --rollback — отказ: опечатка в версии не откатит прод', () => {
      expectRefusal('0.1.0', '--rollback');
    });

    test('--rollback на версию новее развёрнутой — отказ', () => {
      repo.releaseElsewhere('v0.3.0');
      expectRefusal(['0.3.0', '--rollback'], 'не откат');
    });

    test('повтор после сбоя — всё ещё откат', () => {
      repo.fail('bun install');
      expect(repo.deploy('0.1.0', '--rollback').code).toBe(1);
      repo.fail();
      expect(repo.deploy('0.1.0', '--rollback').code).toBe(0);
      expect(repo.called().filter((call) => call.startsWith('backup'))).toEqual(
        ['backup before-rollback @v0.2.0', 'backup before-rollback @v0.1.0'],
      );
    });
  });

  describe('сбой шага', () => {
    const expectStopped = (out: string, code: number, tag: string) => {
      expect(out).toContain(`бот ОСТАНОВЛЕН, код — ${tag}`);
      expect(code).not.toBe(0);
      expect(repo.deployed()).toBe(tag);
      expect(repo.called().join('\n')).not.toContain('pm2 start');
    };

    test('снимок не создан — код не меняется', () => {
      repo.fail('backup before-rollback');
      const { code, out } = repo.deploy('0.1.0', '--rollback');
      expectStopped(out, code, 'v0.2.0');
    });

    test('checkout сорвался — прежний код не выдан за новый', () => {
      repo.lockIndex();
      const { code, out } = repo.deploy('0.1.0', '--rollback');
      expectStopped(out, code, 'v0.2.0');
    });

    test('откат: повтор — скриптом новой версии, в копии уже старый', () => {
      repo.fail('bun install');
      const { code, out } = repo.deploy('0.1.0', '--rollback');
      expectStopped(out, code, 'v0.1.0');
      expect(out).toContain(
        'bash <(git show v0.2.0:scripts/deploy.sh) 0.1.0 --rollback',
      );
    });

    test('откат: второй сбой подряд — снова скриптом новой версии', () => {
      repo.fail('bun install');
      repo.deploy('0.1.0', '--rollback');
      expect(repo.deploy('0.1.0', '--rollback').out).toContain(
        'bash <(git show v0.2.0:scripts/deploy.sh) 0.1.0 --rollback',
      );
    });

    test('второй откат: команды зовут старший выпуск, а не развёрнутый', () => {
      repo.git('checkout', '-q', 'main');
      repo.commit('three.txt', 'третья');
      repo.release('v0.3.0');
      const newest = 'bash <(git show v0.3.0:scripts/deploy.sh)';
      repo.git('checkout', '-q', 'v0.2.0');
      repo.fail('backup before-rollback');
      expect(repo.deploy('0.1.0', '--rollback').out).toContain(newest);
      repo.fail();
      expect(repo.deploy('0.1.0', '--rollback').out).toContain(newest);
    });

    test('вперёд: повтор — обычной командой', () => {
      repo.fail('bun install');
      const { code, out } = repo.deploy('0.2.0');
      expectStopped(out, code, 'v0.2.0');
      expect(out).toContain('повтори: bash scripts/deploy.sh 0.2.0');
    });

    test('список pm2 не сохранён — бот запущен, скрипт предупреждает', () => {
      repo.fail('pm2 save');
      const { code, out } = repo.deploy('0.2.0');
      expect(out).toContain('повтори pm2 save');
      expect(code).toBe(0);
    });

    test('соседи работают — список pm2 сохранён', () => {
      repo.neighbours(0);
      const { code } = repo.deploy('0.2.0');
      expect(repo.called().join('\n')).toContain('pm2 save');
      expect(code).toBe(0);
    });

    test('сосед не работает — бот запущен, список pm2 не сохранён', () => {
      repo.neighbours(1);
      const { code, out } = repo.deploy('0.2.0');
      expect(out).toContain('не работают: сосед');
      expect(out).toContain('повтори pm2 save');
      expect(repo.called().join('\n')).not.toContain('pm2 save');
      expect(code).toBe(0);
    });

    test('запуск не прошёл — код 1, а не «завершён»', () => {
      repo.fail('pm2 start');
      const { code, out } = repo.deploy('0.2.0');
      expect(out).toContain('бот ОСТАНОВЛЕН');
      expect(out).not.toContain('завершён');
      expect(code).toBe(1);
    });

    test('бот и так не запущен — выкатка идёт', () => {
      repo.fail('pm2 stop', 'pm2 delete');
      const { code, out } = repo.deploy('0.2.0');
      expect(out).not.toContain('ОСТАНОВЛЕН');
      expect(code).toBe(0);
    });
  });

  describe('невыпущенное — отказ в обе стороны', () => {
    test('коммит на сервере поверх тега', () => {
      repo.commit('content.txt', 'урок с сервера');
      expectRefusal('0.1.0', 'content.txt');
      expectRefusal('0.2.0', 'content.txt');
    });

    test('коммит в локальном main', () => {
      repo.git('checkout', '-q', 'main');
      repo.commit('content.txt', 'урок с сервера');
      repo.git('checkout', '-q', 'v0.2.0');
      expectRefusal('0.1.0', "'main'");
    });

    test('тег поставлен на сервере и не отправлен — коммит не выпущен', () => {
      repo.commit('content.txt', 'урок с сервера');
      repo.git('tag', '-a', 'v0.3.0', '-m', 'v0.3.0');
      expectRefusal('0.1.0', 'content.txt');
      expectRefusal('0.3.0', 'v0.3.0 не найден');
    });

    test('тег в origin — не версия: коммит не выпущен', () => {
      repo.commit('content.txt', 'урок с сервера');
      repo.release('vera');
      expectRefusal('0.1.0', 'content.txt');
    });
  });

  describe('--dry-run', () => {
    /** Ворота пройдены: код 0, сказано, что сделал бы, — и ничего не тронуто */
    const expectDry = (args: string[], plan: string) => {
      const before = repo.state();
      const { code, out } = repo.deploy(...args, '--dry-run');
      expect(out).toContain('Сухой прогон');
      expect(out).toContain(plan);
      expect(code).toBe(0);
      expect(repo.called()).toEqual([]);
      expect(repo.state()).toBe(before);
    };

    test('вперёд: тег остаётся прежним, бот не остановлен', () => {
      repo.releaseElsewhere('v0.3.0');
      expectDry(['0.3.0'], 'v0.2.0 → v0.3.0');
      expect(repo.deployed()).toBe('v0.2.0');
    });

    test('откат: флаги в любом порядке', () => {
      expectDry(['0.1.0', '--rollback'], 'Откат: v0.2.0 → v0.1.0');
      const { code, out } = repo.deploy('0.1.0', '--dry-run', '--rollback');
      expect(out).toContain('Сухой прогон');
      expect(code).toBe(0);
      expect(repo.called()).toEqual([]);
    });

    test('ворота те же: каждые красные — отказ, а не «пройдены»', () => {
      const dry = (version: string, ...flags: string[]) => [
        version,
        ...flags,
        '--dry-run',
      ];
      expectRefusal(dry('0.9.0'), 'v0.9.0 не найден');
      expectRefusal(dry('0.1.0'), 'это откат');
      repo.releaseElsewhere('v0.3.0');
      expectRefusal(dry('0.3.0', '--rollback'), 'не откат');
      repo.write('draft.txt');
      expectRefusal(dry('0.2.0'), 'не чистая');
    });

    test('невыпущенный коммит и потерянное исправление — отказ', () => {
      repo.hotfix();
      expectRefusal(['0.2.0', '--dry-run'], 'не вошло в v0.2.0');
      repo.commit('content.txt', 'урок с сервера');
      expectRefusal(['0.1.0', '--rollback', '--dry-run'], 'content.txt');
    });

    test('опечатка во флаге — отказ, а не выкатка', () => {
      expectRefusal(['0.2.0', '--dryrun'], '--dryrun');
      expectRefusal(['0.1.0', '--rollback', '--dryrun'], '--dryrun');
    });
  });

  describe('половины потоков лежат в data', () => {
    const HALVES = ['stream-records.json', 'student-records.json'];

    // v0.3.0 и v0.4.0 половины знают, v0.2.0 и старше — нет; стоит v0.4.0.
    beforeEach(() => {
      repo.git('checkout', '-q', 'main');
      repo.releaseReading('v0.3.0', HALVES);
      repo.releaseReading('v0.4.0', HALVES);
      repo.git('checkout', '-q', 'v0.4.0');
    });

    test.each([[HALVES], [[HALVES[0]]], [[HALVES[1]]]])(
      'откат на версию без половин, лежат %p — отказ и путь, бот не тронут',
      (names) => {
        repo.layStreams(...names.flatMap((it) => it ?? []));
        for (const args of [[], ['--dry-run']]) {
          const call = ['0.2.0', '--rollback', ...args];
          expectRefusal(call, 'половины потоков');
          expectRefusal(call, 'streams-switch.ts back');
          expectRefusal(call, 'До шага 7');
        }
      },
    );

    test('та же версия без половин ещё раз — отказ: встала бы на прежние файлы', () => {
      repo.git('checkout', '-q', 'v0.2.0');
      repo.git('branch', '-f', 'main', 'v0.2.0');
      repo.layStreams(...HALVES);
      expectRefusal('0.2.0', 'половины потоков');
    });

    test('половины отложены откатом — на прежнюю версию пускает', () => {
      repo.layStreams(
        'stream-records.2026-12-28T10-00-00-000Z.json',
        'student-records.json.aside-20261228T100000Z',
      );
      expect(repo.deploy('0.2.0', '--rollback').code).toBe(0);
      expect(repo.deployed()).toBe('v0.2.0');
    });

    test('между версиями, которые их знают, откат прежний', () => {
      repo.layStreams(...HALVES);
      expect(repo.deploy('0.3.0', '--rollback').code).toBe(0);
      expect(repo.deployed()).toBe('v0.3.0');
    });

    test('совет в конце выкатки: на версию без половин — по документу', () => {
      expect(repo.deploy('0.4.0').out).not.toContain('data.md');
      repo.layStreams(...HALVES);
      const { code, out } = repo.deploy('0.4.0');
      expect(code).toBe(0);
      expect(out).toContain('docs/guides/ops/data.md, «Назад»');
    });
  });

  describe('учёба перенесена: в записях ссылки на цели polis', () => {
    const RECORDS = 'student-records.json';
    const linked = (field: string) =>
      JSON.stringify({ a: { uuid: 'a', [field]: [{ goalId: 'g' }] } }, null, 2);

    // v0.3.0 и v0.4.0 учёбу в polis знают, v0.2.0 и старше — нет; стоит v0.4.0.
    beforeEach(() => {
      repo.git('checkout', '-q', 'main');
      repo.releaseReading('v0.2.1', [RECORDS]);
      repo.releaseStudying('v0.3.0');
      repo.releaseStudying('v0.4.0');
      repo.git('checkout', '-q', 'v0.4.0');
    });

    test.each(['goals', 'lesson'])(
      'откат на версию, которая их сотрёт, лежит %s — отказ и документ, бот не тронут',
      (field) => {
        repo.layStream(RECORDS, linked(field));
        for (const args of [[], ['--dry-run']]) {
          const call = ['0.2.1', '--rollback', ...args];
          expectRefusal(call, 'ссылки на учёбу');
          expectRefusal(call, 'docs/guides/testing/release-check.md');
        }
      },
    );

    test('версия и без половин — говорит об учёбе, а не зовёт переключать потоки', () => {
      repo.layStream(RECORDS, linked('goals'));
      expectRefusal(['0.2.0', '--rollback'], 'ссылки на учёбу');
      expect(repo.deploy('0.2.0', '--rollback').out).not.toContain(
        'streams-switch.ts',
      );
    });

    test('ссылок ещё нет — откат прежний', () => {
      const text = JSON.stringify({
        a: { text: '"goals": нет, "lesson": нет' },
      });
      repo.layStream(RECORDS, text);
      expect(repo.deploy('0.2.1', '--rollback').code).toBe(0);
      expect(repo.deployed()).toBe('v0.2.1');
    });

    test('между версиями, которые их знают, откат прежний', () => {
      repo.layStream(RECORDS, linked('goals'));
      expect(repo.deploy('0.3.0', '--rollback').code).toBe(0);
      expect(repo.deployed()).toBe('v0.3.0');
    });

    test('совет в конце выкатки: назад нельзя — документ', () => {
      expect(repo.deploy('0.4.0').out).not.toContain('release-check.md');
      repo.layStream(RECORDS, linked('goals'));
      const { code, out } = repo.deploy('0.4.0');
      expect(code).toBe(0);
      expect(out).toContain('docs/guides/testing/release-check.md');
    });
  });

  describe('задачи перенесены: стоит отметка о переносе', () => {
    // v0.3.0 и v0.4.0 об отметке знают, v0.2.1 и старше — нет; стоит v0.4.0.
    beforeEach(() => {
      repo.git('checkout', '-q', 'main');
      repo.releaseReading('v0.2.1', ['task/tasks.json']);
      repo.releaseReading('v0.3.0', ['task/moved-to-polis.json']);
      repo.releaseReading('v0.4.0', ['task/moved-to-polis.json']);
      repo.git('checkout', '-q', 'v0.4.0');
    });

    test('откат на версию со своим файлом задач — отказ и порядок, бот не тронут', () => {
      repo.layMoved();
      for (const args of [[], ['--dry-run']]) {
        const call = ['0.2.1', '--rollback', ...args];
        expectRefusal(call, 'Задачи школы — в polis');
        expectRefusal(call, 'docs/guides/ops/tasks-move.md, «Назад»');
      }
    });

    test('отметка снята откатом — на прежнюю версию пускает', () => {
      expect(repo.deploy('0.2.1', '--rollback').code).toBe(0);
      expect(repo.deployed()).toBe('v0.2.1');
    });

    test('между версиями, которые её знают, откат прежний', () => {
      repo.layMoved();
      expect(repo.deploy('0.3.0', '--rollback').code).toBe(0);
      expect(repo.deployed()).toBe('v0.3.0');
    });

    test('совет в конце выкатки: назад — по документу', () => {
      expect(repo.deploy('0.4.0').out).not.toContain('tasks-move.md');
      repo.layMoved();
      const { code, out } = repo.deploy('0.4.0');
      expect(code).toBe(0);
      expect(out).toContain('docs/guides/ops/tasks-move.md, «Назад»');
    });
  });

  test('грязная копия, неизвестный тег, не версия — отказ', () => {
    expectRefusal('0.9.0', 'v0.9.0 не найден');
    expectRefusal('v0.1.0', 'Укажи версию');
    expectRefusal(['0.1.0', '--rolback'], '--rolback');
    repo.write('draft.txt');
    expectRefusal('0.1.0', 'не чистая');
  });

  test('ветка названа как тег — разворачивается тег', () => {
    repo.git('branch', 'v0.1.0', 'v0.2.0');
    expect(repo.deploy('0.1.0', '--rollback').code).toBe(0);
    expect(repo.git('rev-parse', 'HEAD')).toBe(
      repo.git('rev-parse', 'refs/tags/v0.1.0^{commit}'),
    );
  });
});
