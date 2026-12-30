import type { CaseStatus, DocumentCategory, EventKind, EventStatus, Prisma, TaskPriority, TaskStatus } from '@prisma/client';

import { appendAudit, type AuditAction } from '../src/common/audit/audit-writer';
import { dhakaDate, dhakaTime, endOfDhakaDay } from '../src/common/dhaka';
import { mimeOf, type FileKind } from '../src/documents/file-types';
import { demoId } from './demo-data';
import { demoPdf } from './demo-pdf';

// Invented work inside the demo Matters: tasks, court dates, documents and notes.
// It is a step of its own, because databases from the 30% update already hold the Matters.

const DAY = 24 * 60 * 60 * 1000;
const FIRMS = { A: { id: '11111111-1111-4111-8111-111111111111', prefix: '3' }, B: { id: '22222222-2222-4222-8222-222222222222', prefix: '4' } } as const;

/** Days before (negative) or after the command runs. */
type Days = number;
interface DemoCase { key: string; added: Days; title: string; court: string; number: string; status?: CaseStatus }
interface DemoEvent { kind: EventKind; title: string; case?: string; day: Days; time: string; who: string[]; status?: EventStatus }
interface DemoTask { key?: string; title: string; who: string; by?: string; added: Days; due: Days; priority: TaskPriority; status?: TaskStatus; done?: Days; steps?: Array<[text: string, done: boolean]> }
interface DemoFile { added: Days; by: string; kind: Extract<FileKind, 'pdf' | 'txt'>; lines: string[] }
interface DemoDocument { name: string; category: DocumentCategory; tags: string[]; versions: DemoFile[] }
interface DemoNote { by: string; added: Days; body: string; task?: string }
interface MatterWork { firm: keyof typeof FIRMS; matter: number; cases?: DemoCase[]; events?: DemoEvent[]; tasks?: DemoTask[]; documents?: DemoDocument[]; notes?: DemoNote[] }

/** `matter` is the position of its request in demo-data.ts. The first person in `team` there leads it. */
const work: MatterWork[] = [
  { // Estate lease renewal and boundary, Closed.
    firm: 'A', matter: 1,
    cases: [{ key: 'title', added: -76, title: 'Surma Tea Estate v. Monipur Land Holdings', court: 'Moulvibazar Joint District Judge Court', number: 'TS 118/2026', status: 'closed' }],
    events: [
      { kind: 'hearing', title: 'Compromise recorded by the court', case: 'title', day: -32, time: '10:30', who: ['shared'], status: 'completed' },
      { kind: 'meeting', title: 'Boundary walk with the surveyor', day: -70, time: '09:00', who: ['shared'], status: 'completed' },
    ],
    tasks: [
      { title: 'Register the renewed lease', who: 'shared', added: -45, due: -28, priority: 'high', status: 'done', done: -30 },
      { title: 'Send the client their originals', who: 'shared', added: -28, due: -21, priority: 'medium', status: 'done', done: -22 },
    ],
    documents: [{ name: 'Renewed estate lease', category: 'agreement', tags: ['lease', 'registered'], versions: [
      { added: -30, by: 'shared', kind: 'pdf', lines: ['Term: 30 years from 1 December 2026', 'Lessee: Surma Tea Estate Ltd.', 'The eastern boundary follows the surveyed line.'] },
    ] }],
    notes: [{ by: 'shared', added: -21, body: 'The client has the originals. Nothing is left to do except closing.' }],
  },
  { // Demurrage claim against Karnaphuli Traders.
    firm: 'A', matter: 2,
    cases: [{ key: 'claim', added: -62, title: 'Meghna Shipping v. Karnaphuli Traders', court: 'Admiralty Bench, High Court Division', number: 'Adm. Suit 41/2026' }],
    events: [
      { kind: 'hearing', title: 'Hearing on the written statement', case: 'claim', day: 6, time: '10:30', who: ['sadia', 'shared'] },
      { kind: 'deadline', title: 'File the reply to the written statement', case: 'claim', day: 3, time: '16:00', who: ['shared'] },
      { kind: 'meeting', title: 'Port records with the client’s operations manager', day: 1, time: '15:00', who: ['sadia'] },
      { kind: 'hearing', title: 'Admission of the suit', case: 'claim', day: -40, time: '10:30', who: ['sadia'], status: 'completed' },
      { kind: 'hearing', title: 'Service of summons', case: 'claim', day: -20, time: '11:15', who: ['sadia'], status: 'missed' },
    ],
    tasks: [
      { key: 'reply', title: 'Draft the reply to the written statement', who: 'shared', by: 'sadia', added: -6, due: 2, priority: 'urgent', status: 'in_progress', steps: [['Read the written statement', true], ['List every date they dispute', true], ['Draft the reply', false], ['Have Sadia check it', false]] },
      { title: 'Get the berth log from the port authority', who: 'sadia', added: -12, due: -2, priority: 'high' },
      { title: 'Calculate demurrage for all eleven days', who: 'shared', by: 'sadia', added: -30, due: -15, priority: 'medium', status: 'done', done: -16 },
      { title: 'Ask the client for the crew’s overtime sheets', who: 'sadia', added: -3, due: 12, priority: 'low' },
    ],
    documents: [
      { name: 'Statement of claim', category: 'pleading', tags: ['demurrage', 'filed'], versions: [
        { added: -60, by: 'sadia', kind: 'pdf', lines: ['Draft for the client to check', 'Claim: eleven days of demurrage at Chattogram port'] },
        { added: -52, by: 'sadia', kind: 'pdf', lines: ['As filed', 'Claim: eleven days of demurrage at Chattogram port', 'Interest is claimed from the date of the first invoice.'] },
      ] },
      { name: 'Charter party', category: 'agreement', tags: ['demurrage'], versions: [{ added: -61, by: 'sadia', kind: 'pdf', lines: ['Laytime: 72 running hours', 'Demurrage is payable per day and pro rata.'] }] },
      { name: 'Call with the port agent', category: 'correspondence', tags: ['berth log'], versions: [{ added: -9, by: 'sadia', kind: 'txt', lines: ['The agent confirms the berth was free from the second day.', 'He will send the berth log once the port authority signs it.'] }] },
    ],
    notes: [
      { by: 'sadia', added: -9, body: 'The port agent says the berth was free from day two. If the log shows it, their main defence is gone.\n\nDo not mention this to the other side yet.' },
      { by: 'shared', added: -4, body: 'They dispute 3 of the 11 days. The dates are in the checklist.', task: 'reply' },
      { by: 'sadia', added: -1, body: 'The client will accept payment in two parts, but not less than nine days.' },
    ],
  },
  { // Savar land partition.
    firm: 'A', matter: 3,
    cases: [{ key: 'partition', added: -41, title: 'Farida Yasmin v. Nasir Hossain and others', court: 'Savar Assistant Judge Court', number: 'TS 207/2026' }],
    events: [
      { kind: 'hearing', title: 'Hearing on the temporary injunction', case: 'partition', day: 4, time: '10:00', who: ['shared'] },
      { kind: 'meeting', title: 'Family meeting about a settlement', day: -1, time: '17:00', who: ['shared'] },
      { kind: 'deadline', title: 'Pay the survey commissioner’s fee', case: 'partition', day: 9, time: '14:00', who: ['shared'] },
    ],
    tasks: [
      { title: 'Collect certified copies of the khatian', who: 'shared', added: -8, due: 0, priority: 'high', steps: [['Apply at the land office', true], ['Pay the fee', true], ['Collect the copies', false]] },
      { title: 'Photograph the building work on the land', who: 'shared', added: -5, due: 2, priority: 'medium' },
    ],
    documents: [{ name: 'Family tree and shares', category: 'evidence', tags: ['inheritance', 'land'], versions: [
      { added: -40, by: 'shared', kind: 'pdf', lines: ['Four children: Farida, Nasir, Shirin and Rokeya', 'Shares to be confirmed against the succession certificate.'] },
      { added: -11, by: 'shared', kind: 'pdf', lines: ['Four children: Farida, Nasir, Shirin and Rokeya', 'Shares confirmed against the succession certificate.'] },
    ] }],
    notes: [{ by: 'shared', added: -2, body: 'Shirin would agree to a partition if she keeps the pond side. Farida is thinking about it.' }],
  },
  { // Uttara tower construction delay, On hold.
    firm: 'A', matter: 4,
    events: [{ kind: 'meeting', title: 'Review once the engineer’s report arrives', day: 21, time: '11:00', who: ['imtiaz'] }],
    tasks: [{ title: 'Chase the engineer’s delay report', who: 'imtiaz', added: -14, due: 10, priority: 'medium' }],
    notes: [{ by: 'imtiaz', added: -14, body: 'On hold until the independent engineer reports. The client agrees.' }],
  },
  { // Dhanmondi tenancy dispute.
    firm: 'A', matter: 6,
    cases: [{ key: 'rent', added: -44, title: 'Nasrin Sultana v. Abdul Latif', court: 'Dhaka Rent Controller', number: 'HRC 65/2026' }],
    events: [{ kind: 'hearing', title: 'First hearing before the Rent Controller', case: 'rent', day: 13, time: '12:00', who: ['sadia'] }],
    tasks: [{ title: 'Deposit this month’s rent with the Controller', who: 'sadia', added: -4, due: 5, priority: 'high' }],
    documents: [{ name: 'Tenancy agreement', category: 'agreement', tags: ['deposit'], versions: [{ added: -44, by: 'sadia', kind: 'pdf', lines: ['Two-year tenancy', 'Deposit: three months of rent, returned within 30 days of leaving.'] }] }],
  },
  { // উত্তরাধিকার সনদ ও সম্পত্তি বণ্টন.
    firm: 'A', matter: 8,
    cases: [{ key: 'succession', added: -18, title: 'আয়েশা সিদ্দিকার উত্তরাধিকার সনদের আবেদন', court: 'ঢাকা জেলা জজ আদালত', number: 'সাকসেশন ৩৪/২০২৬' }],
    events: [{ kind: 'hearing', title: 'সাক্ষ্য গ্রহণ', case: 'succession', day: 8, time: '10:30', who: ['shared', 'imtiaz'] }],
    tasks: [{ title: 'মৃত্যু সনদের সত্যায়িত কপি সংগ্রহ', who: 'imtiaz', by: 'shared', added: -10, due: 1, priority: 'high' }],
    documents: [{ name: 'ওয়ারিশদের তালিকা', category: 'evidence', tags: ['ওয়ারিশ'], versions: [{ added: -18, by: 'shared', kind: 'txt', lines: ['আয়েশা সিদ্দিকা, মেয়ে', 'সেলিম সিদ্দিকী, ছেলে', 'এই তালিকা ডেমোর জন্য বানানো।'] }] }],
    notes: [{ by: 'shared', added: -7, body: 'সেলিম সাহেব ফোনে জানিয়েছেন, তিনি বণ্টনে রাজি। লিখিত সম্মতি নিতে হবে।' }],
  },
  { // Yarn supply contract review.
    firm: 'A', matter: 9,
    tasks: [{ title: 'Mark up the payment and delivery clauses', who: 'imtiaz', added: -3, due: 3, priority: 'medium' }],
    documents: [{ name: 'Yarn supply contract, their draft', category: 'agreement', tags: ['draft'], versions: [{ added: -5, by: 'imtiaz', kind: 'pdf', lines: ['Payment: 100% in advance', 'Late delivery: no remedy stated'] }] }],
  },
  { // Customs penalty appeal, in the second firm.
    firm: 'B', matter: 1,
    cases: [{ key: 'appeal', added: -60, title: 'Karnaphuli Traders v. Customs House, Chattogram', court: 'Customs, Excise and VAT Appellate Tribunal', number: 'CEVT 88/2026' }],
    events: [{ kind: 'hearing', title: 'Hearing of the appeal', case: 'appeal', day: 7, time: '11:00', who: ['shared'] }],
    tasks: [{ title: 'Prepare the list of authorities', who: 'shared', added: -5, due: 4, priority: 'high' }],
    notes: [{ by: 'shared', added: -5, body: 'The tariff code in the penalty order is wrong. This is our first ground.' }],
  },
];

export interface DemoWorkResult { loaded: boolean; tasks: number; dates: number; documents: number; notes: number }

/**
 * Adds the work once. Call inside a transaction, after `loadDemoData`.
 * `store` puts one file in storage and returns its key.
 */
export async function loadDemoWork(tx: Prisma.TransactionClient, store: (organizationId: string, mime: string, bytes: Buffer) => Promise<string>, now = new Date()): Promise<DemoWorkResult> {
  const total: DemoWorkResult = { loaded: false, tasks: 0, dates: 0, documents: 0, notes: 0 };
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('lexora:demo-work'))`;
  if (await tx.task.findUnique({ where: { id: demoId('3', 'task', 101) }, select: { id: true } })) return total;

  const at = (days: Days) => new Date(now.getTime() + days * DAY);
  /** Courts and offices close on Friday and Saturday. Past days move back to Thursday, coming days on to Sunday. */
  const workDay = (days: Days) => {
    const weekday = new Date(`${dhakaDate(at(days))}T00:00:00Z`).getUTCDay();
    if (weekday !== 5 && weekday !== 6) return dhakaDate(at(days));
    return dhakaDate(at(days < 0 ? days - (weekday - 4) : days + (7 - weekday)));
  };

  for (const item of work) {
    const { id: organizationId, prefix } = FIRMS[item.firm];
    const id = (kind: Parameters<typeof demoId>[1], index: number) => demoId(prefix, kind, item.matter * 100 + index + 1);
    const matter = await tx.matter.findUnique({
      where: { id: demoId(prefix, 'matter', item.matter) },
      select: { id: true, members: { select: { membership: { select: { id: true, identityId: true, emailNormalized: true } } } } },
    });
    if (!matter) throw new Error('The demo Matters are missing, so their work was not added.');
    const matterId = matter.id;
    /** People are named as in demo-data.ts: by first name, or `shared` for the lawyer who works in both firms. */
    const person = (key: string) => {
      const found = matter.members.find(({ membership }) => membership.emailNormalized.startsWith(key === 'shared' ? 'lawyer.shared@' : `${key}.`));
      if (!found?.membership.identityId) throw new Error(`${key} is not on demo Matter ${item.matter}.`);
      return { id: found.membership.id, identityId: found.membership.identityId };
    };
    const audit = (by: string, action: AuditAction, targetType: string, targetId: string, when: Date) =>
      appendAudit(tx, { organizationId, actorId: person(by).identityId, action, targetType, targetId, requestId: `demo-work-${prefix}`, at: when });

    const cases: Record<string, string> = {};
    for (const [index, { key, added, number: caseNumber, ...row }] of (item.cases ?? []).entries()) {
      const by = item.events![0]!.who[0]!;
      cases[key] = id('case', index);
      await tx.case.create({ data: { ...row, id: cases[key], caseNumber, organizationId, matterId, creatorId: person(by).id, createdAt: at(added) } });
      await audit(by, 'case.created', 'case', cases[key], at(added));
    }

    for (const [index, { who, day, time, case: caseKey, ...row }] of (item.events ?? []).entries()) {
      const eventId = id('event', index);
      const added = at(Math.min(day, 0) - 4);
      await tx.event.create({
        data: {
          ...row, id: eventId, organizationId, matterId, caseId: caseKey ? cases[caseKey]! : null, creatorId: person(who[0]!).id, startsAt: dhakaTime(workDay(day), time)!, createdAt: added,
        },
      });
      await tx.eventResponsible.createMany({ data: who.map((key) => ({ organizationId, eventId, membershipId: person(key).id })) });
      await audit(who[0]!, 'event.created', 'event', eventId, added);
      total.dates += 1;
    }

    const tasks: Record<string, string> = {};
    for (const [index, { key, who, by = who, added, due, done, steps = [], ...row }] of (item.tasks ?? []).entries()) {
      const taskId = id('task', index);
      if (key) tasks[key] = taskId;
      await tx.task.create({
        data: {
          ...row, id: taskId, organizationId, matterId, assigneeId: person(who).id, creatorId: person(by).id,
          dueAt: endOfDhakaDay(dhakaDate(at(due)))!, completedAt: done === undefined ? null : at(done), createdAt: at(added),
        },
      });
      await tx.checklistItem.createMany({ data: steps.map(([text, ticked], position) => ({ organizationId, matterId, taskId, position, text, done: ticked })) });
      await audit(by, 'task.created', 'task', taskId, at(added));
      total.tasks += 1;
    }

    for (const [index, { versions, ...row }] of (item.documents ?? []).entries()) {
      const documentId = id('document', index);
      await tx.document.create({ data: { ...row, id: documentId, organizationId, matterId, creatorId: person(versions[0]!.by).id, createdAt: at(versions[0]!.added) } });
      for (const [position, { added, by, kind, lines }] of versions.entries()) {
        const bytes = kind === 'pdf' ? demoPdf(row.name, lines) : Buffer.from(`${lines.join('\r\n')}\r\n`);
        const fileKey = await store(organizationId, mimeOf(kind), bytes);
        await tx.documentVersion.create({
          data: { organizationId, documentId, number: position + 1, fileKey, size: bytes.length, mime: mimeOf(kind), uploadedById: person(by).id, createdAt: at(added) },
        });
        await audit(by, position === 0 ? 'document.uploaded' : 'document.version_added', 'document', documentId, at(added));
      }
      total.documents += 1;
    }

    for (const [index, { by, added, body, task }] of (item.notes ?? []).entries()) {
      await tx.comment.create({ data: { id: id('note', index), organizationId, matterId, taskId: task ? tasks[task]! : null, authorId: person(by).id, body, createdAt: at(added) } });
      total.notes += 1;
    }
  }
  return { ...total, loaded: true };
}
