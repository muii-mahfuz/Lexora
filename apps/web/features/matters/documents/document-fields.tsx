import { Field, Input, Select } from '../../../components/ui/field';
import { documentCategories, type DocumentCategory } from '../../../lib/api/documents-api';
import { readTags } from '../../../lib/files';
import { sentence } from '../../../lib/format';

export interface DocumentLabels { category: DocumentCategory | ''; tags: string }

export function checkLabels({ category, tags }: DocumentLabels): Record<string, string> {
  const list = readTags(tags);
  return {
    ...(!category && { category: 'Choose a category.' }),
    ...((list.length > 10 || list.some((tag) => tag.length > 40)) && { tags: 'Use up to 10 tags of up to 40 characters.' }),
  };
}

export function DocumentFields({ value, onChange, errors, disabled }: { value: DocumentLabels; onChange: (change: Partial<DocumentLabels>) => void; errors: Record<string, string>; disabled?: boolean }) {
  return (
    <>
      <Field label="Category" error={errors.category}>{(props) => (
        <Select {...props} disabled={disabled} value={value.category} onChange={(event) => onChange({ category: event.target.value as DocumentCategory })}>
          <option value="">Choose a category</option>
          {documentCategories.map((category) => <option key={category} value={category}>{sentence(category)}</option>)}
        </Select>
      )}</Field>
      <Field label="Tags" optional error={errors.tags} hint="Separate them with commas, for example “land, 2019 deed”.">{(props) => <Input {...props} disabled={disabled} value={value.tags} onChange={(event) => onChange({ tags: event.target.value })} />}</Field>
    </>
  );
}
