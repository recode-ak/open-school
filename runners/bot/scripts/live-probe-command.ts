import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DeepSeekModel } from '@o-scl/assembly';
import type {
  LiveProbeResult,
  LiveProbeSpec,
  ProbeQuestion,
  ProbeSettings,
} from './live-probe.types';
import { ProbeBudget } from './live-probe-budget';
import { ProbeChecks } from './live-probe-checks';
import { PROBE_QUESTIONS } from './live-probe-questions';
import { ProbeReport } from './live-probe-report';
import { ProbeRun } from './live-probe-run';

const USAGE =
  'Что спросить: --only us3-1,us7,closed-1 (вопрос или история целиком) или --all. Ещё: --thinking on|off, --max-tokens <число>';
const THINKING = { on: 'enabled', off: 'disabled' } as const;

/** Прогон пробы: вопросы живой модели, отчёт человеку, расход — в пределе. */
export class LiveProbeCommand {
  constructor(private readonly spec: LiveProbeSpec) {}

  static parse(
    args: string[],
    env: Readonly<Record<string, string | undefined>>,
    stateDir: string,
    over: Pick<LiveProbeSpec, 'network'> = {},
  ): LiveProbeCommand {
    const { values } = parseArgs({
      args,
      options: {
        only: { type: 'string' },
        all: { type: 'boolean' },
        thinking: { type: 'string' },
        'max-tokens': { type: 'string' },
      },
    });
    const apiKey = env.DEEPSEEK_API_KEY;
    if (!apiKey) throw new Error('В окружении нет DEEPSEEK_API_KEY');
    if (!DeepSeekModel.accepts(apiKey)) {
      throw new Error('DEEPSEEK_API_KEY: ключ с пробелом или не латиницей');
    }
    return new LiveProbeCommand({
      apiKey,
      questions: LiveProbeCommand.questions(values.only, values.all),
      settings: LiveProbeCommand.settings(
        values.thinking,
        values['max-tokens'],
      ),
      stateDir,
      ...over,
    });
  }

  async run(): Promise<LiveProbeResult> {
    const { apiKey, questions, settings, stateDir, network } = this.spec;
    const budget = new ProbeBudget(stateDir, network);
    const startedAt = new Date();
    const report = new ProbeReport(startedAt, questions, settings);
    const name = startedAt.toISOString().replace(/[:.]/g, '-');
    const file = join(stateDir, `${name}.md`);
    const dbDir = mkdtempSync(join(tmpdir(), 'live-probe-'));
    try {
      const run = await ProbeRun.open({
        dbDir,
        model: new DeepSeekModel({
          ...settings,
          apiKey,
          fetch: budget.fetch,
          spent: (tokens) => budget.settle(tokens),
        }),
      });
      for (const question of questions) {
        const answer = await run.ask(question);
        const findings = new ProbeChecks(answer).findings();
        report.add({ answer, findings, spend: budget.take() });
        if (budget.stopped) report.stop(budget.stopped);
        // После каждого вопроса: оборванный прогон оставит прочитанное.
        writeFileSync(file, `${report.text(this.total(budget))}\n`);
        if (budget.stopped) return { file, stopped: budget.stopped };
      }
      return { file };
    } finally {
      rmSync(dbDir, { recursive: true, force: true });
    }
  }

  private total(budget: ProbeBudget): number | undefined {
    try {
      return budget.total();
    } catch {
      return undefined;
    }
  }

  private static questions(
    only: string | undefined,
    all: boolean | undefined,
  ): readonly ProbeQuestion[] {
    if (all) return PROBE_QUESTIONS;
    if (!only) throw new Error(USAGE);
    const chosen = only.split(',').map((name) => {
      const found = PROBE_QUESTIONS.filter(
        ({ id }) => id === name || id.startsWith(`${name}-`),
      );
      if (found.length === 0) throw new Error(`Нет вопроса ${name}. ${USAGE}`);
      return found;
    });
    return [...new Set(chosen.flat())];
  }

  private static settings(
    thinking: string | undefined,
    maxTokens: string | undefined,
  ): ProbeSettings {
    if (thinking !== undefined && thinking !== 'on' && thinking !== 'off') {
      throw new Error(`--thinking: on или off. ${USAGE}`);
    }
    if (maxTokens !== undefined && !/^[1-9]\d{0,5}$/.test(maxTokens)) {
      throw new Error(`--max-tokens: целое больше нуля. ${USAGE}`);
    }
    return {
      ...(thinking && { thinking: THINKING[thinking] }),
      ...(maxTokens && { maxTokens: Number(maxTokens) }),
    };
  }
}
