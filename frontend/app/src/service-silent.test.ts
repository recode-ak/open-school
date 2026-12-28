import { describe, expect, test } from 'bun:test';
import { CoreErrors } from 'dmg-core';
import { ServiceSilent } from './service-silent';

describe('ServiceSilent.faultOf — бросок вклада на отказ чтения', () => {
  test('сервис молчит — ServiceSilent с отказом', () => {
    const refusal = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });

    const fault = ServiceSilent.faultOf(refusal, 'startDueTask: отказ чтения');

    expect(fault).toBeInstanceOf(ServiceSilent);
    expect(fault).toMatchObject({
      refusal,
      message: 'startDueTask: отказ чтения SERVICE_UNAVAILABLE',
    });
  });

  test('прочий отказ — дефект: обычная ошибка с кодом отказа', () => {
    const fault = ServiceSilent.faultOf(
      CoreErrors.SERVER_INTERNAL.make(),
      'startDueTask: отказ чтения',
    );

    expect(fault).not.toBeInstanceOf(ServiceSilent);
    expect(fault.message).toBe('startDueTask: отказ чтения SERVER_INTERNAL');
  });
});
