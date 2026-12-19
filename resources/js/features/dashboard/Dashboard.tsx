import { socialProfiles } from '../../lib/socialProfiles';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, router } from '@inertiajs/react';
import {
  Menu,
  ArrowUp,
  ArrowDown,
  LayoutDashboard,
  BookOpen,
  Newspaper,
  GraduationCap,
  UserRound,
  PencilLine,
  ClipboardCheck,
  Clock,
  CircleCheck,
  CircleX,
  FolderOpen,
  LibraryBig,
  ListOrdered,
  Eye,
  KeyRound,
  Mail,
  MessagesSquare,
  Image,
  Users,
  Settings,
  ChartNoAxesColumn,
  LogOut,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Plus,
  X,
} from 'lucide-react';
import type {
  PortfolioMedia,
  PortfolioProps,
  Submission,
  SubmissionStatus,
} from '../../types/academic';
import { Badge, Stats } from '../../components/shared';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import SubmissionForm from './SubmissionForm';
import SubmissionMediaPreview from './SubmissionMediaPreview';
import WorkspaceTable from './WorkspaceTable';
import WorkspaceSearch from './WorkspaceSearch';
import MediaInput from './MediaInput';
import RoleManagement from './RoleManagement';
import WorkspaceFormDetails from './WorkspaceFormDetails';
import { useWorkspaceForm } from './useWorkspaceForm';

const submissionTabs: Record<string, SubmissionStatus | undefined> = {
  'Content Submission': 'Draft',
  'Submission Review': undefined,
  'Pending Verification': 'Pending Review',
  'Approved Records': 'Approved',
  'Rejected Records': 'Rejected',
  'Document Evidence': undefined,
};
const navigation = [
  {
    label: 'Overview',
    items: [
      { name: 'Overview', icon: LayoutDashboard },
      { name: 'Academic Statistics', icon: ChartNoAxesColumn },
    ],
  },
  {
    label: 'Academic content',
    items: [
      { name: 'Academic Profile', icon: UserRound },
      { name: 'Academic Modules', icon: BookOpen },
      { name: 'News', icon: Newspaper },
      { name: 'Published Content', icon: LibraryBig },
      { name: 'Data Ordering', icon: ListOrdered },
    ],
  },
  {
    label: 'Editorial workflow',
    items: [
      { name: 'Content Submission', icon: PencilLine },
      { name: 'Submission Review', icon: ClipboardCheck },
      { name: 'Pending Verification', icon: Clock },
      { name: 'Approved Records', icon: CircleCheck },
      { name: 'Rejected Records', icon: CircleX },
      { name: 'Document Evidence', icon: FolderOpen },
    ],
  },
  {
    label: 'Publishing & access',
    items: [
      { name: 'CV Visibility', icon: Eye },
      { name: 'Credential Code', icon: KeyRound },
      { name: 'Testimonials', icon: MessagesSquare },
      { name: 'Messages', icon: Mail },
      { name: 'Media Library', icon: Image },
    ],
  },
  {
    label: 'Administration',
    items: [
      { name: 'User Management', icon: Users },
      { name: 'Role Management', icon: KeyRound },
      { name: 'Interface Settings', icon: Settings },
    ],
  },
];
const workflowCards = [
  { label: 'Draft', panel: 'Content Submission', icon: PencilLine },
  { label: 'Pending Review', panel: 'Pending Verification', icon: Clock },
  { label: 'Approved', panel: 'Approved Records', icon: CircleCheck },
  { label: 'Rejected', panel: 'Rejected Records', icon: CircleX },
] as const;
const profileFields = {
  name: 'Display name',
  brandName: 'Brand name',
  initials: 'Initials',
  role: 'Professional role',
  institution: 'Institution',
  country: 'Country',
  email: 'Public email',
  office: 'Office',
  statement: 'Statement',
  bio: 'Biography',
  notice: 'Public notice',
  portrait: 'Portrait image',
} as const;

function panelSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export default function Dashboard(p: PortfolioProps) {
  const [nav, setNav] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const [busy, setBusy] = useState(false);
  const { activeForm, openForm } = useWorkspaceForm();
  const [previewImage, setPreviewImage] = useState<PortfolioMedia | null>(null);
  const [review, setReview] = useState<Submission | null>(null);
  const [action, setAction] = useState<{
    path: string;
    label: string;
    status?: SubmissionStatus | 'Cancelled';
    remove?: boolean;
  } | null>(null);
  const [feedback, setFeedback] = useState('');
  const workspace = p.workspace;
  if (!workspace) return null;
  const imageGallery = workspace.media.filter((item) => item.kind === 'image');
  const previewIndex = imageGallery.findIndex(
    (item) => item.id === previewImage?.id,
  );

  function moveImage(direction: -1 | 1) {
    if (previewIndex < 0 || imageGallery.length < 2) return;
    const next =
      (previewIndex + direction + imageGallery.length) % imageGallery.length;
    setPreviewImage(imageGallery[next]);
  }

  const can = (action: string) => workspace.allowedActions.includes(action);
  const hasPanel = (name: string) =>
    workspace.allowedPanels.includes(panelSlug(name));
  const canCreate = can('draft.create') && Object.keys(p.catalog).length > 0;
  const groups = navigation
    .map(({ label, items }) => ({
      label,
      items: items.filter((item) => hasPanel(item.name)),
    }))
    .filter((group) => group.items.length > 0);
  const tab =
    navigation
      .flatMap(({ items }) => items)
      .find(({ name }) => panelSlug(name) === workspace.panel)?.name ??
    'Overview';
  const records = workspace.submissions;
  const selectedModule = workspace.selectedModule;
  const editId = activeForm?.startsWith('edit-draft:')
    ? activeForm.slice('edit-draft:'.length)
    : null;
  const editing =
    editId && can('draft.edit')
      ? records.find(
          (record) =>
            record.id === editId &&
            record.owned &&
            record.status === 'Draft' &&
            (!selectedModule || selectedModule === record.module),
        )
      : undefined;
  const newModule = activeForm?.startsWith('new-draft:')
    ? activeForm.slice('new-draft:'.length)
    : '';
  const isNew =
    canCreate &&
    !!newModule &&
    Object.hasOwn(p.catalog, newModule) &&
    (selectedModule
      ? newModule === selectedModule
      : tab === 'Content Submission');
  const module = editing?.module ?? newModule;
  const academicModules = Object.entries(p.catalog).filter(
    ([slug]) => slug !== 'news',
  );
  const selectedCatalog = selectedModule ? p.catalog[selectedModule] : null;
  const pageTitle = selectedCatalog?.title ?? tab;
  const activeGroup = groups.find((group) =>
    group.items.some((item) => item.name === tab),
  )?.label;
  const matches = (content: string) =>
    content.toLowerCase().includes(query.trim().toLowerCase());
  const listing = records.filter(
    (record) =>
      (!selectedModule || record.module === selectedModule) &&
      (!submissionTabs[tab] || record.status === submissionTabs[tab]) &&
      (tab !== 'Document Evidence' || record.evidence) &&
      matches(record.title + ' ' + record.category),
  );
  const published = workspace.published.filter(
    (record) =>
      (!selectedModule || record.module === selectedModule) &&
      matches(
        record.title +
          ' ' +
          record.module +
          ' ' +
          record.category +
          ' ' +
          record.year,
      ),
  );

  function goto(next: string, form?: string) {
    if (!hasPanel(next)) return;
    setNav(false);
    setQuery('');
    setError('');
    setNotice('');
    const path =
      next === 'Overview' ? '/backend' : '/backend/' + panelSlug(next);
    router.get(path, form ? { form } : {});
  }

  function save(
    path: string,
    data: FormData | Parameters<typeof router.post>[1],
    options: { remove?: boolean; onSuccess?: () => void } = {},
  ) {
    setError('');
    setNotice('');
    setBusy(true);
    router.visit(path, {
      method: options.remove ? 'delete' : 'post',
      data,
      preserveScroll: true,
      preserveState: true,
      onError: (errors) => setError(Object.values(errors).flat().join(' ')),
      onSuccess: () => {
        setNotice('Changes saved.');
        options.onSuccess?.();
      },
      onFinish: () => setBusy(false),
    });
  }

  function startDraft(key: string, replace = false) {
    openForm('new-draft:' + key, replace);
  }

  function formValues(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return Object.fromEntries(new FormData(event.currentTarget));
  }

  function ask(
    path: string,
    label: string,
    status?: SubmissionStatus | 'Cancelled',
    remove = false,
  ) {
    setFeedback('');
    setAction({ path, label, status, remove });
  }

  const search = (
    <WorkspaceSearch label="Search records" value={query} onChange={setQuery} />
  );

  function rows(items: Submission[]) {
    return (
      <WorkspaceTable
        key={tab + '-submissions'}
        caption="Submissions"
        headings={[
          'Academic record',
          'Evidence / visibility',
          'Status',
          'Actions',
        ]}
        items={items}
        render={(record) => {
          const path = '/workspace/drafts/' + record.id;
          return (
            <tr key={record.id}>
              <td>
                <strong>{record.title}</strong>
                <small>
                  {record.category} · {record.submittedBy} ·{' '}
                  {record.submittedDate}
                </small>
                {record.feedback && <small>Review: {record.feedback}</small>}
              </td>
              <td>
                {record.evidence ? (
                  can('evidence.download') ? (
                    <a href={path + '/evidence'}>{record.evidence.name}</a>
                  ) : (
                    record.evidence.name
                  )
                ) : record.module === 'news' ? (
                  '—'
                ) : (
                  'No evidence'
                )}
                <br />
                <Badge>{record.visibility}</Badge>
              </td>
              <td>
                <Badge>{record.status}</Badge>
              </td>
              <td>
                <div className="table-actions">
                  <Button
                    size="small"
                    variant="ghost"
                    onClick={() => setReview(record)}
                  >
                    Details
                  </Button>
                  {record.owned && record.status === 'Draft' && (
                    <>
                      {can('draft.edit') && (
                        <Button
                          size="small"
                          variant="outline"
                          onClick={() => openForm('edit-draft:' + record.id)}
                        >
                          Edit
                        </Button>
                      )}
                      {can('draft.discard') && (
                        <Button
                          size="small"
                          variant="ghost"
                          onClick={() =>
                            ask(path, 'Discard draft', undefined, true)
                          }
                        >
                          Discard
                        </Button>
                      )}
                      {can('submission.submit') && (
                        <Button
                          size="small"
                          disabled={
                            record.module !== 'news' &&
                            !record.hasEvidence &&
                            !can('draft.edit')
                          }
                          onClick={() => {
                            if (
                              record.module !== 'news' &&
                              !record.hasEvidence
                            ) {
                              setError('');
                              openForm('edit-draft:' + record.id);
                              return;
                            }
                            ask(
                              path + '/transition',
                              'Submit for review',
                              'Pending Review',
                            );
                          }}
                        >
                          {record.module === 'news' || record.hasEvidence
                            ? 'Submit'
                            : 'Attach evidence'}
                        </Button>
                      )}
                    </>
                  )}
                  {record.status === 'Pending Review' && (
                    <>
                      {can('submission.cancel') && (
                        <Button
                          size="small"
                          variant="outline"
                          onClick={() =>
                            ask(
                              path + '/transition',
                              'Return submission to draft',
                              'Cancelled',
                            )
                          }
                        >
                          Cancel submission
                        </Button>
                      )}
                      {can('submission.approve') && (
                        <Button
                          size="small"
                          onClick={() =>
                            ask(
                              path + '/transition',
                              'Approve and publish',
                              'Approved',
                            )
                          }
                        >
                          Approve
                        </Button>
                      )}
                      {can('submission.reject') && (
                        <Button
                          size="small"
                          variant="outline"
                          onClick={() =>
                            ask(
                              path + '/transition',
                              'Reject submission',
                              'Rejected',
                            )
                          }
                        >
                          Reject
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </td>
            </tr>
          );
        }}
      />
    );
  }

  const navigationItems = groups.map(({ label, items }) => (
    <section className="workspace-nav-group" key={label} aria-label={label}>
      <p>{label}</p>
      {items.map(({ name, icon: Icon }) => (
        <button
          type="button"
          className={tab === name ? 'active' : ''}
          aria-current={tab === name ? 'page' : undefined}
          key={name}
          onClick={() => goto(name)}
        >
          <Icon size={16} aria-hidden="true" />
          {name}
        </button>
      ))}
    </section>
  ));

  return (
    <div className="dashboard-shell workspace-shell">
      <a className="skip-link" href="#workspace-main">
        Skip to workspace
      </a>
      <aside className="dashboard-sidebar">
        <Link className="workspace-brand" href="/backend">
          <span className="workspace-brand-mark">
            <GraduationCap size={22} aria-hidden="true" />
          </span>
          <span>
            <strong>Academic Workspace</strong>
            <small>{p.profile.brandName}</small>
          </span>
        </Link>
        <nav className="workspace-nav" aria-label="Workspace">
          {navigationItems}
        </nav>
        <div className="workspace-sidebar-account">
          <span className="workspace-avatar" aria-hidden="true">
            {workspace.user.name.charAt(0).toUpperCase()}
          </span>
          <span>
            <strong>{workspace.user.name}</strong>
            <small>{workspace.user.role}</small>
          </span>
          <button
            type="button"
            className="workspace-signout"
            aria-label="Sign out"
            onClick={() => router.post('/logout')}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="dashboard-body">
        <header className="dashboard-header workspace-header">
          <Button
            className="workspace-menu"
            type="button"
            variant="ghost"
            onClick={() => setNav(true)}
            aria-label="Workspace menu"
          >
            <Menu size={18} />
            <span>Workspace menu</span>
          </Button>
          <nav className="workspace-breadcrumb" aria-label="Breadcrumb">
            <Link href="/backend">Workspace</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{pageTitle}</span>
          </nav>
          <div className="workspace-account-actions">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="workspace-public-link"
            >
              Public site <ArrowUpRight size={15} aria-hidden="true" />
            </a>
            <div className="workspace-header-account">
              <span className="workspace-avatar" aria-hidden="true">
                {workspace.user.name.charAt(0).toUpperCase()}
              </span>
              <span>
                <strong>{workspace.user.name}</strong>
                <small>{workspace.user.role}</small>
              </span>
            </div>
            <button
              className="workspace-signout workspace-signout-mobile"
              type="button"
              aria-label="Sign out"
              onClick={() => router.post('/logout')}
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main id="workspace-main" className="workspace-content">
          <div className="workspace-page-heading">
            <div>
              <span className="workspace-kicker">{activeGroup}</span>
              <h1>{pageTitle}</h1>
              {tab === 'Overview' && (
                <p>
                  Track academic submissions and published portfolio content.
                </p>
              )}
              {selectedCatalog?.subtitle && <p>{selectedCatalog.subtitle}</p>}
            </div>
            {tab === 'Overview' && (
              <div className="inline-tags">
                <Button
                  variant="outline"
                  disabled={!hasPanel('Academic Modules')}
                  onClick={() => goto('Academic Modules')}
                >
                  <BookOpen size={16} /> Browse modules
                </Button>
                <Button
                  disabled={!canCreate || !hasPanel('Content Submission')}
                  onClick={() => {
                    goto(
                      'Content Submission',
                      'new-draft:' + Object.keys(p.catalog)[0],
                    );
                  }}
                >
                  <Plus size={16} /> New draft
                </Button>
              </div>
            )}
          </div>
          {error && !action && (
            <div className="workspace-feedback workspace-feedback-error">
              <CircleX size={19} aria-hidden="true" />
              <p role="alert">{error}</p>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setError('')}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
          )}
          {notice && (
            <div className="workspace-feedback workspace-feedback-success">
              <CircleCheck size={19} aria-hidden="true" />
              <p role="status">{notice}</p>
              <button
                type="button"
                aria-label="Dismiss success message"
                onClick={() => setNotice('')}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
          )}
          {tab === 'Overview' && (
            <>
              <section
                className="workspace-summary"
                aria-labelledby="workspace-summary-title"
              >
                <h2 id="workspace-summary-title">Workspace summary</h2>
                <div className="workspace-metrics">
                  {workflowCards.map(({ label, panel, icon: Icon }) => (
                    <button
                      type="button"
                      className="workspace-metric"
                      key={label}
                      disabled={!hasPanel(panel)}
                      onClick={() => goto(panel)}
                    >
                      <span>{label}</span>
                      <span className="workspace-metric-icon">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <strong>
                        {
                          records.filter((record) => record.status === label)
                            .length
                        }
                      </strong>
                      <small>Submissions</small>
                    </button>
                  ))}
                  {p.statistics.map(({ label, value, note }) => (
                    <button
                      type="button"
                      className="workspace-metric"
                      key={label}
                      onClick={() => goto('Academic Statistics')}
                    >
                      <span>{label}</span>
                      <span className="workspace-metric-icon">
                        <GraduationCap size={18} aria-hidden="true" />
                      </span>
                      <strong>{value}</strong>
                      <small>{note}</small>
                    </button>
                  ))}
                </div>
              </section>
              <div className="workspace-overview-grid">
                <section className="workspace-panel">
                  <div className="workspace-panel-heading">
                    <h2>Recent submissions</h2>
                    <button
                      className="text-link"
                      type="button"
                      disabled={!hasPanel('Submission Review')}
                      onClick={() => goto('Submission Review')}
                    >
                      View all
                    </button>
                  </div>
                  {rows(records.slice(0, 5))}
                </section>
                <section className="workspace-panel">
                  <div className="workspace-panel-heading">
                    <h2>Portfolio</h2>
                  </div>
                  <ul className="workspace-overview-links">
                    <li>
                      <button
                        type="button"
                        disabled={!hasPanel('Academic Modules')}
                        onClick={() => goto('Academic Modules')}
                      >
                        <BookOpen size={17} />
                        <span>Academic modules</span>
                        <strong>{academicModules.length}</strong>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        disabled={!hasPanel('Academic Profile')}
                        onClick={() => goto('Academic Profile')}
                      >
                        <UserRound size={17} />
                        <span>Academic profile</span>
                        <ChevronRight size={15} />
                      </button>
                    </li>
                    <li>
                      <Link href="/cv">
                        <Eye size={17} />
                        <span>Public CV</span>
                        <ArrowUpRight size={15} />
                      </Link>
                    </li>
                    {hasPanel('Messages') && (
                      <li>
                        <button type="button" onClick={() => goto('Messages')}>
                          <MessagesSquare size={17} />
                          <span>Unread messages</span>
                          <strong>
                            {
                              workspace.messages.filter(
                                (message) => !message.read_at,
                              ).length
                            }
                          </strong>
                        </button>
                      </li>
                    )}
                  </ul>
                </section>
              </div>
            </>
          )}
          {tab === 'Academic Modules' && !selectedModule && (
            <section className="workspace-panel">
              <WorkspaceTable
                caption="Academic modules"
                headings={['Module', 'Description', 'Submissions', 'Actions']}
                items={academicModules}
                searchText={([, module]) =>
                  module.title + ' ' + module.subtitle
                }
                render={([slug, module]) => (
                  <tr key={slug}>
                    <td>{module.title}</td>
                    <td>{module.subtitle}</td>
                    <td>
                      {records.filter((item) => item.module === slug).length}
                    </td>
                    <td>
                      <Link href={'/backend/academic-modules?module=' + slug}>
                        Manage {module.title}
                      </Link>
                    </td>
                  </tr>
                )}
              />
            </section>
          )}
          {selectedCatalog && selectedModule && (
            <section className="workspace-panel">
              <div className="panel-heading">
                {tab === 'Academic Modules' && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => goto('Academic Modules')}
                  >
                    All academic modules
                  </button>
                )}
                <Link href={'/' + selectedModule}>View public page</Link>
              </div>
              {can('module.edit') && (
                <WorkspaceFormDetails
                  form="module-details"
                  label="Edit page title and description"
                >
                  <form
                    key={selectedModule}
                    onSubmit={(event) =>
                      save(
                        '/workspace/modules/' + selectedModule,
                        formValues(event),
                        { onSuccess: () => openForm(null, true) },
                      )
                    }
                  >
                    <div className="form-grid">
                      <label>
                        Page title
                        <input
                          name="title"
                          defaultValue={selectedCatalog.title}
                          maxLength={150}
                          required
                        />
                      </label>
                      <label>
                        Page description
                        <input
                          name="subtitle"
                          defaultValue={selectedCatalog.subtitle}
                          maxLength={255}
                        />
                      </label>
                    </div>
                    <Button type="submit" disabled={busy}>
                      Save page details
                    </Button>
                  </form>
                </WorkspaceFormDetails>
              )}
            </section>
          )}
          {(Object.hasOwn(submissionTabs, tab) || selectedModule) && (
            <section className="workspace-panel">
              {editing || isNew ? (
                <SubmissionForm
                  key={editing?.id ?? 'new'}
                  initial={editing ?? undefined}
                  module={module}
                  catalog={p.catalog}
                  fields={workspace.moduleFields[module] ?? []}
                  media={workspace.media}
                  allowMediaUpload={can('media.upload')}
                  busy={busy}
                  onModule={
                    selectedModule ? undefined : (key) => startDraft(key, true)
                  }
                  onCancel={() => openForm(null, true)}
                  onSave={(data) =>
                    save(
                      '/workspace/drafts' + (editing ? '/' + editing.id : ''),
                      data,
                      { onSuccess: () => openForm(null, true) },
                    )
                  }
                />
              ) : (
                <>
                  <div className="panel-heading">
                    {search}
                    {canCreate &&
                      (tab === 'Content Submission' || selectedModule) && (
                        <Button
                          onClick={() => {
                            startDraft(
                              selectedModule ?? Object.keys(p.catalog)[0] ?? '',
                            );
                          }}
                        >
                          New draft
                        </Button>
                      )}
                  </div>
                  {rows(listing)}
                </>
              )}
            </section>
          )}
          {(tab === 'Published Content' ||
            tab === 'Data Ordering' ||
            selectedModule) && (
            <section className="workspace-panel">
              <h2>Published records</h2>
              {!selectedModule && search}
              <WorkspaceTable
                key={tab + '-published'}
                caption="Published records"
                headings={['Record', 'Module', 'Year', 'Visibility', 'Actions']}
                items={published}
                render={(record) => {
                  const path = '/workspace/records/' + record.key;
                  const siblings = workspace.published.filter(
                    (item) => item.module === record.module,
                  );
                  const index = siblings.findIndex(
                    (item) => item.key === record.key,
                  );
                  return (
                    <tr key={record.key}>
                      <td>{record.title}</td>
                      <td>{p.catalog[record.module]?.title}</td>
                      <td>{record.year}</td>
                      <td>{record.visibility}</td>
                      <td>
                        <div className="table-actions">
                          {tab === 'Data Ordering' ? (
                            can('record.order') && (
                              <>
                                <Button
                                  variant="outline"
                                  aria-label={'Move up ' + record.title}
                                  disabled={busy || index === 0}
                                  onClick={() =>
                                    save(path + '/order', { direction: -1 })
                                  }
                                >
                                  <ArrowUp size={16} />
                                </Button>
                                <Button
                                  variant="outline"
                                  aria-label={'Move down ' + record.title}
                                  disabled={
                                    busy || index === siblings.length - 1
                                  }
                                  onClick={() =>
                                    save(path + '/order', { direction: 1 })
                                  }
                                >
                                  <ArrowDown size={16} />
                                </Button>
                              </>
                            )
                          ) : (
                            <>
                              {can('record.revise') && (
                                <Button
                                  size="small"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() =>
                                    save(
                                      path + '/revise',
                                      {},
                                      {
                                        onSuccess: () => {
                                          if (
                                            !selectedModule &&
                                            hasPanel('Content Submission')
                                          )
                                            goto('Content Submission');
                                        },
                                      },
                                    )
                                  }
                                >
                                  Create revision
                                </Button>
                              )}
                              {can('record.unpublish') && (
                                <Button
                                  size="small"
                                  variant="ghost"
                                  onClick={() =>
                                    ask(
                                      path,
                                      'Remove from publication',
                                      undefined,
                                      true,
                                    )
                                  }
                                >
                                  Unpublish
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }}
              />
            </section>
          )}
          {tab === 'Academic Profile' && (
            <section className="workspace-panel">
              <form
                onSubmit={(event) => {
                  const values = formValues(event);
                  const split = (key: string) =>
                    String(values[key] ?? '')
                      .split('\n')
                      .map((line) => line.trim())
                      .filter(Boolean);
                  save('/workspace/profile', {
                    ...values,
                    interests: split('interests'),
                    socials: split('socials'),
                    socialLinks: Object.fromEntries(
                      socialProfiles.map(({ key }) => [
                        key,
                        String(values[key] ?? '').trim(),
                      ]),
                    ),
                  });
                }}
              >
                <fieldset disabled={!can('profile.edit') || busy}>
                  <div className="form-grid">
                    {Object.entries(profileFields).map(([key, label]) => {
                      const value =
                        p.profile[key as keyof typeof profileFields];
                      if (key === 'portrait') {
                        return (
                          <MediaInput
                            key={key}
                            name={key}
                            label={label}
                            value={value}
                            kind="image"
                            items={workspace.media}
                            allowUpload={can('media.upload')}
                          />
                        );
                      }
                      return (
                        <label key={key}>
                          {label}
                          {['statement', 'bio', 'notice'].includes(key) ? (
                            <textarea
                              name={key}
                              defaultValue={value}
                              rows={3}
                            />
                          ) : (
                            <input
                              name={key}
                              type={key === 'email' ? 'email' : 'text'}
                              defaultValue={value}
                              required={[
                                'name',
                                'brandName',
                                'initials',
                              ].includes(key)}
                            />
                          )}
                        </label>
                      );
                    })}
                    <label>
                      Interests (one per line)
                      <textarea
                        name="interests"
                        defaultValue={p.profile.interests.join('\n')}
                      />
                    </label>
                    <label>
                      Academic networks (one per line)
                      <textarea
                        name="socials"
                        defaultValue={p.profile.socials.join('\n')}
                      />
                    </label>
                  </div>
                  <h2>Social profile links</h2>
                  <p className="muted">
                    Leave a URL blank to hide its icon from the public header
                    and footer.
                  </p>
                  <div className="form-grid">
                    {socialProfiles.map(({ key, label }) => (
                      <label key={key}>
                        {label}
                        <input
                          type="url"
                          name={key}
                          defaultValue={p.profile.socialLinks?.[key] ?? ''}
                          placeholder="https://"
                          maxLength={1000}
                        />
                      </label>
                    ))}
                  </div>
                  {can('profile.edit') && (
                    <Button type="submit">Save public profile</Button>
                  )}
                </fieldset>
              </form>
            </section>
          )}
          {tab === 'Academic Statistics' && <Stats statistics={p.statistics} />}
          {tab === 'CV Visibility' && (
            <section className="workspace-panel">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  save('/workspace/views', {
                    modes: new FormData(event.currentTarget)
                      .getAll('modes')
                      .map(String),
                  });
                }}
              >
                <p>
                  Public CV is always available. Choose which
                  credential-protected views can be opened.
                </p>
                {['extended', 'private'].map((mode) => (
                  <label className="checkbox-label" key={mode}>
                    <input
                      type="checkbox"
                      name="modes"
                      value={mode}
                      disabled={!can('cv.configure') || busy}
                      defaultChecked={workspace.cvModes.includes(mode)}
                    />{' '}
                    {mode}
                  </label>
                ))}
                <Button type="submit" disabled={busy || !can('cv.configure')}>
                  Save visibility
                </Button>
              </form>
            </section>
          )}
          {tab === 'Credential Code' && (
            <section className="workspace-panel">
              <form
                onSubmit={(event) =>
                  save('/workspace/credentials', formValues(event))
                }
              >
                <div className="form-grid">
                  <label>
                    CV mode
                    <select name="mode">
                      <option value="extended">Extended</option>
                      <option value="private">Private</option>
                    </select>
                  </label>
                  <label>
                    Expires in hours
                    <input
                      name="hours"
                      type="number"
                      min={1}
                      max={168}
                      defaultValue={24}
                      required
                    />
                  </label>
                </div>
                <Button type="submit" disabled={busy || !can('cv.credentials')}>
                  Issue access code
                </Button>
              </form>
              {workspace.issuedCode && (
                <p>
                  Copy this code now:{' '}
                  <output className="credential-output">
                    {workspace.issuedCode}
                  </output>
                </p>
              )}
              <WorkspaceTable
                caption="CV access codes"
                headings={['Mode', 'Expiry (UTC)', 'Status', 'Actions']}
                items={workspace.credentials}
                searchText={(code) => code.mode + ' ' + code.expires_at}
                render={(code) => (
                  <tr key={code.id}>
                    <td>{code.mode}</td>
                    <td>{code.expires_at}</td>
                    <td>
                      {code.revoked_at
                        ? 'Revoked'
                        : code.expired
                          ? 'Expired'
                          : 'Active'}
                    </td>
                    <td>
                      {code.revoked_at || !can('cv.credentials') ? null : (
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            ask(
                              '/workspace/credentials/' + code.id,
                              'Revoke credential',
                              undefined,
                              true,
                            )
                          }
                        >
                          Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                )}
              />
            </section>
          )}
          {tab === 'Testimonials' && (
            <section className="workspace-panel">
              <h2>Testimonials</h2>
              <form
                onSubmit={(event) => {
                  const form = event.currentTarget;
                  save('/workspace/voices', formValues(event), {
                    onSuccess: () => form.reset(),
                  });
                }}
              >
                <div className="form-grid">
                  <label>
                    Name
                    <input name="name" required />
                  </label>
                  <label>
                    Position
                    <input name="position" />
                  </label>
                  <label>
                    Institution
                    <input name="institution" />
                  </label>
                  <label>
                    Quote
                    <textarea name="quote" required />
                  </label>
                  <label>
                    Status
                    <select name="status" defaultValue="published">
                      <option value="published">Published</option>
                      <option value="unpublished">Unpublished</option>
                    </select>
                  </label>
                </div>
                <Button type="submit" disabled={busy || !can('voice.manage')}>
                  Save testimonial
                </Button>
              </form>
              <WorkspaceTable
                caption="Testimonials"
                headings={['Name', 'Institution', 'Quote', 'Status', 'Actions']}
                items={workspace.voices}
                initialItem={(voice) =>
                  activeForm === 'testimonial:' + voice.id
                }
                searchText={(voice) =>
                  voice.name + ' ' + voice.institution + ' ' + voice.quote
                }
                render={(voice) => (
                  <tr key={voice.id}>
                    <td>{voice.name}</td>
                    <td>{voice.institution}</td>
                    <td>{voice.quote}</td>
                    <td>
                      {voice.status === 'unpublished' ? (
                        <Badge>Unpublished</Badge>
                      ) : (
                        <Badge tone="green">Published</Badge>
                      )}
                    </td>
                    <td>
                      <WorkspaceFormDetails
                        form={'testimonial:' + voice.id}
                        label="Edit testimonial"
                      >
                        <form
                          onSubmit={(event) =>
                            save('/workspace/voices', formValues(event), {
                              onSuccess: () => openForm(null, true),
                            })
                          }
                        >
                          <input type="hidden" name="id" value={voice.id} />
                          <div className="form-grid">
                            <label>
                              Name
                              <input
                                name="name"
                                defaultValue={voice.name}
                                required
                              />
                            </label>
                            <label>
                              Position
                              <input
                                name="position"
                                defaultValue={voice.position}
                              />
                            </label>
                            <label>
                              Institution
                              <input
                                name="institution"
                                defaultValue={voice.institution}
                              />
                            </label>
                            <label>
                              Quote
                              <textarea
                                name="quote"
                                defaultValue={voice.quote}
                                required
                              />
                            </label>
                          </div>
                          <Button
                            type="submit"
                            disabled={busy || !can('voice.manage')}
                          >
                            Save testimonial
                          </Button>
                        </form>
                      </WorkspaceFormDetails>
                      <Button
                        variant="outline"
                        disabled={busy || !can('voice.manage')}
                        onClick={() =>
                          save(
                            '/workspace/voices/' +
                              encodeURIComponent(voice.id) +
                              '/status',
                            {
                              status:
                                voice.status === 'unpublished'
                                  ? 'published'
                                  : 'unpublished',
                            },
                          )
                        }
                      >
                        {voice.status === 'unpublished'
                          ? 'Publish'
                          : 'Unpublish'}
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busy || !can('voice.manage')}
                        onClick={() =>
                          ask(
                            '/workspace/voices/' + encodeURIComponent(voice.id),
                            'Remove testimonial',
                            undefined,
                            true,
                          )
                        }
                      >
                        Remove testimonial
                      </Button>
                    </td>
                  </tr>
                )}
              />
            </section>
          )}
          {tab === 'Messages' && (
            <section className="workspace-panel">
              <h2>Contact inbox</h2>
              <WorkspaceTable
                caption="Contact messages"
                headings={['Subject', 'Sender', 'Status', 'Actions']}
                items={workspace.messages}
                searchText={(message) =>
                  message.subject + ' ' + message.name + ' ' + message.email
                }
                render={(message) => (
                  <tr key={message.id}>
                    <td>
                      <details>
                        <summary>{message.subject}</summary>
                        <p style={{ whiteSpace: 'pre-wrap' }}>
                          {message.message}
                        </p>
                      </details>
                    </td>
                    <td>
                      {message.name}{' '}
                      <a href={'mailto:' + message.email}>{message.email}</a>
                    </td>
                    <td>
                      {message.read_at ? (
                        <Badge>Read</Badge>
                      ) : (
                        <Badge>Unread</Badge>
                      )}
                    </td>
                    <td>
                      <Button
                        variant="outline"
                        disabled={busy || !can('message.manage')}
                        onClick={() =>
                          save('/workspace/messages/' + message.id + '/read', {
                            read: !message.read_at,
                          })
                        }
                      >
                        {message.read_at ? 'Mark as unread' : 'Mark as read'}
                      </Button>
                    </td>
                  </tr>
                )}
              />
            </section>
          )}
          {tab === 'Media Library' && (
            <section className="workspace-panel">
              <h2>Upload public media</h2>
              <p>
                Images and videos uploaded here are public. Attach private
                documents to a submission as evidence.
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  save('/workspace/media', new FormData(form), {
                    onSuccess: () => form.reset(),
                  });
                }}
              >
                <div className="form-grid">
                  <label>
                    Media label
                    <input name="label" maxLength={150} required />
                  </label>
                  <label>
                    File (up to 20 MB)
                    <input
                      name="file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                      required
                    />
                  </label>
                </div>
                <Button type="submit" disabled={busy || !can('media.upload')}>
                  Upload media
                </Button>
              </form>
              <WorkspaceTable
                caption="Media"
                headings={['Preview', 'Label', 'Type', 'Size', 'Public URL']}
                items={workspace.media}
                searchText={(item) => item.label + ' ' + item.kind}
                render={(item) => (
                  <tr key={item.id}>
                    <td>
                      {item.kind === 'image' ? (
                        <img
                          className="media-table-thumbnail"
                          src={'/portfolio-media/' + item.id}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <span aria-hidden="true">—</span>
                      )}
                    </td>
                    <td>{item.label}</td>
                    <td>{item.kind}</td>
                    <td>{Math.ceil(item.bytes / 1024)} KB</td>
                    <td>
                      {item.kind === 'image' ? (
                        <div className="inline-tags">
                          <Button
                            type="button"
                            variant="outline"
                            size="small"
                            aria-label={'Preview image: ' + item.label}
                            onClick={() => setPreviewImage(item)}
                          >
                            Preview image
                          </Button>
                          <code>{'/portfolio-media/' + item.id}</code>
                        </div>
                      ) : (
                        <a href={'/portfolio-media/' + item.id}>
                          {'/portfolio-media/' + item.id}
                        </a>
                      )}
                    </td>
                  </tr>
                )}
              />
            </section>
          )}
          {tab === 'Role Management' && workspace.roleSettings && (
            <RoleManagement
              settings={workspace.roleSettings}
              catalog={p.catalog}
              busy={busy}
              onSave={(id, data, onSuccess) =>
                save(
                  '/workspace/roles' + (id ? '/' + id : ''),
                  { ...data },
                  {
                    onSuccess,
                  },
                )
              }
            />
          )}
          {tab === 'User Management' && (
            <section className="workspace-panel">
              <h2>Create account</h2>
              <form
                onSubmit={(event) => {
                  const form = event.currentTarget;
                  save('/workspace/users', formValues(event), {
                    onSuccess: () => form.reset(),
                  });
                }}
              >
                <div className="form-grid">
                  <label>
                    Name
                    <input name="name" required />
                  </label>
                  <label>
                    Username
                    <input
                      name="username"
                      autoComplete="off"
                      minLength={3}
                      maxLength={64}
                      required
                    />
                  </label>
                  <label>
                    Email
                    <input name="email" type="email" required />
                  </label>
                  <label>
                    Role
                    <select name="role" defaultValue="Staff">
                      {workspace.roleOptions.map((role) => (
                        <option key={role}>{role}</option>
                      ))}
                    </select>
                  </label>
                  <PasswordInput
                    label="Initial password"
                    name="password"
                    visibilityLabel="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <PasswordInput
                    label="Confirm password"
                    name="password_confirmation"
                    visibilityLabel="password confirmation"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
                <Button type="submit" disabled={busy}>
                  Create account
                </Button>
              </form>
              <WorkspaceTable
                caption="Accounts"
                headings={['Name', 'Username', 'Email', 'Role', 'Actions']}
                items={workspace.users}
                initialItem={(user) =>
                  activeForm === 'account:' + user.id ||
                  activeForm === 'password:' + user.id
                }
                searchText={(user) =>
                  user.name + ' ' + user.email + ' ' + (user.username ?? '')
                }
                render={(user) => (
                  <tr key={user.id}>
                    <td>{user.name}</td>
                    <td>{user.username ?? '—'}</td>
                    <td>{user.email}</td>
                    <td>{user.role}</td>
                    <td>
                      <WorkspaceFormDetails
                        form={'account:' + user.id}
                        label="Edit account"
                      >
                        <form
                          onSubmit={(event) =>
                            save(
                              '/workspace/users/' + user.id,
                              formValues(event),
                              { onSuccess: () => openForm(null, true) },
                            )
                          }
                        >
                          <label>
                            Name
                            <input
                              name="name"
                              defaultValue={user.name}
                              required
                            />
                          </label>
                          <label>
                            Username
                            <input
                              name="username"
                              defaultValue={user.username ?? ''}
                              required
                            />
                          </label>
                          <label>
                            Email
                            <input
                              name="email"
                              type="email"
                              defaultValue={user.email}
                              required
                            />
                          </label>
                          {user.id === workspace.user.id ? (
                            <label>
                              Role
                              <input
                                name="role"
                                value={user.role}
                                readOnly
                                aria-describedby="own-role-help"
                              />
                              <small id="own-role-help" className="muted">
                                Your own Administrator role is locked to prevent
                                losing access.
                              </small>
                            </label>
                          ) : (
                            <label>
                              Role
                              <select name="role" defaultValue={user.role}>
                                {workspace.roleOptions.map((role) => (
                                  <option key={role}>{role}</option>
                                ))}
                              </select>
                            </label>
                          )}
                          <Button type="submit" disabled={busy}>
                            Save account
                          </Button>
                        </form>
                      </WorkspaceFormDetails>
                      <WorkspaceFormDetails
                        form={'password:' + user.id}
                        label="Reset password"
                      >
                        <form
                          onSubmit={(event) => {
                            const form = event.currentTarget;
                            save(
                              '/workspace/users/' + user.id + '/password',
                              formValues(event),
                              {
                                onSuccess: () => {
                                  form.reset();
                                  openForm(null, true);
                                },
                              },
                            );
                          }}
                        >
                          <PasswordInput
                            label="New password"
                            name="password"
                            visibilityLabel="password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                          />
                          <PasswordInput
                            label="Confirm password"
                            name="password_confirmation"
                            visibilityLabel="password confirmation"
                            autoComplete="new-password"
                            minLength={8}
                            required
                          />
                          <Button type="submit" disabled={busy}>
                            Reset password and sign out sessions
                          </Button>
                        </form>
                      </WorkspaceFormDetails>
                    </td>
                  </tr>
                )}
              />
            </section>
          )}
          {tab === 'Interface Settings' && (
            <section className="workspace-panel">
              <h2>Display preferences</h2>
              <p>
                Light appearance is enabled. Reduced motion follows your
                operating system.
              </p>
              {can('display.configure') && (
                <form
                  onSubmit={(event) =>
                    save('/workspace/preferences', formValues(event))
                  }
                >
                  <label>
                    Academic records per page
                    <select
                      name="directoryPageSize"
                      defaultValue={workspace.directoryPageSize}
                    >
                      {[3, 6, 9, 12].map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button type="submit" disabled={busy}>
                    Save preferences
                  </Button>
                </form>
              )}
            </section>
          )}
        </main>
      </div>
      <Dialog
        open={nav}
        onOpenChange={setNav}
        title="Workspace navigation"
        description="Choose a panel."
      >
        <nav className="workspace-mobile-nav" aria-label="Workspace sections">
          {navigationItems}
        </nav>
      </Dialog>
      <Dialog
        variant="lightbox"
        open={!!previewImage}
        onOpenChange={(open) => !open && setPreviewImage(null)}
        title={previewImage?.label ?? 'Image preview'}
        description="Use the left and right arrow keys to browse images."
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            moveImage(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}
      >
        {previewImage && (
          <figure>
            <img
              src={'/portfolio-media/' + previewImage.id}
              alt={previewImage.label}
            />
            <figcaption aria-live="polite">
              {previewImage.label}
              {imageGallery.length > 1 && (
                <span className="lightbox-position">
                  {previewIndex + 1} / {imageGallery.length}
                </span>
              )}
            </figcaption>
            {imageGallery.length > 1 && (
              <div
                className="lightbox-navigation"
                role="group"
                aria-label="Browse images"
              >
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Previous image"
                  onClick={() => moveImage(-1)}
                >
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Next image"
                  onClick={() => moveImage(1)}
                >
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </div>
            )}
          </figure>
        )}
      </Dialog>
      <Dialog
        open={!!review}
        onOpenChange={(open) => !open && setReview(null)}
        title="Submission details"
        description="Academic record, status, and supporting evidence."
      >
        {review && (
          <>
            <h3>{review.title}</h3>
            {review.content ? (
              <div
                className="news-body"
                dangerouslySetInnerHTML={{ __html: review.content }}
              />
            ) : (
              <p>{review.summary}</p>
            )}
            <Badge>{review.status}</Badge>
            {review.evidence && can('evidence.download') && (
              <p>
                <a href={'/workspace/drafts/' + review.id + '/evidence'}>
                  Download {review.evidence.name}
                </a>
              </p>
            )}
            <dl>
              {workspace.moduleFields[review.module]?.map(
                ({ name, label, type }) => {
                  const value = review[name as keyof Submission];
                  if (type === 'image' || type === 'video') {
                    if (typeof value !== 'string' || !value) return null;
                    return (
                      <div key={name}>
                        <dt>{label}</dt>
                        <dd>
                          <SubmissionMediaPreview
                            key={value}
                            src={value}
                            kind={type}
                            label={label}
                          />
                        </dd>
                      </div>
                    );
                  }
                  return typeof value === 'string' ||
                    typeof value === 'number' ||
                    Array.isArray(value) ? (
                    <div key={name}>
                      <dt>{label}</dt>
                      <dd>{Array.isArray(value) ? value.join(', ') : value}</dd>
                    </div>
                  ) : null;
                },
              )}
            </dl>
            {review.feedback && <p>Review: {review.feedback}</p>}
          </>
        )}
      </Dialog>
      <Dialog
        open={!!action}
        onOpenChange={(open) => !open && setAction(null)}
        title={action?.label ?? 'Confirm action'}
        description="Confirm to save this change."
      >
        {action && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              save(
                action.path,
                action.status ? { status: action.status, feedback } : {},
                {
                  remove: action.remove,
                  onSuccess: () => {
                    setAction(null);
                    if (
                      action.status === 'Pending Review' &&
                      tab === 'Content Submission' &&
                      hasPanel('Pending Verification')
                    ) {
                      goto('Pending Verification');
                    }
                  },
                },
              );
            }}
          >
            {action.status === 'Rejected' && (
              <label>
                Review feedback
                <textarea
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  required
                  maxLength={2000}
                />
              </label>
            )}
            {error && (
              <div className="workspace-feedback workspace-feedback-error">
                <CircleX size={19} aria-hidden="true" />
                <p role="alert">{error}</p>
                <button
                  type="button"
                  aria-label="Dismiss error"
                  onClick={() => setError('')}
                >
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
            )}
            <Button type="submit" disabled={busy}>
              Confirm
            </Button>
          </form>
        )}
      </Dialog>
    </div>
  );
}
