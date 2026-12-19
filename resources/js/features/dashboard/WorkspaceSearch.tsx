import { Search } from 'lucide-react';

export default function WorkspaceSearch({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="workspace-search">
      <span>{label}</span>
      <span className="search-field">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </span>
    </label>
  );
}
