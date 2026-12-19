import { useState } from 'react';

export default function SubmissionMediaPreview({
  src,
  kind,
  label,
}: {
  src: string;
  kind: 'image' | 'video';
  label: string;
}) {
  const [unavailable, setUnavailable] = useState(false);

  if (unavailable) return <span className="muted">{label} unavailable.</span>;

  return kind === 'image' ? (
    <img
      className="submission-media-preview"
      src={src}
      alt={label + ' preview'}
      onError={() => setUnavailable(true)}
    />
  ) : (
    <video
      className="submission-media-preview"
      src={src}
      aria-label={label + ' preview'}
      controls
      playsInline
      preload="metadata"
      onError={() => setUnavailable(true)}
    />
  );
}
