import type { BillingModel, ClientStatus, ClientType, ConflictResult, IntakeState, MatterState, PartyKind, Prisma, Role } from '@prisma/client';

import { normalizeEnglishName } from '../src/clients-intake/name-normalizer';
import { appendAudit, type AuditAction } from '../src/common/audit/audit-writer';
import { generateInvitationToken, hashInvitationToken, INVITATION_LIFETIME_MS } from '../src/invitations/invitation-link';

// Invented people and companies for a local demo. Never put real client details here.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

interface Person { key: string; fullName: string; role: Role; joined: number; suspended?: number }
interface Invite { email: string; role: Role; sent: number; status: 'sent' | 'expired' | 'revoked' | 'awaiting_approval' | 'rejected'; reason?: string }
interface DemoClient { key: string; type: ClientType; name: string; email: string; phone: string; address?: string; status: ClientStatus; added: number }
interface DemoRequest {
  client: string;
  received: number;
  summary: string;
  others: Array<[name: string, kind: PartyKind]>;
  state: IntakeState;
  result?: ConflictResult;
  notes?: string;
  reason?: string;
  matter?: { title: string; billing: BillingModel; lawyers: string[]; state?: MatterState; closed?: number };
}
interface Firm {
  id: string;
  prefix: string;
  /** People from `pnpm db:seed`, by role. */
  staff: { admin: string; partner: string; intake: string; lawyer: string };
  people: Person[];
  invites: Invite[];
  existingClients: Record<string, string>;
  clients: DemoClient[];
  requests: DemoRequest[];
}

// All numbers such as `received` are days before the command runs, so the data always looks current.
const firms: Firm[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    prefix: '3',
    staff: { admin: 'admin.a@lexora.test', partner: 'partner.a@lexora.test', intake: 'intake.a@lexora.test', lawyer: 'lawyer.shared@lexora.test' },
    people: [
      { key: 'sadia', fullName: 'Sadia Rahman', role: 'lawyer', joined: 170 },
      { key: 'imtiaz', fullName: 'Imtiaz Khan', role: 'lawyer', joined: 140 },
      { key: 'mahbub', fullName: 'Mahbub Alam', role: 'managing_partner', joined: 130 },
      { key: 'nusrat', fullName: 'Nusrat Jahan', role: 'intake_officer', joined: 60 },
      { key: 'rafiq', fullName: 'Rafiq Islam', role: 'lawyer', joined: 150, suspended: 15 },
    ],
    invites: [
      { email: 'tania.akter@lexora.test', role: 'lawyer', sent: 0.5, status: 'sent' },
      { email: 'mizanur.rahman@lexora.test', role: 'managing_partner', sent: 1, status: 'awaiting_approval' },
      { email: 'shahin.reza@lexora.test', role: 'intake_officer', sent: 6, status: 'expired' },
      { email: 'laila.begum@lexora.test', role: 'finance_officer', sent: 12, status: 'revoked' },
      { email: 'kabir.hossain@lexora.test', role: 'organization_admin', sent: 30, status: 'rejected', reason: 'One Organization Admin is enough for now.' },
    ],
    existingClients: { rahman: '12000000-0000-4000-8000-000000000001' },
    clients: [
      { key: 'surma', type: 'company', name: 'Surma Tea Estate Ltd.', email: 'office@surma-tea.test', phone: '+8801811000001', address: 'Sreemangal, Moulvibazar', status: 'active', added: 162 },
      { key: 'meghna', type: 'company', name: 'Meghna Shipping Lines Ltd.', email: 'legal@meghna-shipping.test', phone: '+8801811000002', address: 'Agrabad, Chattogram', status: 'active', added: 122 },
      { key: 'farida', type: 'person', name: 'Farida Yasmin', email: 'farida.yasmin@mail.test', phone: '+8801811000003', address: 'Savar, Dhaka', status: 'active', added: 97 },
      { key: 'buriganga', type: 'company', name: 'Buriganga Builders', email: 'projects@buriganga.test', phone: '+8801811000004', address: 'Uttara, Dhaka', status: 'active', added: 72 },
      { key: 'teesta', type: 'company', name: 'Teesta Pharma Ltd.', email: 'compliance@teesta-pharma.test', phone: '+8801811000005', status: 'prospective', added: 55 },
      { key: 'nasrin', type: 'person', name: 'Nasrin Sultana', email: 'nasrin.sultana@mail.test', phone: '+8801811000006', address: 'Dhanmondi, Dhaka', status: 'active', added: 50 },
      { key: 'rupsha', type: 'company', name: 'Rupsha Fisheries', email: 'info@rupsha-fisheries.test', phone: '+8801811000007', status: 'prospective', added: 36 },
      { key: 'ayesha', type: 'person', name: 'আয়েশা সিদ্দিকা', email: 'ayesha.siddika@mail.test', phone: '+8801811000008', address: 'Mirpur, Dhaka', status: 'active', added: 28 },
      { key: 'sundarban', type: 'company', name: 'Sundarban Agro Exports', email: 'office@sundarban-agro.test', phone: '+8801811000009', address: 'Khulna', status: 'prospective', added: 5 },
      { key: 'hasan', type: 'person', name: 'Hasan Mahmud', email: 'hasan.mahmud@mail.test', phone: '+8801811000010', status: 'prospective', added: 4 },
      { key: 'karim', type: 'person', name: 'করিম উদ্দিন আহমেদ', email: 'karim.uddin@mail.test', phone: '+8801811000011', address: 'Uttara, Dhaka', status: 'prospective', added: 2 },
      { key: 'jamuna', type: 'company', name: 'Jamuna Power & Grid Co.', email: 'counsel@jamuna-grid.test', phone: '+8801811000012', status: 'prospective', added: 1 },
    ],
    requests: [
      { client: 'surma', received: 160, state: 'accepted', result: 'clear', notes: 'Searched every name. No links to other clients or parties.',
        summary: 'Renewal of the estate lease and a disputed eastern boundary.', others: [['Monipur Land Holdings', 'opposing']],
        matter: { title: 'Estate lease renewal and boundary', billing: 'fixed_fee', lawyers: ['shared'], state: 'closed', closed: 20 } },
      { client: 'meghna', received: 120, state: 'accepted', result: 'clear', notes: 'No matches for either company.',
        summary: 'Charterer refuses to pay demurrage for eleven days of delay at Chattogram port.', others: [['Karnaphuli Traders', 'opposing']],
        matter: { title: 'Demurrage claim against Karnaphuli Traders', billing: 'hourly', lawyers: ['sadia', 'shared'] } },
      { client: 'farida', received: 95, state: 'accepted', result: 'clear', notes: 'No matches beyond the client’s own record.',
        summary: 'Partition of inherited land among four siblings. One sibling is already building on it.', others: [['Nasir Hossain', 'opposing'], ['Shirin Akter', 'related']],
        matter: { title: 'Savar land partition', billing: 'fixed_fee', lawyers: ['shared'] } },
      { client: 'buriganga', received: 70, state: 'accepted', result: 'clear', notes: 'No matches found.',
        summary: 'Landowner withholds payment and blames the builder for a nine-month delay.', others: [['Green Valley Properties', 'opposing'], ['Titas Steel Mills', 'related']],
        matter: { title: 'Uttara tower construction delay', billing: 'expense_based', lawyers: ['imtiaz'], state: 'on_hold' } },
      { client: 'teesta', received: 53, state: 'rejected', result: 'potential_conflict', notes: 'Meghna Shipping Lines Ltd. is a current client and is the other side here.',
        summary: 'Claim for medicine stock damaged by sea water in transit.', others: [['Meghna Shipping Lines Ltd.', 'opposing']],
        reason: 'We act for Meghna Shipping Lines and cannot act against them.' },
      { client: 'nasrin', received: 48, state: 'accepted', result: 'clear', notes: 'Landlord’s name has no matches.',
        summary: 'Landlord wants her out before the tenancy ends and keeps the deposit.', others: [['Abdul Latif', 'opposing']],
        matter: { title: 'Dhanmondi tenancy dispute', billing: 'hourly', lawyers: ['sadia'] } },
      { client: 'rupsha', received: 34, state: 'withdrawn', summary: 'Trade licence renewal. The applicant sorted it out directly with the city corporation.', others: [] },
      { client: 'ayesha', received: 25, state: 'accepted', result: 'clear', notes: 'বাংলা নামে খোঁজা হয়েছে, কোনো মিল নেই।',
        summary: 'বাবার মৃত্যুর পর উত্তরাধিকার সনদ ও সম্পত্তি বণ্টনে সহায়তা দরকার।', others: [['সেলিম সিদ্দিকী', 'related']],
        matter: { title: 'উত্তরাধিকার সনদ ও সম্পত্তি বণ্টন', billing: 'fixed_fee', lawyers: ['shared', 'imtiaz'] } },
      { client: 'rahman', received: 9, state: 'accepted', result: 'potential_conflict', notes: 'Bengal Textiles Ltd. is on our client list as a prospective client.',
        summary: 'Review of a yarn supply contract before signing.', others: [['Bengal Textiles Ltd.', 'opposing']],
        reason: 'Bengal Textiles has not engaged us, and both sides agreed in writing to separate counsel.',
        matter: { title: 'Yarn supply contract review', billing: 'retainer_based', lawyers: ['imtiaz'] } },
      { client: 'sundarban', received: 4, state: 'awaiting_approval', result: 'potential_conflict', notes: 'Karnaphuli Traders is the other side in our demurrage Matter, so our interests line up. Rahman & Co. is a current client and appears here as forwarding agent. Needs a partner’s view.',
        summary: 'A buyer in Rotterdam refuses to pay for a frozen shrimp shipment. The client wants advice on the letter of credit and possible arbitration.', others: [['Karnaphuli Traders', 'opposing'], ['Rahman & Co', 'related']] },
      { client: 'hasan', received: 3, state: 'awaiting_approval', result: 'clear', notes: 'Employer’s name searched. No matches.',
        summary: 'Dismissed without notice after eleven years and wants to claim unpaid benefits.', others: [['Orchid Garments Ltd.', 'opposing']] },
      { client: 'karim', received: 1.5, state: 'conflict_check',
        summary: 'উত্তরার একটি প্লটের মালিকানা নিয়ে বিরোধ। বিপক্ষ একই জমির দলিল দাবি করছেন।', others: [['আব্দুল হামিদ', 'opposing']] },
      { client: 'jamuna', received: 0.8, state: 'submitted',
        summary: 'Review of a right-of-way agreement for a transmission line through Gazipur.', others: [['Green Valley Properties', 'opposing']] },
      { client: 'surma', received: 0.2, state: 'submitted',
        summary: 'A supplier delivered faulty drying machines and refuses a refund.', others: [['Padma Machinery Works', 'opposing']] },
    ],
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    prefix: '4',
    staff: { admin: 'admin.b@lexora.test', partner: 'partner.b@lexora.test', intake: 'intake.b@lexora.test', lawyer: 'lawyer.shared@lexora.test' },
    people: [{ key: 'tanvir', fullName: 'Tanvir Chowdhury', role: 'lawyer', joined: 90 }],
    invites: [{ email: 'rumana.haque@lexora.test', role: 'intake_officer', sent: 0.3, status: 'sent' }],
    existingClients: { padma: '22000000-0000-4000-8000-000000000001' },
    clients: [
      // The other side of a Matter in the first firm. Neither firm may ever see that.
      { key: 'karnaphuli', type: 'company', name: 'Karnaphuli Traders', email: 'office@karnaphuli.test', phone: '+8801822000001', address: 'Khatunganj, Chattogram', status: 'active', added: 82 },
      { key: 'halda', type: 'company', name: 'Halda Fish Farms', email: 'hello@halda-fish.test', phone: '+8801822000002', address: 'Hathazari, Chattogram', status: 'prospective', added: 3 },
    ],
    requests: [
      { client: 'karnaphuli', received: 80, state: 'accepted', result: 'clear', notes: 'No matches in this firm.',
        summary: 'Appeal against a customs penalty on imported spices.', others: [['Chattogram Customs House', 'opposing']],
        matter: { title: 'Customs penalty appeal', billing: 'hourly', lawyers: ['shared'] } },
      { client: 'padma', received: 40, state: 'accepted', result: 'clear', notes: 'Tenant’s name has no matches.',
        summary: 'Tenant of a warehouse has stopped paying rent.', others: [['Bay Logistics', 'opposing']],
        matter: { title: 'Warehouse rent recovery', billing: 'fixed_fee', lawyers: ['tanvir'] } },
      { client: 'halda', received: 2, state: 'awaiting_approval', result: 'clear', notes: 'No matches found.',
        summary: 'A neighbouring factory discharges waste into the river beside the hatchery.', others: [['Hathazari Dyeing Mills', 'opposing']] },
    ],
  },
];

export interface DemoResult { loaded: boolean; people: number; clients: number; requests: number; matters: number }

/** Adds the demo records once. Call inside a transaction, after `pnpm db:seed`. */
export async function loadDemoData(tx: Prisma.TransactionClient, passwordHash: string, now = new Date()): Promise<DemoResult> {
  const total: DemoResult = { loaded: false, people: 0, clients: 0, requests: 0, matters: 0 };
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('lexora:demo-data'))`;
  if (await tx.client.findUnique({ where: { id: demoId('3', 'client', 1) }, select: { id: true } })) return total;

  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  for (const firm of firms) {
    const organizationId = firm.id;
    const id = (kind: Kind, index: number) => demoId(firm.prefix, kind, index);
    const requestId = `demo-seed-${firm.prefix}`;

    const base = async (email: string) => {
      const row = await tx.membership.findUnique({
        where: { organizationId_emailNormalized: { organizationId, emailNormalized: email } },
        select: { id: true, identityId: true },
      });
      if (!row?.identityId) throw new Error('The basic accounts are missing. Run `pnpm db:seed` first.');
      return { membershipId: row.id, identityId: row.identityId };
    };
    const admin = await base(firm.staff.admin);
    const partner = await base(firm.staff.partner);
    const intake = await base(firm.staff.intake);
    const lawyers: Record<string, string> = { shared: (await base(firm.staff.lawyer)).membershipId };

    const audit = (actorId: string, action: AuditAction, targetType: string, targetId: string, at: Date, extra: Partial<Parameters<typeof appendAudit>[1]> = {}) =>
      appendAudit(tx, { organizationId, actorId, action, targetType, targetId, requestId, at, ...extra });

    for (const [index, person] of firm.people.entries()) {
      const n = index + 1;
      const email = `${person.fullName.toLowerCase().replace(' ', '.')}@lexora.test`;
      const joined = ago(person.joined);
      const invited = new Date(joined.getTime() - 20 * HOUR);
      const identity = await tx.identity.create({
        data: { id: id('identity', n), email, passwordHash, fullName: person.fullName, phone: `+88017${firm.prefix}00000${String(n).padStart(2, '0')}`, emailVerifiedAt: joined, createdAt: joined },
        select: { id: true },
      });
      const membershipId = id('membership', n);
      await tx.membership.create({
        data: { id: membershipId, organizationId, identityId: identity.id, emailNormalized: email, role: person.role, state: person.suspended ? 'suspended' : 'active', activatedAt: joined, createdAt: invited },
      });
      const invitationId = id('invitation', n);
      await tx.invitation.create({
        data: { id: invitationId, organizationId, membershipId, emailNormalized: email, proposedRole: person.role, status: 'accepted', inviterId: admin.membershipId, ownerId: admin.membershipId, createdAt: invited },
      });
      await audit(admin.identityId, 'invitation.created', 'invitation', invitationId, invited);
      if (person.role === 'managing_partner') {
        const approved = new Date(invited.getTime() + 2 * HOUR);
        await tx.roleApproval.create({
          data: { organizationId, membershipId, invitationId, role: person.role, requesterId: admin.membershipId, approverId: partner.membershipId, decision: 'approved', decidedAt: approved, createdAt: invited },
        });
        await audit(partner.identityId, 'invitation.approved', 'invitation', invitationId, approved);
      }
      await audit(identity.id, 'invitation.accepted', 'invitation', invitationId, joined);
      if (person.suspended) await audit(admin.identityId, 'membership.suspended', 'membership', membershipId, ago(person.suspended));
      if (person.role === 'lawyer') lawyers[person.key] = membershipId;
      total.people += 1;
    }

    for (const [index, invite] of firm.invites.entries()) {
      const n = firm.people.length + index + 1;
      const sent = ago(invite.sent);
      const decided = new Date(sent.getTime() + 3 * HOUR);
      const membershipId = id('membership', n);
      const invitationId = id('invitation', n);
      const ended = invite.status === 'revoked' || invite.status === 'rejected';
      const linked = invite.status === 'sent' || invite.status === 'expired';
      await tx.membership.create({
        data: { id: membershipId, organizationId, emailNormalized: invite.email, role: invite.role, state: ended ? 'deactivated' : 'invited', createdAt: sent },
      });
      await tx.invitation.create({
        data: {
          id: invitationId, organizationId, membershipId, emailNormalized: invite.email, proposedRole: invite.role, status: invite.status,
          inviterId: admin.membershipId, ownerId: admin.membershipId, createdAt: sent,
          // Nobody receives this link. "Send again" in the app creates one that works.
          ...(linked ? { tokenHash: hashInvitationToken(generateInvitationToken()), expiresAt: new Date(sent.getTime() + INVITATION_LIFETIME_MS) } : {}),
        },
      });
      await audit(admin.identityId, 'invitation.created', 'invitation', invitationId, sent);
      if (invite.status === 'awaiting_approval' || invite.status === 'rejected') {
        const rejected = invite.status === 'rejected';
        await tx.roleApproval.create({
          data: {
            organizationId, membershipId, invitationId, role: invite.role, requesterId: admin.membershipId, createdAt: sent,
            decision: rejected ? 'rejected' : 'requested',
            ...(rejected ? { approverId: partner.membershipId, decidedAt: decided, reason: invite.reason } : {}),
          },
        });
        if (rejected) await audit(partner.identityId, 'invitation.rejected', 'invitation', invitationId, decided);
      }
      if (invite.status === 'revoked') await audit(admin.identityId, 'invitation.revoked', 'invitation', invitationId, decided);
    }

    const clientIds: Record<string, string> = { ...firm.existingClients };
    for (const [index, client] of firm.clients.entries()) {
      const clientId = id('client', index + 1);
      const added = ago(client.added);
      await tx.client.create({
        data: {
          id: clientId, organizationId, type: client.type, name: client.name, nameNormalized: normalizeEnglishName(client.name),
          email: client.email, phone: client.phone, address: client.address, status: client.status, createdAt: added,
        },
      });
      await audit(intake.identityId, 'client.created', 'client', clientId, added);
      clientIds[client.key] = clientId;
      total.clients += 1;
    }

    // Oldest first, so Matter numbers rise with time.
    for (const [index, request] of firm.requests.entries()) {
      const n = index + 1;
      const intakeId = id('intake', n);
      const clientId = clientIds[request.client];
      const client = await tx.client.findUniqueOrThrow({ where: { id: clientId }, select: { name: true, email: true, phone: true } });
      const received = ago(request.received);
      const at = (share: number) => new Date(received.getTime() + Math.min(share * 2 * DAY, share * (now.getTime() - received.getTime()) * 0.9));
      const searched = at(0.2); const checked = at(0.4); const decided = at(1);
      const decidedNow = request.state === 'accepted' || request.state === 'rejected';
      await tx.intakeRequest.create({
        data: {
          id: intakeId, organizationId, clientId, applicantName: client.name, applicantEmail: client.email ?? 'applicant@mail.test', applicantPhone: client.phone,
          summary: request.summary, source: 'staff', state: request.state, submittedById: intake.membershipId, createdAt: received,
          updatedAt: decidedNow ? decided : request.result ? checked : request.state === 'conflict_check' ? searched : received,
          ...(request.result ? { conflictResult: request.result, conflictNotes: request.notes, checkedById: intake.membershipId, checkedAt: checked } : {}),
          ...(decidedNow ? { decidedById: partner.membershipId, decidedAt: decided, decisionReason: request.reason ?? null } : {}),
        },
      });
      await audit(intake.identityId, 'intake.created', 'intake_request', intakeId, received);
      if (request.result || request.state === 'conflict_check') await audit(intake.identityId, 'intake.conflict_check_started', 'intake_request', intakeId, searched);
      if (request.result) {
        await audit(intake.identityId, 'intake.conflict_result_recorded', 'intake_request', intakeId, checked, { conflictResult: request.result, checkedByMembershipId: intake.membershipId });
      }
      if (request.state === 'rejected') await audit(partner.identityId, 'intake.rejected', 'intake_request', intakeId, decided);
      total.requests += 1;

      let matterId: string | null = null;
      if (request.matter) {
        const { title, billing, state = 'open', closed } = request.matter;
        const team = request.matter.lawyers.map((key) => lawyers[key]!);
        const responsibleLawyerId = team[0]!;
        const year = decided.getUTCFullYear();
        // The same counter the app uses, so the next accepted request gets the next number.
        const { lastValue } = await tx.matterSequence.upsert({
          where: { organizationId_year: { organizationId, year } },
          create: { organizationId, year, lastValue: 1 },
          update: { lastValue: { increment: 1 } },
          select: { lastValue: true },
        });
        const number = `LEX-MAT-${year}-${String(lastValue).padStart(3, '0')}`;
        matterId = id('matter', n);
        await tx.matter.create({
          data: {
            id: matterId, organizationId, number, title, clientId: clientId!, intakeRequestId: intakeId, responsibleLawyerId, billingModel: billing, state, createdAt: decided,
            members: { create: team.map((membershipId) => ({ membershipId, createdAt: decided })) },
            ...(closed ? { closedAt: ago(closed), closureRequestedBy: responsibleLawyerId, closureRequestedAt: ago(closed + 1), closureApprovedBy: partner.membershipId, closureReason: 'The lease was renewed and the boundary agreed.' } : {}),
          },
        });
        await audit(partner.identityId, 'intake.accepted', 'intake_request', intakeId, decided);
        await audit(partner.identityId, 'matter.created', 'matter', matterId, decided, { matterNumber: number, billingModel: billing });
        for (const assignedMembershipId of team) await audit(partner.identityId, 'matter.lawyer_assigned', 'matter', matterId, decided, { assignedMembershipId });
        total.matters += 1;
      }
      const parties: DemoRequest['others'] = [[client.name, 'client'], ...request.others];
      await tx.party.createMany({
        data: parties.map(([name, kind], position) => ({
          id: id('party', n * 10 + position), organizationId, intakeRequestId: intakeId, matterId, name, nameNormalized: normalizeEnglishName(name), kind, createdAt: received,
        })),
      });
    }
  }
  return { ...total, loaded: true };
}

const kinds = {
  identity: '0', membership: '1', client: '2', intake: '3', party: '4', matter: '5', invitation: '6',
  task: '7', case: '8', event: '9', document: 'a', note: 'b',
} as const;
type Kind = keyof typeof kinds;
export function demoId(prefix: string, kind: Kind, index: number): string {
  return `${prefix}${kinds[kind]}000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}
