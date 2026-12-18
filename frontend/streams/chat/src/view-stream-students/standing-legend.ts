import { ModuleOutcomeWords } from '@o-scl/fe-app';
import type { StreamCompareScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';

type Legend = DataOf<typeof StreamCompareScreenDef>['legend'];

/** Слова легенды по положению: мягкие, без оценок. */
const WORDS: Readonly<Record<Legend[number]['standing'], string>> = {
  critical: 'долго без занятий',
  awaiting_outcome: 'программа пройдена, ждёт итога',
  lagging: 'без занятий или темп ниже, чем у группы',
  on_track: 'учится в темпе',
  paused: 'на паузе',
  passed: `модуль ${ModuleOutcomeWords.of('advanced')}`,
  not_mastered: ModuleOutcomeWords.of('not_advanced'),
  unfinished: `модуль ${ModuleOutcomeWords.of('unfinished')}`,
  left: 'покинул учёбу или перестал учиться',
};

/** Легенда значков списка студентов словами канала: «значок слова · …». */
export class StandingLegend {
  private constructor() {}

  static text(legend: Legend): string {
    return legend
      .map((item) => `${item.mark} ${WORDS[item.standing]}`)
      .join(' · ');
  }
}
