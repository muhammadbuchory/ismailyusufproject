import { router, usePage } from '@inertiajs/react';

export function useWorkspaceForm() {
  const { url } = usePage();
  const current = new URL(url, 'http://localhost');
  const activeForm = current.searchParams.get('form');

  function openForm(form: string | null, replace = false) {
    if (activeForm === form) return;
    const next = new URL(current);
    if (form) next.searchParams.set('form', form);
    else next.searchParams.delete('form');
    next.hash = '';
    const visit = replace
      ? router.replace.bind(router)
      : router.push.bind(router);
    visit({
      url: next.pathname + next.search,
      preserveState: true,
      preserveScroll: true,
    });
  }

  return { activeForm, openForm };
}
