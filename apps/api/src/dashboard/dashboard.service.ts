import { Injectable } from '@nestjs/common';

import type { Actor } from '../access/access-policy';
import { PrismaService } from '../common/prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(organizationId: string, actor: Actor) {
    const canSeeIntake = actor.role === 'managing_partner' || actor.role === 'intake_officer';
    const matterScope = actor.role === 'managing_partner'
      ? { organizationId }
      : {
          organizationId,
          OR: [
            { responsibleLawyerId: actor.membershipId },
            { members: { some: { membershipId: actor.membershipId, removedAt: null } } },
          ],
        };

    const matterCounts = Promise.all([
      this.prisma.matter.count({ where: { ...matterScope, state: 'open' } }),
      this.prisma.matter.count({ where: { ...matterScope, state: 'on_hold' } }),
      this.prisma.matter.count({ where: { ...matterScope, state: 'closed' } }),
    ]);
    const intakeCounts = canSeeIntake
      ? Promise.all([
          this.prisma.intakeRequest.count({ where: { organizationId, state: 'submitted' } }),
          this.prisma.intakeRequest.count({ where: { organizationId, state: 'conflict_check' } }),
          this.prisma.intakeRequest.count({ where: { organizationId, state: 'awaiting_approval' } }),
        ])
      : Promise.resolve(null);

    const [matters, intakes] = await Promise.all([matterCounts, intakeCounts]);
    return {
      matters: { open: matters[0], onHold: matters[1], closed: matters[2], total: matters.reduce((sum, count) => sum + count, 0) },
      intakes: intakes ? { submitted: intakes[0], conflictCheck: intakes[1], awaitingApproval: intakes[2] } : null,
    };
  }
}
