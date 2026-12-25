import { Actor } from '../src/access/access-policy';
import { activeLawyerIds, listMembers } from '../src/members/member-list';

const lawyer: Actor = {
  organizationId: 'a', identityId: 'private', membershipId: 'lawyer',
  role: 'lawyer', state: 'active',
};
const members: Actor[] = [
  lawyer,
  { ...lawyer, membershipId: 'suspended', state: 'suspended' },
  { ...lawyer, membershipId: 'foreign', organizationId: 'b' },
  { ...lawyer, membershipId: 'partner', role: 'managing_partner' },
];

describe('Member projections', () => {
  it('includes invited rows in management but excludes identity-less assignment candidates', () => {
    const unlinked = { ...lawyer, identityId: null };
    const invited = { ...unlinked, state: 'invited' };
    expect(listMembers('a', [invited], 'invited', 'lawyer')).toHaveLength(1);
    expect(listMembers('a', [invited], 'invited', 'managing_partner')).toEqual([]);
    expect(activeLawyerIds('a', [unlinked, invited])).toEqual([]);
  });

  it('filters by firm and state without disclosing global identity', () => {
    expect(listMembers('a', members)).toHaveLength(3);
    expect(listMembers('a', members, 'suspended')).toEqual([
      { membershipId: 'suspended', role: 'lawyer', state: 'suspended' },
    ]);
    expect(listMembers('absent', members)).toEqual([]);
  });

  it('returns only Active Lawyers for assignment', () => {
    expect(activeLawyerIds('a', members)).toEqual(['lawyer']);
  });
});
