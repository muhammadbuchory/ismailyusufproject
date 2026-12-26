import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, it, expect } from 'vitest';
const { post } = vi.hoisted(() => ({
  post: vi.fn((_url, _data, { onSuccess, onFinish }) => {
    onSuccess({ props: { contactSent: true } });
    onFinish();
  }),
}));
vi.mock('@inertiajs/react', () => ({
  router: { post },
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));
import Contact from '../features/contact/Contact';
import type { AcademicProfile } from '../types/academic';
it('validates an empty message and confirms a valid server response', async () => {
  const user = userEvent.setup();
  render(
    <Contact
      profile={
        {
          email: 'academic@example.org',
          office: 'Fictional office',
        } as AcademicProfile
      }
    />,
  );
  const subject = screen.getByLabelText(/Subject/);
  const message = screen.getByLabelText(/Your message/);
  fireEvent.change(subject, { target: { value: 'A'.repeat(181) } });
  fireEvent.change(message, {
    target: { value: 'a'.repeat(4999) + '\u{1F600}!' },
  });
  expect(subject).toHaveValue('A'.repeat(180));
  expect(message).toHaveValue('a'.repeat(4999) + '\u{1F600}');
  expect(screen.getByText('180 / 180 characters')).toBeVisible();
  expect(screen.getByText('5000 / 5000 characters')).toBeVisible();
  await user.clear(subject);
  await user.clear(message);
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(screen.getByText('Please enter your full name.')).toBeVisible();
  await user.type(screen.getByLabelText(/Full name/), 'Example Researcher');
  await user.type(
    screen.getByLabelText(/Email address/),
    'researcher@example.org',
  );
  await user.type(screen.getByLabelText(/Subject/), 'Research partnership');
  await user.type(
    screen.getByLabelText(/Your message/),
    'I would like to discuss a demonstration collaboration.',
  );
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(screen.getByText('Thank you for reaching out.')).toBeVisible();
  expect(screen.getByText('Your message was successfully sent.')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    '/contact',
    expect.objectContaining({ email: 'researcher@example.org', consent: true }),
    expect.any(Object),
  );
});
