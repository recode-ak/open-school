import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { FullWorldSpec } from './full-world.types';
import { Interruption } from './interruption';
import { Stage } from './stage';

/** Сколько новых строк журналов показать у сорвавшегося прогона. */
const SHOWN = 15;

/**
 * Один прогон на мире с заменителем: поднять, пройти, подвести итог, убрать.
 * После успеха и Ctrl+C не остаётся ничего, после провала — журналы и чаты.
 */
export class StagedRun {
  constructor(private readonly spec: FullWorldSpec) {}

  /** Код выхода: 0 — прошёл, 1 — сорвался, 130 — остановили. */
  async run(act: (stage: Stage) => Promise<void>): Promise<number> {
    const { root, signal } = this.spec;
    let stage: Stage | undefined;
    try {
      stage = await Stage.open(this.spec);
      await Promise.race([act(stage), Interruption.of(signal)]);
      await this.finish(stage);
      rmSync(root, { recursive: true });
      return 0;
    } catch (error) {
      await this.fold(stage);
      if (signal.aborted) {
        rmSync(root, { recursive: true });
        console.error(new Interruption().message);
        return 130;
      }
      console.error(error instanceof Error ? error.message : error);
      this.tellTroubles(stage);
      this.keepLogs();
      console.error(`Журналы и чаты: ${root}`);
      return 1;
    }
  }

  /** Итог пройденного: память, журналы, выходы в сеть, коды. */
  private async finish(stage: Stage): Promise<void> {
    const { say } = this.spec;
    const { world } = stage;
    const memory = world.processes().map((it) => `${it.name} ${it.peakMb()}`);
    say(`память, МБ: ${memory.join(', ')}`);
    const codes = await stage.close();
    say(`остановлены, коды: ${JSON.stringify(codes)}`);
    const { known, fresh } = world.troubles();
    say(`предупреждения, известные: ${known.length || 'нет'}`);
    for (const line of known) say(`  ${line}`);
    say(`предупреждения, НОВЫЕ: ${fresh.length || 'нет'}`);
    for (const line of fresh) say(`  ${line.slice(0, 300)}`);

    const faults = [
      ...world.deaths.map((it) => `вышел сам: ${it}`),
      ...Object.entries(codes)
        .filter(([, code]) => code !== 0)
        .map(([name, code]) => `${name}: код выхода ${code}`),
      ...world.outbound().map((it) => `просился в сеть: ${it}`),
      ...world
        .troubles()
        .errors.map((it) => `ошибка в журнале: ${it.slice(0, 300)}`),
    ];
    if (faults.length > 0) {
      throw new Error(`Путь пройден, но мир не чист\n  ${faults.join('\n  ')}`);
    }
  }

  /** Гасит то, что осталось, и сохраняет чаты. */
  private async fold(stage: Stage | undefined): Promise<void> {
    if (stage === undefined) return;
    const chats = join(this.spec.root, 'chat.md');
    await Bun.write(chats, stage.chats.transcript());
    await stage.close().catch(() => {});
  }

  /** У упавшего прогона новое в журналах — первая подсказка. */
  private tellTroubles(stage: Stage | undefined): void {
    const fresh = stage?.world.troubles().fresh ?? [];
    if (fresh.length === 0) return;
    console.error(`Новое в журналах, последнее из ${fresh.length}:`);
    for (const line of fresh.slice(-SHOWN)) {
      console.error(`  ${line.slice(0, 300)}`);
    }
  }

  /** Данные мира убраны, журналы остаются. */
  private keepLogs(): void {
    const { root } = this.spec;
    for (const name of readdirSync(root)) {
      if (/\.(log|md)$/.test(name)) continue;
      rmSync(join(root, name), { recursive: true });
    }
  }
}
