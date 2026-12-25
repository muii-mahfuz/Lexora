import { findSameFirmConflictMatches } from '../src/clients-intake/conflict-matcher';

const FIRM_A = '11111111-1111-4111-8111-111111111111';
const FIRM_B = '22222222-2222-4222-8222-222222222222';

describe('findSameFirmConflictMatches', () => {
  it('finds same-firm client and party matches across English variants', () => {
    const matches = findSameFirmConflictMatches(
      FIRM_A,
      ['rahman and co'],
      [
        {
          id: 'client-a',
          organizationId: FIRM_A,
          name: 'Rahman & Co.',
          nameNormalized: 'rahman and co',
        },
      ],
      [
        {
          id: 'party-a',
          organizationId: FIRM_A,
          name: 'Rahman & Co',
          nameNormalized: 'rahman and co',
          kind: 'opposing',
          intakeRequestId: 'intake-other',
          matterId: null,
        },
      ],
      'intake-current',
    );

    expect(matches).toEqual([
      {
        source: 'client',
        id: 'client-a',
        name: 'Rahman & Co.',
        referenceType: 'client',
        referenceId: 'client-a',
      },
      {
        source: 'party',
        id: 'party-a',
        name: 'Rahman & Co',
        kind: 'opposing',
        referenceType: 'intake_request',
        referenceId: 'intake-other',
      },
    ]);
  });

  it('never returns names or references from another firm', () => {
    const matches = findSameFirmConflictMatches(
      FIRM_A,
      ['Padma Holdings Ltd.'],
      [
        {
          id: 'client-b',
          organizationId: FIRM_B,
          name: 'Padma Holdings Ltd.',
          nameNormalized: 'padma holdings ltd',
        },
      ],
      [
        {
          id: 'party-b',
          organizationId: FIRM_B,
          name: 'Padma Holdings Ltd.',
          nameNormalized: 'padma holdings ltd',
          kind: 'client',
          intakeRequestId: 'intake-b',
          matterId: null,
        },
      ],
    );

    expect(matches).toEqual([]);
  });

  it('excludes parties belonging to the intake request currently being checked', () => {
    const matches = findSameFirmConflictMatches(
      FIRM_A,
      ['Bengal Textiles Ltd.'],
      [],
      [
        {
          id: 'party-self',
          organizationId: FIRM_A,
          name: 'Bengal Textiles Ltd.',
          nameNormalized: 'bengal textiles ltd',
          kind: 'client',
          intakeRequestId: 'intake-self',
          matterId: null,
        },
      ],
      'intake-self',
    );

    expect(matches).toEqual([]);
  });
});
