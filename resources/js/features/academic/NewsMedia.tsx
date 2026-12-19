import { Play } from 'lucide-react';
import type { AcademicRecord } from '../../types/academic';

export default function NewsMedia({ records }: { records: AcademicRecord[] }) {
  const featuredVideo = records.find((record) => record.video);
  if (!featuredVideo) return null;

  return (
    <section className="news-media video-preview" aria-label="Featured video">
      <Play size={30} aria-hidden="true" />
      <h3>{featuredVideo.title}</h3>
      <video src={featuredVideo.video} controls preload="none" />
    </section>
  );
}
