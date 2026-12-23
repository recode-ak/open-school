import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { GetStreamEnrollmentKeyUc } from './get-stream-enrollment-key.uc';
import {
  makeEnv,
  mentor,
  moderator,
  otherMentor,
  REQ,
  STREAM,
  state,
} from './stream-uc.fixture';

// Кодовое слово потока: query читает только право правки — ментор
// потока, организатор школы, модератор. `getStream` слово не отдаёт никому;
// здесь — единственное место чтения.

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetStreamEnrollmentKeyUc(env.deps, StreamModuleDef);
const input = { streamId: STREAM };

beforeEach(() => {
  env = makeEnv();
  env.streams.seed(state('enrollment', { enrollmentKey: 'зимний-набор' }));
});

describe('GetStreamEnrollmentKeyUc', () => {
  it('ментор потока видит слово', async () => {
    const res = await uc().handle(input, mentor, REQ);

    expect(expectOk(res)).toEqual({ enrollmentKey: 'зимний-набор' });
  });

  it('завершённый поток — слово читается', async () => {
    env.streams.seed(state('completed', { enrollmentKey: 'зимний-набор' }));

    const res = await uc().handle(input, mentor, REQ);

    expect(expectOk(res)).toEqual({ enrollmentKey: 'зимний-набор' });
  });

  it('чужой ментор — ACCESS_DENIED, слова в отказе нет', async () => {
    const res = await uc().handle(input, otherMentor, REQ);

    expectErr(res, 'ACCESS_DENIED');
    expect(JSON.stringify(res)).not.toContain('зимний-набор');
  });

  it('потока нет — STREAM_NOT_FOUND { streamId }', async () => {
    const other = '99999999-9999-4999-8999-999999999999';

    const res = await uc().handle({ streamId: other }, mentor, REQ);

    expect(expectErr(res, 'STREAM_NOT_FOUND').payload).toEqual({
      streamId: other,
    });
  });

  it('поток чужой школы — STREAM_NOT_FOUND даже для модератора, слова нет', async () => {
    env.streams.seed(
      state('enrollment', {
        schoolId: 'b0000000-0000-4000-8000-000000000002',
        enrollmentKey: 'зимний-набор',
      }),
    );

    const res = await uc().handle(input, moderator, REQ);

    expect(expectErr(res, 'STREAM_NOT_FOUND').payload).toEqual({
      streamId: STREAM,
    });
    expect(JSON.stringify(res)).not.toContain('зимний-набор');
  });
});
