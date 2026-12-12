/** Шаг гейта: одна команда из `check` корневого package.json */
export interface GateStep {
  /** Имя для строки статуса: команда без `bun run` */
  name: string;
  cmd: string[];
}

export interface RunOutput {
  ok: boolean;
  output: string;
}

export interface StepResult extends RunOutput {
  name: string;
  /** Секунды выполнения шага */
  seconds: number;
}

export type StepRunner = (step: GateStep) => Promise<RunOutput>;

export interface GateResult {
  code: 0 | 2;
  stdout: string;
  stderr: string;
}

/** Что нужно свежей копии до первого гейта и чем это готовится */
export interface Prerequisite {
  /** Путь относительно корня */
  path: string;
  command: string;
}
