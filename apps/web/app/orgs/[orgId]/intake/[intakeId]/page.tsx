import { IntakeConflictReview } from '../../../../../features/clients-intake/IntakeConflictReview';

export const metadata = { title: 'Conflict Check Review — Lexora' };

export default async function IntakeConflictReviewPage({
  params,
}: {
  params: Promise<{ orgId: string; intakeId: string }>;
}) {
  const { orgId, intakeId } = await params;
  return <IntakeConflictReview orgId={orgId} intakeId={intakeId} />;
}
