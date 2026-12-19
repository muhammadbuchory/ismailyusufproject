import type { FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import type {
  PortfolioProps,
  RolePermissions,
  WorkspaceRoleSettings,
} from '../../types/academic';
import WorkspaceTable from './WorkspaceTable';
import WorkspaceFormDetails from './WorkspaceFormDetails';
import { useWorkspaceForm } from './useWorkspaceForm';

function RoleForm({
  settings,
  catalog,
  role,
  busy,
  onSave,
}: {
  settings: WorkspaceRoleSettings;
  catalog: PortfolioProps['catalog'];
  role?: WorkspaceRoleSettings['roles'][number];
  busy: boolean;
  onSave: (
    id: number | undefined,
    data: RolePermissions & { name: string },
    onSuccess?: () => void,
  ) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const read = (key: string) => data.getAll(key).map(String);
    onSave(
      role?.id,
      {
        name: String(data.get('name') ?? ''),
        panels: read('panels'),
        modules: read('modules'),
        actions: read('actions'),
      },
      role ? undefined : () => form.reset(),
    );
  }

  const groups = {
    panels: { title: 'Workspace pages', options: settings.panels },
    modules: {
      title: 'Academic modules',
      options: Object.fromEntries(
        Object.entries(catalog).map(([id, module]) => [id, module.title]),
      ),
    },
    actions: { title: 'Allowed actions', options: settings.actions },
  } as const;

  return (
    <form onSubmit={submit} className="role-form">
      {!role && (
        <label>
          Role name
          <input name="name" maxLength={60} required />
        </label>
      )}
      <div className="role-permission-grid">
        {Object.entries(groups).map(([name, group]) => (
          <fieldset key={name}>
            <legend>{group.title}</legend>
            {Object.entries(group.options).map(([key, label]) => (
              <label key={key} className="checkbox-label">
                <input
                  type="checkbox"
                  name={name}
                  value={key}
                  defaultChecked={role?.permissions[
                    name as keyof RolePermissions
                  ].includes(key)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <Button type="submit" disabled={busy}>
        {role ? 'Save permissions' : 'Create role'}
      </Button>
    </form>
  );
}

export default function RoleManagement({
  settings,
  catalog,
  busy,
  onSave,
}: {
  settings: WorkspaceRoleSettings;
  catalog: PortfolioProps['catalog'];
  busy: boolean;
  onSave: Parameters<typeof RoleForm>[0]['onSave'];
}) {
  const { openForm } = useWorkspaceForm();
  return (
    <>
      <section className="workspace-panel">
        <h2>Create role</h2>
        <p className="muted">
          Choose pages and modules, then grant the actions this role can perform
          on them. Assign roles from User Management.
        </p>
        <RoleForm
          settings={settings}
          catalog={catalog}
          busy={busy}
          onSave={onSave}
        />
      </section>
      <section className="workspace-panel">
        <h2>Roles</h2>
        <WorkspaceTable
          caption="Roles"
          headings={['Role', 'Pages', 'Modules', 'Actions', 'Manage']}
          items={settings.roles}
          searchText={(role) => role.name}
          render={(role) => (
            <tr key={role.id}>
              <td>{role.name}</td>
              <td>{role.permissions.panels.length}</td>
              <td>{role.permissions.modules.length}</td>
              <td>{role.permissions.actions.length}</td>
              <td>
                <a
                  href={'#role-' + role.id}
                  onClick={(event) => {
                    event.preventDefault();
                    openForm('role:' + role.id);
                    document
                      .getElementById('role-' + role.id)
                      ?.scrollIntoView();
                  }}
                >
                  Edit {role.name}
                </a>
              </td>
            </tr>
          )}
        />
        <p className="muted">
          Administrator has full access. Overview is the landing page for every
          role.
        </p>
        {settings.roles.map((role) => (
          <WorkspaceFormDetails
            form={'role:' + role.id}
            label={role.name + ' permissions'}
            key={role.id}
            id={'role-' + role.id}
            className="role-permission-details"
          >
            <RoleForm
              settings={settings}
              catalog={catalog}
              role={role}
              busy={busy}
              onSave={(id, data) =>
                onSave(id, data, () => openForm(null, true))
              }
            />
          </WorkspaceFormDetails>
        ))}
      </section>
    </>
  );
}
