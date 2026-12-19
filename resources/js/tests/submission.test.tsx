import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import SubmissionForm from '../features/dashboard/SubmissionForm';

it('sends typed module fields and the selected evidence to Laravel as multipart data', async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  render(
    <SubmissionForm
      module="research"
      catalog={{ research: { title: 'Research' } }}
      fields={[{ name: 'team', label: 'Team (one per line)', type: 'list' }]}
      busy={false}
      onModule={() => {}}
      onSave={save}
      onCancel={() => {}}
    />,
  );
  await user.type(screen.getByLabelText('Category'), 'Applied Research');
  await user.type(screen.getByLabelText('Title'), 'The research title');
  await user.type(
    screen.getByLabelText('Summary'),
    'A sufficiently long research summary.',
  );
  await user.type(
    screen.getByLabelText('Team (one per line)'),
    'Alice{enter}Bob',
  );
  await user.upload(
    screen.getByLabelText(/Supporting evidence/),
    new File(['proof'], 'proof.pdf', { type: 'application/pdf' }),
  );
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  const data: FormData = save.mock.calls[0][0];
  expect(data.get('module')).toBe('research');
  expect(data.getAll('team[]')).toEqual(['Alice', 'Bob']);
  expect(data.get('evidence')).toMatchObject({ name: 'proof.pdf' });
});
