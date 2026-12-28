import type { EventEnvelope } from 'dmg-core/app';
import { SettlingBus } from 'dmg-core/testing';

/**
 * Шина теста, которая умеет придержать опубликованное: между `hold()` и
 * `release()` реакции не идут, и всё, что случилось за это время, сделало само
 * действие. Отпущенное доставляется по порядку публикации.
 */
export class HoldingBus extends SettlingBus {
  private held: EventEnvelope[] | undefined;

  override publish(envelope: EventEnvelope): void {
    if (this.held === undefined) super.publish(envelope);
    else this.held.push(envelope);
  }

  hold(): void {
    this.held ??= [];
  }

  release(): void {
    const held = this.held ?? [];
    this.held = undefined;
    for (const envelope of held) super.publish(envelope);
  }
}
