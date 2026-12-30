import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants';

import { AccessGuard } from '../src/access/access-guard';
import type { Actor } from '../src/access/access-policy';
import { AppModule } from '../src/app.module';

const FIRM = '11111111-1111-4111-8111-111111111111';
const OTHER_FIRM = '22222222-2222-4222-8222-222222222222';
const MATTER = '33333333-3333-4333-8333-333333333333';

const lawyer: Actor = { identityId: 'person', organizationId: FIRM, membershipId: 'member', state: 'active', role: 'lawyer' };
const partner: Actor = { ...lawyer, role: 'managing_partner' };
const intakeOfficer: Actor = { ...lawyer, role: 'intake_officer' };

interface Row { id: string; state: string; responsibleLawyerId: string; members: Array<{ id: string }> }
const matter = (over: Partial<Row> = {}): Row => ({ id: MATTER, state: 'open', responsibleLawyerId: 'someone-else', members: [], ...over });

function setup(actor: Actor | null, row: Row | null = null, sessionIdentityId: string | null = 'person') {
  const findFirst = jest.fn().mockResolvedValue(row);
  const guard = new AccessGuard(
    { resolve: async () => ({ sessionIdentityId, actor, requestId: 'req' }) },
    { matter: { findFirst } } as never,
  );
  return { guard, findFirst };
}

const refusal = (status: number, code: string) => ({ status, response: { code, requestId: 'req' } });

describe('AccessGuard.require', () => {
  it('lets an Active member with the permission through', async () => {
    await expect(setup(partner).guard.require({}, FIRM, 'intake.decide')).resolves.toEqual({ actor: partner, requestId: 'req' });
  });

  it.each([
    ['no session', null, null, 401, 'UNAUTHENTICATED'],
    ['no membership in the firm', 'person', null, 403, 'FORBIDDEN'],
    ['a membership in another firm', 'person', { ...partner, organizationId: OTHER_FIRM }, 403, 'FORBIDDEN'],
    ['a Suspended membership', 'person', { ...partner, state: 'suspended' }, 403, 'FORBIDDEN'],
    ['a role without the permission', 'person', lawyer, 403, 'FORBIDDEN'],
  ])('refuses %s', async (_case, session, actor, status, code) => {
    await expect(setup(actor, null, session).guard.require({}, FIRM, 'intake.decide')).rejects.toMatchObject(refusal(status, code));
  });
});

describe('AccessGuard.requireMatter', () => {
  const open = (actor: Actor | null, row: Row | null, options?: { change?: boolean }, session: string | null = 'person') => {
    const { guard, findFirst } = setup(actor, row, session);
    return { result: guard.requireMatter({}, FIRM, MATTER, 'matter.work', options), findFirst };
  };

  it.each([
    ['a Managing Partner', partner, matter()],
    ['an assigned lawyer', lawyer, matter({ members: [{ id: 'row' }] })],
    ['the Responsible Lawyer', lawyer, matter({ responsibleLawyerId: 'member' })],
  ])('lets %s work on the Matter', async (_case, actor, row) => {
    await expect(open(actor, row).result).resolves.toMatchObject({ actor, matter: { matterId: MATTER, state: 'open' } });
  });

  it('refuses a lawyer who is not on the Matter', async () => {
    await expect(open(lawyer, matter()).result).rejects.toMatchObject(refusal(403, 'FORBIDDEN'));
  });

  it('answers 404 for a Matter that is missing or belongs to another firm, looking only in this firm', async () => {
    const { result, findFirst } = open(partner, null);
    await expect(result).rejects.toMatchObject(refusal(404, 'NOT_FOUND'));
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: MATTER, organizationId: FIRM } }));
  });

  it('answers 404 for a malformed ID without a query', async () => {
    const { guard, findFirst } = setup(partner, matter());
    await expect(guard.requireMatter({}, FIRM, 'abc', 'matter.work')).rejects.toMatchObject(refusal(404, 'NOT_FOUND'));
    expect(findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ['no session', null, null, 401, 'UNAUTHENTICATED'],
    ['a Suspended membership', 'person', { ...partner, state: 'suspended' }, 403, 'FORBIDDEN'],
    ['a role without the permission', 'person', intakeOfficer, 403, 'FORBIDDEN'],
  ])('refuses %s before it looks for the Matter', async (_case, session, actor, status, code) => {
    const { result, findFirst } = open(actor, null, undefined, session);
    await expect(result).rejects.toMatchObject(refusal(status, code));
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('keeps a Closed Matter readable but refuses changes to it', async () => {
    const closed = matter({ state: 'closed' });
    await expect(open(partner, closed).result).resolves.toMatchObject({ matter: { state: 'closed' } });
    await expect(open(partner, closed, { change: true }).result).rejects.toMatchObject(refusal(409, 'MATTER_CLOSED'));
  });

  it('allows changes while a Matter is On Hold', async () => {
    await expect(open(partner, matter({ state: 'on_hold' }), { change: true }).result).resolves.toBeDefined();
  });

  it('tells a lawyer outside a Closed Matter only that they have no access', async () => {
    await expect(open(lawyer, matter({ state: 'closed' }), { change: true }).result).rejects.toMatchObject(refusal(403, 'FORBIDDEN'));
  });
});

type Class = new (...args: never[]) => object;

function controllersOf(module: Class, seen = new Set<unknown>()): Class[] {
  if (seen.has(module)) return [];
  seen.add(module);
  const imports = (Reflect.getMetadata(MODULE_METADATA.IMPORTS, module) ?? []) as Class[];
  const own = (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, module) ?? []) as Class[];
  return [...own, ...imports.flatMap((item) => controllersOf(item, seen))];
}

function firmRoutes() {
  return controllersOf(AppModule).flatMap((controller) => {
    const prefix = String(Reflect.getMetadata(PATH_METADATA, controller) ?? '');
    return Object.getOwnPropertyNames(controller.prototype)
      .map((name) => ({ name, handler: controller.prototype[name] as unknown }))
      .filter(({ handler }) => typeof handler === 'function' && Reflect.hasMetadata(METHOD_METADATA, handler))
      .map(({ name, handler }) => ({ controller, name, reads: Reflect.getMetadata(METHOD_METADATA, handler as object) === RequestMethod.GET, path: `${prefix}/${String(Reflect.getMetadata(PATH_METADATA, handler as object))}` }))
      .filter(({ path }) => path.includes('orgs/:orgId'));
  });
}

describe('every firm endpoint', () => {
  it('is found by this test', () => {
    expect(firmRoutes().length).toBeGreaterThanOrEqual(20);
  });

  it.each(firmRoutes().map((route) => [`${route.controller.name}.${route.name}`, route] as const))(
    '%s asks the access guard before anything else',
    async (_name, { controller, name, path, reads }) => {
      const refused = new Error('refused by the guard');
      let inMatter: { change: boolean } | undefined;
      const guard = Object.assign(Object.create(AccessGuard.prototype) as object, {
        require: () => Promise.reject(refused),
        requireMatter: (_request: unknown, _firm: string, _matter: string, _permission: string, options?: { change?: boolean }) => {
          inMatter = { change: options?.change === true };
          return Promise.reject(refused);
        },
      });
      const dependencies = (Reflect.getMetadata('design:paramtypes', controller) as unknown[]).map((type) => type === AccessGuard
        ? guard
        : new Proxy({}, { get: (_target, key) => { throw new Error(`${name} used ${String(key)} before the guard`); } }));
      const instance = new controller(...(dependencies as never[])) as Record<string, (...args: unknown[]) => unknown>;
      await expect((async () => instance[name]!(FIRM, MATTER, {}, {}))()).rejects.toBe(refused);
      // A path inside a Matter needs access to that Matter, and a change to it must say so.
      expect(inMatter).toEqual(/\/matters\/:/u.test(path) ? { change: !reads } : undefined);
    },
  );
});
