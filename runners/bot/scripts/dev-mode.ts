import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { LocalZone } from '@o-scl/kernel';
import type { Clock } from 'dmg-core/app';
import type { BotApi } from 'dmg-ui/tg-bot';
import {
  DevClock,
  type DevInbound,
  DevPersonas,
  type DevPersonasSpec,
} from 'dmg-ui/tg-bot/dev';
import {
  extractDevPersonasFromWorld,
  getWorld,
  type WorldDefinition,
} from '../tests/worlds';
import type { DevModeSpec } from './dev-mode.types';

const MINUTE = 60_000;

/**
 * Dev-режим «театр одного актёра»: `/persona` и `/clock` — из `dmg-ui`,
 * школа даёт людей тестового мира, хранит сдвиг часов и пишет приветствие.
 *
 * Живёт в scripts/: `main.ts` подгружает модуль динамически и только с
 * dev-аккаунтом вне production — боевой путь кода подмены не содержит.
 *
 * Сдвиг — свойство мира: лежит в `world.json`, переживает перезапуск с
 * `KEEP_WORLD=1`, пересев его обнуляет. Без `world.json` часов нет — так
 * настоящие данные не получают записей из будущего.
 */
export class DevMode {
  /** Часы сборки со сдвигом; каталог данных не тестовый мир — `undefined`. */
  readonly clock: Clock | undefined;
  private readonly world: WorldDefinition;
  private readonly worldFile: string;
  private readonly now: Clock;
  private readonly personas: DevPersonas;

  constructor(private readonly spec: DevModeSpec) {
    const { dev, dbDir, logger } = spec;
    this.worldFile = path.join(dbDir, 'world.json');
    this.now = spec.now ?? Date.now;
    const manifest = existsSync(this.worldFile) ? this.manifest() : undefined;
    this.world = DevMode.worldOf(manifest?.name ?? 'core-education');
    const clock = manifest && this.devClock(manifest.clockOffsetMs);
    this.clock = clock?.clock;
    this.personas = new DevPersonas({
      dev,
      persons: DevMode.personsOf(this.world),
      logger,
      ...(clock ? { clock } : {}),
    });
  }

  /** Порт Bot API узла: сообщения персонам — в dev-чат. */
  wrap(api: BotApi): BotApi {
    return this.personas.wrap(api);
  }

  /** Апдейт → ответ команды, апдейт беседе или отказ. */
  receive(update: unknown): Promise<DevInbound> {
    return this.personas.receive(update);
  }

  /** Приветствие при старте: люди мира с ролями и часы. */
  greeting(): string {
    const people = Object.entries(DevMode.personsOf(this.world)).map(
      ([key, { name, role }]) =>
        `• /persona ${key} — ${name}${role ? `: ${role}` : ''}`,
    );
    const clock = this.clockText();
    return [
      '🎭 Dev-режим подмены личности активен. До первого /persona ты — сам собой.',
      people.join('\n'),
      ...(clock
        ? [`${clock} Перевести вперёд: /clock +46m или /clock 00:00`]
        : []),
    ].join('\n\n');
  }

  /** Сдвиг мира и время школы — для приветствия и лога. */
  clockText(): string | undefined {
    if (this.clock === undefined) return undefined;
    const at = this.clock();
    const zone = LocalZone.of(this.spec.zone);
    const shift = DevMode.shiftText(at - this.now());
    return `🕰 Часы мира: ${shift}, сейчас ${zone.formatDate(at)} ${zone.formatTime(at)}.`;
  }

  /** Часы пакета с сохранённого сдвига; новый сдвиг — в файл, затем догон заданий. */
  private devClock(shift = 0): DevClock {
    return new DevClock({
      zone: this.spec.zone,
      logger: this.spec.logger,
      now: this.now,
      shift,
      onShift: async (before, clockOffsetMs) => {
        const world = { ...this.manifest(), clockOffsetMs };
        writeFileSync(this.worldFile, `${JSON.stringify(world, null, 2)}\n`);
        await this.spec.onShift(before);
      },
    });
  }

  private manifest(): { name?: string; clockOffsetMs?: number } {
    return JSON.parse(readFileSync(this.worldFile, 'utf-8'));
  }

  private static worldOf(name: string): WorldDefinition {
    const world = getWorld(name);
    if (world === undefined) {
      throw new Error(
        `DevMode: мир «${name}» из world.json не зарегистрирован`,
      );
    }
    return world;
  }

  /** Кого можно играть: все люди мира, кроме служебного бот-админа; роль — у кого есть. */
  private static personsOf(world: WorldDefinition): DevPersonasSpec['persons'] {
    const roles = new Map(
      extractDevPersonasFromWorld(world).map(({ key, role }) => [key, role]),
    );
    return Object.fromEntries(
      (world.persons ?? [])
        .filter(({ key }) => key !== 'botAdmin')
        .map(({ key, name, telegramId }) => {
          const role = roles.get(key);
          return [
            key,
            { telegram: telegramId, name, ...(role ? { role } : {}) },
          ];
        }),
    );
  }

  /** `сдвиг +1 д 3 ч 10 мин` — крупными единицами. */
  private static shiftText(ms: number): string {
    const minutes = Math.round(ms / MINUTE);
    const parts = [
      [Math.floor(minutes / 1440), 'д'],
      [Math.floor((minutes % 1440) / 60), 'ч'],
      [minutes % 60, 'мин'],
    ] as const;
    const text = parts
      .filter(([n]) => n > 0)
      .map(([n, unit]) => `${n} ${unit}`)
      .join(' ');
    return text === '' ? 'сдвига нет' : `сдвиг +${text}`;
  }
}
