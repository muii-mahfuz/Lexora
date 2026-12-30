import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';

import { AccessGuard } from '../src/access/access-guard';
import type { RequestAuthContext } from '../src/access/request-context';
import { ClientsIntakeController } from '../src/clients-intake/clients-intake.controller';
import { ClientsIntakeService } from '../src/clients-intake/clients-intake.service';

const FIRM_A = '11111111-1111-4111-8111-111111111111';
const FIRM_B = '22222222-2222-4222-8222-222222222222';
const CLIENT_ID = '12000000-0000-4000-8000-000000000001';

function createController(context: RequestAuthContext) {
  const service = {
    createClient: jest.fn(async () => ({
      ok: true as const,
      data: { id: CLIENT_ID, organizationId: FIRM_A, name: 'Acme Ltd.' },
    })),
    createIntakeRequest: jest.fn(async () => ({
      ok: true as const,
      data: { id: 'req-1', organizationId: FIRM_A, state: 'submitted' },
    })),
    runConflictCheck: jest.fn(async () => ({
      ok: true as const,
      data: { intakeRequestId: 'req-1', state: 'conflict_check', matches: [] },
    })),
    listConflictMatches: jest.fn(async () => ({
      ok: true as const,
      data: { intakeRequestId: 'req-1', state: 'awaiting_approval', matches: [] },
    })),
    recordConflictResult: jest.fn(async () => ({
      ok: true as const,
      data: {
        id: 'req-1',
        organizationId: FIRM_A,
        state: 'awaiting_approval',
        conflictResult: 'clear',
      },
    })),
    listClients: jest.fn(async () => ({ ok: true as const, data: [] })),
    getClientById: jest.fn(async () => ({ ok: true as const, data: {} })),
    listIntakeRequests: jest.fn(async () => ({ ok: true as const, data: [] })),
    getIntakeRequestById: jest.fn(async () => ({ ok: true as const, data: {} })),
  } as unknown as ClientsIntakeService;

  const resolver = {
    resolve: jest.fn(async () => context),
  };

  return {
    controller: new ClientsIntakeController(service, new AccessGuard(resolver, {} as never)),
    service,
  };
}

describe('ClientsIntakeController authorization & validation', () => {
  it('returns 401 ApiError when there is no session', async () => {
    const { controller } = createController({
      sessionIdentityId: null,
      actor: null,
      requestId: 'req-unauth',
    });

    await expect(
      controller.createClient(FIRM_A, { type: 'company', name: 'Acme Ltd.' }, {}),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('denies a Lawyer from registering an intake request with 403', async () => {
    const { controller, service } = createController({
      sessionIdentityId: 'id-lawyer',
      actor: {
        identityId: 'id-lawyer',
        organizationId: FIRM_A,
        membershipId: 'mem-lawyer',
        state: 'active',
        role: 'lawyer',
      },
      requestId: 'req-lawyer',
    });

    await expect(
      controller.createIntakeRequest(
        FIRM_A,
        {
          clientId: CLIENT_ID,
          applicantName: 'Acme Ltd.',
          applicantEmail: 'acme@example.test',
          summary: 'Commercial contract review',
          parties: [{ name: 'Acme Ltd.', kind: 'client' }],
        },
        {},
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(service.createIntakeRequest).not.toHaveBeenCalled();
  });

  it('denies cross-firm access with 403 even for an Intake Officer', async () => {
    const { controller } = createController({
      sessionIdentityId: 'id-intake',
      actor: {
        identityId: 'id-intake',
        organizationId: FIRM_A,
        membershipId: 'mem-intake',
        state: 'active',
        role: 'intake_officer',
      },
      requestId: 'req-cross-firm',
    });

    await expect(controller.listClients(FIRM_B, {})).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows an Intake Officer to create a client and run a conflict check', async () => {
    const { controller, service } = createController({
      sessionIdentityId: 'id-intake',
      actor: {
        identityId: 'id-intake',
        organizationId: FIRM_A,
        membershipId: 'mem-intake',
        state: 'active',
        role: 'intake_officer',
      },
      requestId: 'req-ok',
    });

    const created = await controller.createClient(
      FIRM_A,
      { type: 'company', name: 'Acme Ltd.' },
      {},
    );
    expect(created).toEqual({
      id: CLIENT_ID,
      organizationId: FIRM_A,
      name: 'Acme Ltd.',
    });

    const checked = await controller.runConflictCheck(FIRM_A, 'req-1', {});
    expect(checked.state).toBe('conflict_check');
    expect(service.runConflictCheck).toHaveBeenCalledWith(
      FIRM_A,
      'req-1',
      'id-intake',
      'req-ok',
    );
  });

  it('rejects invalid conflict result payloads with 400 validation error', async () => {
    const { controller } = createController({
      sessionIdentityId: 'id-intake',
      actor: {
        identityId: 'id-intake',
        organizationId: FIRM_A,
        membershipId: 'mem-intake',
        state: 'active',
        role: 'intake_officer',
      },
      requestId: 'req-bad',
    });

    await expect(
      controller.recordConflictResult(
        FIRM_A,
        'req-1',
        { result: 'clear', notes: '' },
        {},
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it.each([['lawyer', false], ['organization_admin', false], ['managing_partner', true], ['intake_officer', true]] as const)(
    'conflict matches for %s: allowed %s', async (role, allowed) => {
      const { controller, service } = createController({
        sessionIdentityId: 'person',
        actor: { identityId: 'person', organizationId: FIRM_A, membershipId: 'member', state: 'active', role },
        requestId: 'req-matches',
      });
      const call = controller.listConflictMatches(FIRM_A, 'req-1', {});
      if (allowed) await expect(call).resolves.toMatchObject({ matches: [] });
      else await expect(call).rejects.toThrow(ForbiddenException);
      expect(service.listConflictMatches).toHaveBeenCalledTimes(allowed ? 1 : 0);
    },
  );
});
