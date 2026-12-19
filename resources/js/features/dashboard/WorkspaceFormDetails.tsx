import type { ReactNode } from 'react';
import { useWorkspaceForm } from './useWorkspaceForm';

export default function WorkspaceFormDetails({
  form,
  label,
  children,
  id,
  className,
}: {
  form: string;
  label: string;
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  const { activeForm, openForm } = useWorkspaceForm();
  const open = activeForm === form;

  return (
    <details id={id} className={className} open={open}>
      <summary
        onClick={(event) => {
          event.preventDefault();
          openForm(open ? null : form, open);
        }}
      >
        {label}
      </summary>
      {children}
    </details>
  );
}
