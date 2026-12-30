import { IntakeReview } from '../../../../../features/intake/intake-review';

export const metadata = { title: 'Intake request' };
export default async function IntakeReviewPage({ params }: { params: Promise<{ intakeId: string }> }) {
  const { intakeId } = await params;
  return <IntakeReview key={intakeId} intakeId={intakeId} />;
}
