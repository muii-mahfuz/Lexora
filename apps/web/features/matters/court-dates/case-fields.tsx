import { Field, Input } from '../../../components/ui/field';
import type { CaseInput } from '../../../lib/api/court-dates-api';

export const blankCase: CaseInput = { title: '', court: '', caseNumber: '' };

export function trimCase({ title, court, caseNumber }: CaseInput): CaseInput {
  return { title: title.trim(), court: court.trim(), caseNumber: caseNumber.trim() };
}

export function checkCase(input: CaseInput): Record<string, string> {
  const { title, court, caseNumber } = trimCase(input);
  return {
    ...(title.length < 3 && { title: 'Write the name of the case, in 3 characters or more.' }),
    ...(court.length < 2 && { court: 'Write the name of the court.' }),
    ...(!caseNumber && { caseNumber: 'Write the case number.' }),
  };
}

/** The same three questions in the case form and inside the form for a hearing. */
export function CaseFields({ value, onChange, errors }: { value: CaseInput; onChange: (change: Partial<CaseInput>) => void; errors: Record<string, string> }) {
  return (
    <>
      <Field label="Case name" error={errors.title} hint="For example “Yasmin v. Hossain”.">{(props) => <Input {...props} maxLength={160} value={value.title} onChange={(event) => onChange({ title: event.target.value })} />}</Field>
      <Field label="Court" error={errors.court}>{(props) => <Input {...props} maxLength={160} value={value.court} onChange={(event) => onChange({ court: event.target.value })} />}</Field>
      <Field label="Case number" error={errors.caseNumber} hint="As the court writes it.">{(props) => <Input {...props} maxLength={80} value={value.caseNumber} onChange={(event) => onChange({ caseNumber: event.target.value })} />}</Field>
    </>
  );
}
