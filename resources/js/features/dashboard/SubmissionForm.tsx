import { useRef } from 'react';
import type {
  PortfolioMedia,
  RecordField,
  Submission,
} from '../../types/academic';
import MediaInput from './MediaInput';
import NewsEditor from './NewsEditor';
import { Button } from '../../components/ui/button';

export default function SubmissionForm({
  initial,
  module,
  catalog,
  fields,
  media = [],
  allowMediaUpload = false,
  busy,
  onModule,
  onSave,
  onCancel,
}: {
  initial?: Submission;
  module: string;
  catalog: Record<string, { title: string }>;
  fields: RecordField[];
  media?: PortfolioMedia[];
  allowMediaUpload?: boolean;
  busy: boolean;
  onModule?: (module: string) => void;
  onSave: (data: FormData) => void;
  onCancel: () => void;
}) {
  const article = useRef<HTMLDivElement>(null);
  const isNews = module === 'news';

  return (
    <form
      className="submission-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        data.set('module', module);
        if (isNews) data.set('content', article.current?.innerHTML ?? '');
        for (const { name: key, type } of fields) {
          if (type !== 'list') continue;
          const rows = String(data.get(key) ?? '')
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);
          data.delete(key);
          for (const row of rows) data.append(key + '[]', row);
        }
        const input = event.currentTarget.elements.namedItem('evidence');
        if (input instanceof HTMLInputElement && input.files?.[0]) {
          data.set('evidence', input.files[0]);
        } else {
          data.delete('evidence');
        }
        onSave(data);
      }}
    >
      <div className={isNews ? 'news-form-layout' : undefined}>
        <div className="form-grid">
          {onModule && !initial && Object.keys(catalog).length > 1 && (
            <label>
              Academic module
              <select
                value={module}
                onChange={(event) => onModule(event.target.value)}
              >
                {Object.entries(catalog).map(([id, item]) => (
                  <option key={id} value={id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Category
            <input
              name="category"
              required
              maxLength={100}
              defaultValue={initial?.category}
            />
          </label>
          <label>
            Year
            <input
              name="year"
              type="number"
              min={1900}
              max={2100}
              required
              defaultValue={initial?.year ?? new Date().getFullYear()}
            />
          </label>
          <label className="full-width">
            Title
            <input
              name="title"
              required
              minLength={3}
              maxLength={255}
              defaultValue={initial?.title}
            />
          </label>
          {!isNews && (
            <label className="full-width">
              Summary
              <textarea
                name="summary"
                rows={4}
                required
                minLength={10}
                maxLength={6000}
                defaultValue={initial?.summary}
              />
            </label>
          )}
          {fields.map(({ name, label, type }) => {
            const value = initial?.[name as keyof Submission];
            const text = Array.isArray(value)
              ? value.join('\n')
              : typeof value === 'string' || typeof value === 'number'
                ? value
                : '';
            if (type === 'image' || type === 'video') {
              return (
                <MediaInput
                  key={module + name}
                  name={name}
                  label={label}
                  kind={type}
                  value={String(text)}
                  items={media}
                  allowUpload={allowMediaUpload}
                />
              );
            }
            return (
              <label key={module + name}>
                {label}
                {type === 'textarea' || type === 'list' ? (
                  <textarea name={name} rows={3} defaultValue={text} />
                ) : (
                  <input
                    type={type ?? 'text'}
                    name={name}
                    defaultValue={text}
                  />
                )}
              </label>
            );
          })}
          <label>
            Visibility
            <select
              name="visibility"
              defaultValue={initial?.visibility ?? 'public'}
            >
              <option value="public">Public</option>
              <option value="extended">Extended CV</option>
              <option value="private">Private CV</option>
            </select>
          </label>
          {!isNews && (
            <label>
              Supporting evidence
              <input
                name="evidence"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.docx"
              />
              <small>
                {initial?.evidence?.name ??
                  'Attach a PDF, PNG, JPG, or DOCX (up to 10 MB) before submitting for review.'}
              </small>
            </label>
          )}
        </div>
        {isNews && (
          <NewsEditor
            editor={article}
            content={initial?.content}
            summary={initial?.summary}
          />
        )}
      </div>
      <div className="inline-tags">
        <Button type="submit" disabled={busy}>
          Save draft
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
