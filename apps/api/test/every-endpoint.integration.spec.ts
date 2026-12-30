import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';

import type { Actor } from '../src/access/access-policy';
import { AppModule } from '../src/app.module';
import { SESSION_COOKIE_NAME } from '../src/auth/browser-security';
import { describeWithDatabase, matterWorld, type MatterWorld } from './support/matter-world';

interface Route { method: string; path: string }
interface Layer { route?: { path: string; methods: Record<string, boolean> } }

/** Asks the running API for its own list of routes, so an endpoint added later is tested without a change here. */
describeWithDatabase('Every endpoint of a firm', () => {
  const origin = 'https://endpoints.lexora.test';
  const before = process.env.LEXORA_TRUSTED_BROWSER_ORIGINS;
  let world: MatterWorld;
  let app: INestApplication;
  let base: string;
  let routes: Route[];
  const cookies = new Map<Actor, string>();

  beforeAll(async () => {
    process.env.LEXORA_TRUSTED_BROWSER_ORIGINS = origin;
    world = await matterWorld();
    app = await NestFactory.create(AppModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    const { router } = app.getHttpAdapter().getInstance() as { router: { stack: Layer[] } };
    routes = router.stack.flatMap(({ route }) => (route ? Object.keys(route.methods).map((method) => ({ method: method.toUpperCase(), path: route.path })) : []))
      .filter(({ path }) => path.startsWith('/orgs/:orgId'));
    for (const actor of [world.partner, world.outsider, world.admin, world.stranger]) {
      const { id } = await world.prisma.session.create({ data: { identityId: actor.identityId, expiresAt: new Date(Date.now() + 3_600_000), lastSeenAt: new Date() } });
      cookies.set(actor, `${SESSION_COOKIE_NAME}=${id}`);
    }
  });
  afterAll(async () => {
    await app.close();
    await world.prisma.$disconnect();
    if (before === undefined) delete process.env.LEXORA_TRUSTED_BROWSER_ORIGINS; else process.env.LEXORA_TRUSTED_BROWSER_ORIGINS = before;
  });

  /** Calls a route with no body. Access is decided first, so a refusal never says what the fields are. */
  async function call({ method, path }: Route, actor: Actor | null): Promise<string> {
    const url = path.replace(':orgId', world.orgId).replace(':matterId', world.matterId).replace(/:\w+/gu, () => randomUUID());
    const answer = await fetch(base + url, {
      method,
      headers: { origin, ...(actor && { cookie: cookies.get(actor)! }), ...(method !== 'GET' && { 'content-type': 'application/json' }) },
      body: method === 'GET' ? undefined : '{}',
    });
    return `${method} ${path}: ${answer.status}`;
  }
  const expectAll = async (some: Route[], actor: Actor | null, status: number) => {
    expect(await Promise.all(some.map((route) => call(route, actor)))).toEqual(some.map(({ method, path }) => `${method} ${path}: ${status}`));
  };

  it('is on the list, with the work inside a Matter', () => {
    const inside = routes.filter(({ path }) => path.includes('/matters/:matterId'));
    for (const part of ['tasks', 'cases', 'events', 'documents', 'notes', 'timeline']) expect(inside.some(({ path }) => path.includes(`/${part}`))).toBe(true);
    expect(routes.length).toBeGreaterThan(40);
  });

  it('refuses a visitor who is not signed in', () => expectAll(routes, null, 401));

  it('refuses a Managing Partner of another firm', () => expectAll(routes, world.stranger, 403));

  it('refuses an unassigned lawyer and an Admin everywhere inside a Matter', async () => {
    const inside = routes.filter(({ path }) => path.includes('/matters/:matterId'));
    await expectAll(inside, world.outsider, 403);
    await expectAll(inside, world.admin, 403);
  });

  it('does not take a change from another site', async () => {
    const changes = routes.filter(({ method }) => method !== 'GET');
    const answers = await Promise.all(changes.map(({ method, path }) => fetch(base + path.replace(':orgId', world.orgId).replace(/:\w+/gu, () => randomUUID()), {
      method, headers: { origin: 'https://elsewhere.test', cookie: cookies.get(world.partner)!, 'content-type': 'application/json' }, body: '{}',
    }).then(({ status }) => status)));
    expect(answers.filter((status) => status < 400)).toEqual([]);
    expect(new Set(answers)).toEqual(new Set([403]));
  });
});
