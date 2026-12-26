import { AuthRequestContextResolver } from '../src/auth/auth-request-context.resolver';

const ORG = '11111111-1111-4111-8111-111111111111';
const actor = { identityId: 'identity', organizationId: ORG, membershipId: 'member', state: 'active', role: 'lawyer' };

function setup(identityId: string | null = 'identity', found: unknown = actor) {
  const getActor = jest.fn().mockResolvedValue(found);
  const resolver = new AuthRequestContextResolver(
    { authenticate: jest.fn().mockResolvedValue(identityId) } as never,
    { getActor } as never,
  );
  return { resolver, getActor };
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
