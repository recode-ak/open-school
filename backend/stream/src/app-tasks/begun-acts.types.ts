import type { StreamDeps } from '../stream.module';

export type BegunActsDeps = Pick<StreamDeps, 'streams' | 'students'>;

/** Дело, каким его узнают: вид и чьё оно. */
export type StreamTaskRef = {
  readonly kind: string;
  readonly refs: Readonly<Record<string, string>>;
};
