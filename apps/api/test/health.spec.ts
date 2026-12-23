import { HealthController } from '../src/app.module';

it('reports ok', () => {
  expect(new HealthController().check()).toEqual({ status: 'ok' });
});
