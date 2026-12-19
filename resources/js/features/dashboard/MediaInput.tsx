import { useState, type FormEvent } from 'react';
import { router } from '@inertiajs/react';
import { Check, Film, Image, Upload } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import type { PortfolioMedia, PortfolioProps } from '../../types/academic';
import WorkspaceSearch from './WorkspaceSearch';

const mediaPath = (id: string) => '/portfolio-media/' + id;

export default function MediaInput({
  name,
  label,
  value,
  kind,
  items,
  allowUpload,
}: {
  name: string;
  label: string;
  value?: string;
  kind: PortfolioMedia['kind'];
  items: PortfolioMedia[];
  allowUpload: boolean;
}) {
  const [selected, setSelected] = useState(value ?? '');
  const [candidate, setCandidate] = useState('');
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [section, setSection] = useState<'library' | 'upload'>('library');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const selectedItem = items.find((item) => mediaPath(item.id) === selected);
  const Icon = kind === 'image' ? Image : Film;
  const matches = items.filter(
    (item) =>
      item.kind === kind &&
      item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function choose(path: string) {
    setSelected(path);
    setOpen(false);
  }

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    setError('');
    setUploading(true);
    const data = new FormData(event.currentTarget);
    data.set('kind', kind);
    router.post('/workspace/media', data, {
      preserveState: true,
      preserveScroll: true,
      onSuccess: (page) => {
        const mediaId = (page.props as unknown as PortfolioProps).workspace
          ?.uploadedMediaId;
        if (mediaId) {
          choose(mediaPath(mediaId));
        } else {
          setError(
            'The uploaded file could not be selected. Try choosing it from the library.',
          );
        }
      },
      onError: (errors) => setError(Object.values(errors).flat().join(' ')),
      onFinish: () => setUploading(false),
    });
  }

  return (
    <div className="media-field" role="group" aria-label={label}>
      <span className="media-field-label">{label}</span>
      <input type="hidden" name={name} value={selected} />
      {selected && (
        <div className="media-field-selection">
          {kind === 'image' ? (
            <img src={selected} alt="" />
          ) : (
            <Film size={24} aria-hidden="true" />
          )}
          <span>{selectedItem?.label ?? selected.split('/').at(-1)}</span>
        </div>
      )}
      <div className="media-field-actions">
        <Button
          type="button"
          className="media-field-trigger"
          variant="outline"
          onClick={() => {
            setCandidate(selected);
            setQuery('');
            setError('');
            setSection('library');
            setOpen(true);
          }}
        >
          <Icon size={16} aria-hidden="true" /> {selected ? 'Change' : 'Choose'}{' '}
          {kind}
        </Button>
        {selected && (
          <Button
            type="button"
            size="small"
            variant="ghost"
            onClick={() => choose('')}
          >
            Remove {kind}
          </Button>
        )}
      </div>
      <Dialog
        open={open}
        onOpenChange={(next) => !uploading && setOpen(next)}
        title={'Choose ' + kind}
        description={'Select a file for ' + label.toLowerCase() + '.'}
        variant="media-picker"
      >
        {allowUpload && (
          <div
            className="media-picker-options"
            role="group"
            aria-label="Media source"
          >
            <Button
              type="button"
              size="small"
              variant={section === 'library' ? 'default' : 'outline'}
              disabled={uploading}
              aria-pressed={section === 'library'}
              onClick={() => setSection('library')}
            >
              Media Library
            </Button>
            <Button
              type="button"
              size="small"
              variant={section === 'upload' ? 'default' : 'outline'}
              disabled={uploading}
              aria-pressed={section === 'upload'}
              onClick={() => setSection('upload')}
            >
              <Upload size={16} aria-hidden="true" /> Upload file
            </Button>
          </div>
        )}
        {section === 'library' ? (
          <>
            <WorkspaceSearch
              label={'Search ' + kind + 's'}
              value={query}
              onChange={setQuery}
            />
            {matches.length ? (
              <div className="media-picker-grid">
                {matches.map((item) => {
                  const path = mediaPath(item.id);
                  return (
                    <button
                      className="media-picker-tile"
                      key={item.id}
                      type="button"
                      aria-pressed={candidate === path}
                      onClick={() => setCandidate(path)}
                      onDoubleClick={() => choose(path)}
                    >
                      <span className="media-picker-thumbnail">
                        {kind === 'image' ? (
                          <img src={path} alt="" loading="lazy" />
                        ) : (
                          <Film size={28} aria-hidden="true" />
                        )}
                        {candidate === path && (
                          <Check
                            className="media-picker-check"
                            size={20}
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <strong>{item.label}</strong>
                      <small>{Math.ceil(item.bytes / 1024)} KB</small>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="muted">No matching {kind}s.</p>
            )}
            <details className="media-picker-local">
              <summary>Use a local file path</summary>
              <label>
                File path
                <input
                  value={candidate}
                  onChange={(event) => setCandidate(event.target.value)}
                  placeholder={
                    kind === 'image'
                      ? '/images/filename.jpg'
                      : '/videos/filename.mp4'
                  }
                />
              </label>
            </details>
            <div className="media-picker-footer">
              <Button
                type="button"
                disabled={!candidate.trim()}
                onClick={() => choose(candidate.trim())}
              >
                Use this {kind}
              </Button>
            </div>
          </>
        ) : (
          <form className="media-picker-upload" onSubmit={upload}>
            <label>
              Media label
              <input name="label" required maxLength={150} />
            </label>
            <label>
              File (up to 20 MB)
              <input
                name="file"
                type="file"
                required
                accept={
                  kind === 'image'
                    ? 'image/jpeg,image/png,image/webp'
                    : 'video/mp4,video/webm'
                }
              />
            </label>
            <p className="muted">Uploaded files are publicly accessible.</p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={uploading}>
              {uploading ? 'Uploading…' : 'Upload and use file'}
            </Button>
          </form>
        )}
      </Dialog>
    </div>
  );
}
