/** Цвет состояния. Рядом с ним всегда стоят слова: цвет — не единственный знак. */
import { type Sign, signText } from '../shared/stream.ts';

export type Tone = 'done' | 'here' | 'rest' | 'wait' | 'stop' | 'plain';

export const toneOf = (sign: Sign): Exclude<Tone, 'here'> => {
  switch (sign.kind) {
    case 'studying':
    case 'outcome':
      return 'done';
    case 'awaiting-outcome':
    case 'slow':
      return 'wait';
    case 'paused':
      return 'rest';
    case 'silent':
      return 'stop';
    default:
      return 'plain';
  }
};

/** Состояние одним-двумя словами для таблицы: день последнего занятия в ней уже есть. */
export const stateText = (sign: Sign, now: number, timeZone: string): string => {
  switch (sign.kind) {
    case 'studied':
      return 'Учится';
    case 'awaiting-outcome':
      return 'Ждёт итога';
    default:
      return signText(sign, now, timeZone);
  }
};

/** Порядок по состоянию: первым — где учёба стоит. */
const URGENCY: Readonly<Record<Sign['kind'], number>> = {
  silent: 0,
  'awaiting-outcome': 1,
  slow: 2,
  'not-started': 3,
  paused: 4,
  studied: 5,
  studying: 6,
  outcome: 7,
  left: 8,
};
export const urgencyOf = (sign: Sign): number => URGENCY[sign.kind];
