import { activeFirmIds } from '../src/auth/firm-choice';

describe('Active firm selection', () => {
  const own = { identityId: 'user', organizationId: 'first', state: 'active' };

  it('excludes empty identifiers and presents a firm only once', () => {
    expect(activeFirmIds('', [{ ...own, identityId: '' }])).toEqual([]);
    expect(activeFirmIds('user', [own, own, { ...own, organizationId: '' }])).toEqual(['first']);
  });

  it('excludes other identities and memberships without an identity', () => {
    expect(activeFirmIds('user', [
      { ...own, identityId: 'someone-else' },
      { ...own, identityId: null },
    ])).toEqual([]);
  });

  it.each(['invited', 'pending', 'suspended', 'deactivated'])(
    'excludes %s without affecting another firm', (state) => {
      expect(activeFirmIds('user', [
        own, { ...own, organizationId: 'second', state },
      ])).toEqual(['first']);
    },
  );

  it('keeps both choices when both are active', () => {
    expect(activeFirmIds('user', [
      own, { ...own, organizationId: 'second' },
    ])).toEqual(['first', 'second']);
  });
});
