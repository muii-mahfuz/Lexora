import { AuthRequestContextResolver } from '../src/auth/auth-request-context.resolver';

const ORG = '11111111-1111-4111-8111-111111111111';
const actor = { identityId: 'identity', organizationId: ORG, membershipId: 'member', state: 'active', role: 'lawyer' };

function setup(identityId: string | null = 'identity', found: unknown = actor) {
  const getActor = jest.fn().mockResolvedValue(found);
  const authenticate = jest.fn().mockResolvedValue(identityId);
  const resolver = new AuthRequestContextResolver(
    { authenticate } as never,
    { getActor } as never,
  );
  return { resolver, getActor, authenticate };
}

describe('AuthRequestContextResolver malformed IDs', () => {
  it('gives no actor for a malformed firm ID and never queries it', async () => {
    const { resolver, getActor } = setup();
    const context = await resolver.resolve({ method: 'GET', params: { orgId: 'abc' } }, 'abc');
    expect(context.actor).toBeNull();
    expect(context.sessionIdentityId).toBe('identity');
    expect(getActor).not.toHaveBeenCalled();
  });

  it('returns 404 for a malformed record ID', async () => {
    const { resolver } = setup();
    await expect(resolver.resolve({ method: 'GET', params: { id: 'abc' } }, ORG))
      .rejects.toMatchObject({ status: 404, response: { code: 'NOT_FOUND' } });
  });

  it('leaves 401 and 403 decisions first when there is no session or membership', async () => {
    const request = { method: 'GET', params: { id: 'abc' } };
    await expect(setup(null).resolver.resolve(request, ORG)).resolves.toMatchObject({ sessionIdentityId: null, actor: null });
    await expect(setup('identity', null).resolver.resolve(request, ORG)).resolves.toMatchObject({ actor: null });
  });

  it('accepts well-formed IDs', async () => {
    const { resolver } = setup();
    await expect(resolver.resolve({ method: 'GET', params: { id: ORG } }, ORG)).resolves.toMatchObject({ actor });
  });
});

describe('AuthRequestContextResolver background requests', () => {
  it('takes only a marked GET as made by the page itself', async () => {
    const { resolver, authenticate } = setup();
    const active = async (method: string, headers: Record<string, string>) => {
      await resolver.resolve({ method, headers }, ORG);
      return (authenticate.mock.lastCall as [unknown, { active: boolean }])[1].active;
    };
    expect(await active('GET', { 'x-lexora-background': '1' })).toBe(false);
    expect(await active('GET', {})).toBe(true);
  });
});
