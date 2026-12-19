import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EmptyState } from '../../components/shared';
import { Button } from '../../components/ui/button';
import WorkspaceSearch from './WorkspaceSearch';

export default function WorkspaceTable<T>({
  caption,
  headings,
  items,
  searchText,
  initialItem,
  render,
}: {
  caption: string;
  headings: string[];
  items: T[];
  searchText?: (item: T) => string;
  initialItem?: (item: T) => boolean;
  render: (item: T) => ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(10);
  const [page, setPage] = useState(() => {
    const index = initialItem ? items.findIndex(initialItem) : -1;
    return index < 0 ? 1 : Math.floor(index / limit) + 1;
  });
  const rows = searchText
    ? items.filter((item) =>
        searchText(item).toLowerCase().includes(query.trim().toLowerCase()),
      )
    : items;
  const pages = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(page, pages);
  const offset = (current - 1) * limit;
  const end = Math.min(offset + limit, rows.length);
  const firstPage = Math.max(1, Math.min(current - 1, pages - 2));
  const pageNumbers = Array.from(
    new Set([
      1,
      ...Array.from(
        { length: Math.min(pages, 3) },
        (_, index) => firstPage + index,
      ),
      pages,
    ]),
  );

  return (
    <div className="workspace-data-table">
      {searchText && (
        <WorkspaceSearch
          label={'Search ' + caption.toLowerCase()}
          value={query}
          onChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />
      )}
      {!rows.length ? (
        <EmptyState />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <caption className="sr-only">{caption}</caption>
              <thead>
                <tr>
                  {headings.map((heading) => (
                    <th key={heading} scope="col">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{rows.slice(offset, end).map(render)}</tbody>
            </table>
          </div>
          <div className="workspace-table-pagination">
            <span className="workspace-table-range" role="status">
              Showing{' '}
              <strong>
                {offset + 1}–{end}
              </strong>{' '}
              of <strong>{rows.length}</strong>
            </span>
            <div className="workspace-table-pagination-actions">
              <label className="workspace-table-limit">
                <span>Rows per page</span>
                <select
                  value={limit}
                  onChange={(event) => {
                    setLimit(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {[5, 10, 25, 50].map((size) => (
                    <option key={size}>{size}</option>
                  ))}
                </select>
              </label>
              <nav
                className="workspace-table-pages"
                aria-label={caption + ' pagination'}
              >
                <Button
                  variant="outline"
                  size="small"
                  aria-label="Previous page"
                  disabled={current === 1}
                  onClick={() => setPage(current - 1)}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </Button>
                {pageNumbers.map((number, index) => (
                  <span key={number} className="workspace-table-page-number">
                    {index > 0 && number - pageNumbers[index - 1] > 1 && (
                      <span aria-hidden="true">…</span>
                    )}
                    <Button
                      variant={number === current ? 'default' : 'outline'}
                      size="small"
                      aria-current={number === current ? 'page' : undefined}
                      aria-label={'Page ' + number}
                      onClick={() => setPage(number)}
                    >
                      {number}
                    </Button>
                  </span>
                ))}
                <Button
                  variant="outline"
                  size="small"
                  aria-label="Next page"
                  disabled={current === pages}
                  onClick={() => setPage(current + 1)}
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </Button>
              </nav>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
