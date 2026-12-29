import { NEWCOMER_ID } from './main-path.world';
import { CARD, type PathSteps } from './path-steps';

const NEWS = 'Новая задача: Борис просится обратно';

/** Шина лежит, когда уходит весть: поднялась — весть дошла, и ровно одна. */
export class BusOutagePath {
  constructor(private readonly steps: PathSteps) {}

  async run(): Promise<void> {
    const { steps } = this;
    await steps.part('Путь 3: весть ушла, пока шина лежит', () => this.news());
  }

  private async news(): Promise<void> {
    const { steps } = this;
    const { world } = steps.stage;
    await steps.walk(
      { who: 'boris', path: [...CARD, '🚪 Покинуть учёбу'], expectBtn: 'Да' },
      { who: 'boris', press: 'Да' },
    );
    await steps.polis('Бориса в полисе потока нет', async () => {
      const isMember = (await steps.isMember(NEWCOMER_ID)) === true;
      return !isMember || 'он всё ещё состоит';
    });
    await world.crashService('bus');
    await steps.walk({
      who: 'boris',
      path: [...CARD, '↩️ Попроситься обратно', '↩️ Попроситься обратно'],
    });
    await steps.polis('просьба записана', () =>
      steps.has(1, 'stream.returnRequest'),
    );
    await Bun.sleep(3000);
    steps.exactly('mentor', NEWS, 0);
    await world.resumeService('bus');
    await steps.arrives('mentor', NEWS);
    await steps.later(15);
    steps.exactly('mentor', NEWS, 1);
  }
}
