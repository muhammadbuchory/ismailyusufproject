import { test, expect, type BrowserContext, type Page } from '@playwright/test';

async function signIn(page: Page, role: 'admin' | 'staff') {
  await page.goto('/login');
  await page
    .getByLabel('Username or email')
    .fill(role === 'staff' ? role : role + '@example.test');
  await page
    .getByLabel('Password', { exact: true })
    .fill(process.env.PORTFOLIO_BROWSER_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/backend$/);
}

test('public navigation, filters, details and public CV printing', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Advancing knowledge',
  );
  await page
    .getByRole('link', { name: 'Professional profile', exact: true })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Professional Profile',
  );
  const aboutMenu = page.locator('.nav-dropdown').filter({ hasText: 'About' });
  await expect(aboutMenu).toHaveAttribute('data-active', 'true');
  await aboutMenu.locator('summary').click();
  await expect(
    aboutMenu.getByRole('link', { name: 'Professional profile' }),
  ).toHaveAttribute('aria-current', 'page');
  await page.goto('/publications');
  await page
    .getByRole('textbox', { name: 'Search Publications' })
    .fill('urban');
  await expect(page.locator('.results-info')).toContainText(
    '1 matching record',
  );
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Year', { exact: true }).selectOption('2024');
  await expect(page.locator('.results-info')).toContainText(
    '1 matching record',
  );
  const publicationCard = page.locator('.publication-card').first();
  await publicationCard.getByText('Read abstract & citation').click();
  await expect(publicationCard.locator('details')).toHaveAttribute('open', '');
  await publicationCard.click({ position: { x: 15, y: 15 } });
  await expect(page).toHaveURL(/\/publications\/[^/?]+$/);
  await page.goto('/research');
  const researchCard = page.locator('.academic-card').first();
  await researchCard.getByText('View record details', { exact: true }).click();
  await expect(researchCard.locator('details')).toHaveAttribute('open', '');
  await researchCard.click({ position: { x: 15, y: 15 } });
  await expect(
    page.getByRole('heading', { name: 'Research objectives' }),
  ).toBeVisible();
  await page.goto('/cv?mode=public');
  const mainNav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(
    mainNav.getByRole('link', { name: 'Curriculum Vitae' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    mainNav.getByRole('link', { name: 'Curriculum Vitae' }),
  ).toHaveCSS('border-bottom-color', 'rgb(218, 167, 63)');
  await expect(page.locator('.cv-paper')).not.toContainText(
    'Internal professional development notes',
  );
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.site-header')).toBeHidden();
  await page.pdf({ path: 'test-results/public-cv.pdf', format: 'A4' });
  expect(errors).toEqual([]);
});

test('credential dialog checks access on the server and revocation takes effect', async ({
  page,
  browser,
}) => {
  await signIn(page, 'admin');
  await page
    .getByRole('button', { name: 'Credential Code', exact: true })
    .click();
  await page.getByLabel('CV mode').selectOption('private');
  await page.getByRole('button', { name: 'Issue access code' }).click();
  const output = page.locator('output.credential-output');
  await expect(output).toHaveText(/^[A-Za-z0-9]{40}$/);
  const code = await output.innerText();
  const visitor = await browser.newPage();
  expect((await visitor.goto('/cv?mode=private'))?.status()).toBe(403);
  await visitor.goto('/cv');
  await visitor
    .getByRole('button', { name: 'Private CV', exact: true })
    .click();
  const dialog = visitor.getByRole('dialog');
  await dialog.getByLabel('Access code', { exact: true }).fill('incorrect');
  await dialog.getByRole('button', { name: 'Open private CV' }).click();
  await expect(dialog.getByRole('alert')).toContainText('invalid or expired');
  await dialog.getByLabel('Access code', { exact: true }).fill(code);
  await dialog.getByRole('button', { name: 'Open private CV' }).click();
  await expect(visitor.locator('.cv-paper')).toContainText(
    'Internal professional development notes',
  );
  await page
    .getByRole('button', { name: 'Revoke', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Revoked', { exact: true })).toBeVisible();
  expect((await visitor.reload())?.status()).toBe(403);
  await visitor.close();
});

test('staff uploads and submits a draft then admin publishes it to the public directory', async ({
  page,
  browser,
}) => {
  await page.goto('/backend');
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, 'staff');
  await page
    .getByRole('button', { name: 'Content Submission', exact: true })
    .click();
  await page.getByRole('button', { name: 'New draft' }).click();
  const title = 'Persistent browser publication';
  await page.getByLabel('Academic module').selectOption('publications');
  await expect(page).toHaveURL(/form=new-draft%3Apublications/);
  await page.reload();
  await expect(page.getByLabel('Academic module')).toHaveValue('publications');
  await page.getByLabel('Category').fill('Journal Article');
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Authors').fill('Example Researcher');
  await page
    .getByLabel('Summary', { exact: true })
    .fill('A detailed publication summary for this isolated browser test.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  const row = page.getByRole('row').filter({ hasText: title });
  await expect(row).toContainText('Draft');
  await row.getByRole('button', { name: 'Attach evidence' }).click();
  await page.getByLabel(/Supporting evidence/).setInputFiles({
    name: 'evidence.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\nIsolated test evidence'),
  });
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(
    row.getByRole('button', { name: 'Submit', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(row).toContainText('Draft');
  await row.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(row).toContainText('Pending Review');
  await expect(
    row.getByRole('button', { name: 'Edit', exact: true }),
  ).toHaveCount(0);
  const admin = await browser.newPage();
  await signIn(admin, 'admin');
  await admin
    .getByRole('button', { name: 'Pending Verification', exact: true })
    .click();
  const pending = admin.getByRole('row').filter({ hasText: title });
  const [download] = await Promise.all([
    admin.waitForEvent('download'),
    pending.getByRole('link', { name: 'evidence.pdf' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('evidence.pdf');
  await pending.getByRole('button', { name: 'Approve', exact: true }).click();
  await admin.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(pending).toHaveCount(0);
  await page.goto('/publications');
  await page.getByRole('textbox', { name: 'Search Publications' }).fill(title);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await admin.close();
});

test('publishes and unpublishes testimonials without deleting them', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Submit a testimonial' }).click();
  const form = page.getByRole('dialog', { name: 'Submit a testimonial' });
  await form.getByRole('button', { name: 'Send testimonial' }).click();
  await expect(
    form.getByText('Please enter your name.', { exact: true }),
  ).toBeVisible();
  await expect(
    form.getByText('Please enter your testimonial.', { exact: true }),
  ).toBeVisible();
  await form
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Testimonial visibility sample');
  await form
    .getByRole('textbox', { name: 'Position', exact: true })
    .fill('Lecturer');
  await form
    .getByRole('textbox', { name: 'Institution', exact: true })
    .fill('Example University');
  await form
    .getByRole('textbox', { name: 'Testimonial', exact: true })
    .fill('A testimonial for the public site.');
  await form.getByRole('button', { name: 'Send testimonial' }).click();
  await expect(form.getByRole('status')).toContainText('sent for review');
  await form.getByRole('button', { name: 'Done' }).click();
  await expect(
    page.getByText('A testimonial for the public site.', { exact: true }),
  ).toHaveCount(0);

  await signIn(page, 'admin');
  await page.goto('/backend/testimonials');
  const row = page
    .getByRole('row')
    .filter({ hasText: 'Testimonial visibility sample' });
  await expect(row.getByText('Unpublished', { exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(row.getByText('Published', { exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Unpublish', exact: true }).click();
  await expect(row.getByText('Unpublished', { exact: true })).toBeVisible();
  await page.reload();
  await expect(row.getByText('Unpublished', { exact: true })).toBeVisible();
});

test('contact validation, persistence, and dashboard inbox', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByText('Please enter your full name.')).toBeVisible();
  await page.getByLabel('Full name').fill('Example Researcher');
  await page.getByLabel('Email address').fill('example@example.org');
  await page.getByLabel(/Subject/).fill('Browser integration enquiry');
  await page
    .getByLabel('Your message')
    .fill('I would like to discuss a research collaboration.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Thank you for reaching out.' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toContainText(
    'Your message was successfully sent.',
  );
  await signIn(page, 'admin');
  await page.getByRole('button', { name: 'Messages', exact: true }).click();
  const message = page
    .getByRole('row')
    .filter({ hasText: 'Browser integration enquiry' });
  await message.getByRole('button', { name: 'Mark as read' }).click();
  await expect(message.getByText('Read', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/backend\/messages$/);
  await page
    .getByRole('button', { name: 'Media Library', exact: true })
    .click();
  await expect(page).toHaveURL(/\/backend\/media-library$/);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Media Library',
  );
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Messages');
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Media Library',
  );
  const upload = {
    name: 'preview.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=',
      'base64',
    ),
  };
  for (const label of ['Preview sample', 'Second preview']) {
    await page.getByLabel('Media label').fill(label);
    await page.getByLabel('File (up to 20 MB)').setInputFiles(upload);
    await page.getByRole('button', { name: 'Upload media' }).click();
    await expect(
      page.getByRole('button', { name: 'Preview image: ' + label }),
    ).toBeVisible();
  }
  const preview = page.getByRole('button', {
    name: 'Preview image: Preview sample',
  });
  await preview.click();
  const dialog = page.getByRole('dialog', { name: 'Preview sample' });
  const image = dialog.getByRole('img', { name: 'Preview sample' });
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((element) => (element as HTMLImageElement).naturalWidth),
    )
    .toBe(1);
  await dialog.getByRole('button', { name: 'Next image' }).click();
  await expect(
    page.getByRole('dialog').getByRole('img', { name: 'Second preview' }),
  ).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(image).toBeVisible();
  await expect(page).toHaveURL(/\/backend\/media-library$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(preview).toBeFocused();
  await page
    .getByRole('button', { name: 'Academic Profile', exact: true })
    .click();
  const portrait = page.getByRole('group', { name: 'Portrait image' });
  await portrait.getByRole('button', { name: 'Change image' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose image' });
  await picker.getByRole('searchbox', { name: 'Search images' }).fill('Second');
  const imageTile = picker.getByRole('button', { name: /Second preview/ });
  await imageTile.click();
  await expect(imageTile).toHaveAttribute('aria-pressed', 'true');
  await imageTile.dblclick();
  await expect(picker).toBeHidden();
  await expect(portrait.getByText('Second preview')).toBeVisible();
  await page.getByLabel('Display name').fill('Unsaved profile change');
  await portrait.getByRole('button', { name: 'Change image' }).click();
  await picker.getByRole('button', { name: 'Upload file' }).click();
  await picker.getByLabel('Media label').fill('Uploaded portrait');
  await picker.getByLabel('File (up to 20 MB)').setInputFiles(upload);
  await picker.getByRole('button', { name: 'Upload and use file' }).click();
  await expect(picker).toBeHidden();
  await expect(portrait.getByText('Uploaded portrait')).toBeVisible();
  await expect(page.getByLabel('Display name')).toHaveValue(
    'Unsaved profile change',
  );
  await page.getByRole('button', { name: 'Save public profile' }).click();
  const confirmation = page.getByText('Changes saved.', { exact: true });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toBeHidden({ timeout: 7000 });
  await page.getByLabel('Display name').fill('   ');
  await page.getByRole('button', { name: 'Save public profile' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss error' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
  await page.reload();
  await expect(portrait.getByText('Uploaded portrait')).toBeVisible();
});

test('module index search and a certification form feed its public directory', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page, 'admin');
  await page
    .getByRole('button', { name: 'Academic Modules', exact: true })
    .click();
  const pagination = page.getByRole('navigation', {
    name: 'Academic modules pagination',
  });
  await expect(page.getByRole('status')).toHaveText('Showing 1–10 of 17');
  await pagination.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('status')).toHaveText('Showing 11–17 of 17');
  await expect(
    pagination.getByRole('button', { name: 'Page 2' }),
  ).toHaveAttribute('aria-current', 'page');
  await page.getByLabel('Rows per page').selectOption('25');
  await expect(page.getByRole('status')).toHaveText('Showing 1–17 of 17');
  await expect(
    pagination.getByRole('button', { name: 'Next page' }),
  ).toBeDisabled();
  await page
    .getByRole('searchbox', { name: 'Search academic modules' })
    .fill('certification');
  await page
    .getByRole('link', { name: 'Manage Professional Certifications' })
    .click();
  await expect(page).toHaveURL(/module=certifications/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Professional Certifications',
  );
  await page.getByRole('button', { name: 'New draft' }).click();
  await page
    .getByRole('textbox', { name: 'Category', exact: true })
    .fill('Certification');
  await page
    .getByRole('textbox', { name: 'Title', exact: true })
    .fill('Browser certification');
  await page
    .getByRole('textbox', { name: 'Summary', exact: true })
    .fill('Certification persisted through its own module form.');
  await page.getByLabel('Reference number').fill('BROWSER-001');
  await page.getByLabel(/Supporting evidence/).setInputFiles({
    name: 'evidence.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\nBrowser evidence'),
  });
  await page.getByRole('button', { name: 'Save draft' }).click();
  const submission = page
    .getByRole('table', { name: 'Submissions' })
    .getByRole('row')
    .filter({ hasText: 'Browser certification' });
  await submission.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await submission
    .getByRole('button', { name: 'Approve', exact: true })
    .click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(
    page.getByRole('table', { name: 'Published records' }),
  ).toContainText('Browser certification');
  await page.getByRole('link', { name: 'View public page' }).click();
  await expect(
    page.getByRole('heading', { name: 'Browser certification', exact: true }),
  ).toBeVisible();
});

test.describe('responsive views', () => {
  let staffCookies: Awaited<ReturnType<BrowserContext['cookies']>>;
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage();
    await signIn(page, 'staff');
    staffCookies = await page.context().cookies();
    await page.close();
  });

  for (const width of [375, 768, 1024, 1440, 1920]) {
    test('responsive portfolio at ' + width, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.context().addCookies(staffCookies);
      for (const route of ['/backend', '/', '/profile', '/publications']) {
        await page.goto(route);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBeTruthy();
      }
    });
  }
});

test('mobile navigation, keyboard focus, and academic media', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  const trigger = page.getByRole('button', { name: 'Open navigation' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page
    .getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: 'Education', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Education');
  await page.goto('/news');
  await expect(
    page.getByRole('button', { name: 'View gallery image' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: /^Event details/ }).first(),
  ).toBeVisible();
  await signIn(page, 'staff');
  await page.getByRole('button', { name: 'Workspace menu' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Academic Profile' })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Academic Profile',
  );
  const header = await page.locator('.workspace-header').boundingBox();
  expect(header?.height).toBeLessThanOrEqual(86);
});

test('news can be submitted and approved without supporting evidence', async ({
  page,
}) => {
  await signIn(page, 'admin');
  const sidebar = page.getByRole('navigation', {
    name: 'Workspace',
    exact: true,
  });
  await sidebar
    .getByRole('button', { name: 'Academic Modules', exact: true })
    .click();
  await page
    .getByRole('searchbox', { name: 'Search academic modules' })
    .fill('News');
  await expect(page.getByRole('link', { name: /^Manage News/ })).toHaveCount(0);
  await sidebar.getByRole('button', { name: 'News', exact: true }).click();
  await expect(page).toHaveURL(/\/backend\/news$/);
  await page.getByRole('button', { name: 'New draft' }).click();
  await expect(page).toHaveURL(/form=new-draft%3Anews/);
  await page.reload();
  await expect(
    page.getByRole('textbox', { name: 'Content', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel(/Supporting evidence/)).toHaveCount(0);
  await expect(
    page.getByRole('combobox', { name: 'Academic module', exact: true }),
  ).toHaveCount(0);
  await page.getByLabel('Category', { exact: true }).fill('Event');
  await page
    .getByLabel('Title', { exact: true })
    .fill('Browser news without evidence');
  const editor = page.getByRole('textbox', { name: 'Content', exact: true });
  const body =
    'News goes through review using the content entered in the form.';
  const imageField = page.getByRole('group', { name: 'Image', exact: true });
  const chooseImage = imageField.getByRole('button', { name: 'Choose image' });
  const chooseVideo = page.getByRole('button', { name: 'Choose video' });
  const dateControl = await page
    .getByLabel('Date', { exact: true })
    .boundingBox();
  const urlControl = await page
    .getByLabel('External URL', { exact: true })
    .boundingBox();
  const imageControl = await chooseImage.boundingBox();
  const videoControl = await chooseVideo.boundingBox();
  expect(imageControl?.height).toBe(dateControl?.height);
  expect(imageControl?.width).toBeCloseTo(dateControl!.width, 0);
  expect(videoControl?.height).toBe(urlControl?.height);
  expect(videoControl?.width).toBeCloseTo(urlControl!.width, 0);
  await chooseImage.click();
  const picker = page.getByRole('dialog', { name: 'Choose image' });
  await picker.getByText('Use a local file path').click();
  await picker.getByLabel('File path').fill('/images/campus.jpg');
  await picker.getByRole('button', { name: 'Use this image' }).click();
  await editor.fill(body);
  await editor.press('ControlOrMeta+A');
  await page.getByRole('button', { name: 'Bold', exact: true }).click();
  await page.getByRole('button', { name: 'Save draft' }).click();
  const row = page
    .getByRole('table', { name: 'Submissions' })
    .getByRole('row')
    .filter({ hasText: 'Browser news without evidence' });
  await row.getByRole('button', { name: 'Details', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Submission details' });
  const thumbnail = details.getByRole('img', { name: 'Image preview' });
  await expect(thumbnail).toBeVisible();
  await expect
    .poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(details).not.toContainText('/images/campus.jpg');
  await details.getByRole('button', { name: 'Close dialog' }).click();

  await expect(page).toHaveURL(/\/backend\/news$/);
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page).toHaveURL(/form=edit-draft%3A/);
  await page.reload();
  await expect(editor.locator('b, strong')).toHaveText(body);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page).toHaveURL(/\/backend\/news$/);
  await row.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await row.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(
    page.getByRole('table', { name: 'Published records' }),
  ).toContainText('Browser news without evidence');
  await page.goto('/news');
  const newsMenu = page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'News & Events' });
  await expect(newsMenu).toHaveAttribute('aria-current', 'page');
  const card = page.locator('article.academic-card').filter({
    has: page.getByRole('heading', { name: 'Browser news without evidence' }),
  });
  await card.click({ position: { x: 15, y: 15 } });
  await expect(page).toHaveURL(/\/news\/browser-news-without-evidence-/);
  await expect(newsMenu).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.news-body b, .news-body strong')).toHaveText(
    body,
  );
});

test('administrator can create and assign a scoped role from the dashboard', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await signIn(page, 'admin');
  await page
    .getByRole('button', { name: 'Role Management', exact: true })
    .click();
  await page.getByLabel('Role name').fill('News approver');
  await page
    .getByRole('group', { name: 'Workspace pages' })
    .getByRole('checkbox', { name: 'Academic Modules' })
    .check();
  await page
    .getByRole('group', { name: 'Academic modules', exact: true })
    .getByRole('checkbox', { name: /^News/ })
    .check();
  await page
    .getByRole('checkbox', { name: 'Approve and publish submissions' })
    .check();
  await page.getByRole('button', { name: 'Create role', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Roles' })).toContainText(
    'News approver',
  );
  await page.getByRole('link', { name: 'Edit News approver' }).click();
  await expect(page).toHaveURL(/form=role%3A/);
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Save permissions' }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'User Management', exact: true })
    .click();
  const initialPassword = page.getByLabel('Initial password', { exact: true });
  await initialPassword.fill('SamplePassword123');
  await expect(initialPassword).toHaveAttribute('type', 'password');
  await page
    .getByRole('button', { name: 'Show password', exact: true })
    .click();
  await expect(initialPassword).toHaveAttribute('type', 'text');
  await expect(initialPassword).toHaveValue('SamplePassword123');
  await expect(
    page
      .locator('form')
      .filter({ has: initialPassword })
      .getByLabel('Confirm password', { exact: true }),
  ).toHaveAttribute('type', 'password');
  await page
    .getByRole('button', { name: 'Hide password', exact: true })
    .click();
  await expect(initialPassword).toHaveAttribute('type', 'password');
  const self = page.getByRole('row').filter({ hasText: 'admin@example.test' });
  await self.getByText('Edit account', { exact: true }).click();
  await expect(page).toHaveURL(/form=account%3A/);
  await page.reload();
  const ownRole = self.getByRole('textbox', { name: 'Role' });
  await expect(ownRole).toHaveValue('Administrator');
  await expect(ownRole).not.toBeEditable();
  const staff = page.getByRole('row').filter({ hasText: 'staff@example.test' });
  await staff.getByText('Edit account', { exact: true }).click();
  await staff
    .getByRole('combobox', { name: 'Role', exact: true })
    .selectOption('News approver');
  await staff.getByRole('button', { name: 'Save account' }).click();
  await expect(page).toHaveURL(/\/backend\/user-management$/);
  await self.getByText('Reset password', { exact: true }).click();
  await expect(page).toHaveURL(/form=password%3A/);
  await page.reload();
  await expect(self.getByLabel('New password', { exact: true })).toBeVisible();
  await expect(
    staff.getByRole('cell', { name: 'News approver', exact: true }),
  ).toBeVisible();

  const reviewer = await browser.newPage();
  await signIn(reviewer, 'staff');
  const nav = reviewer.getByRole('navigation', {
    name: 'Workspace',
    exact: true,
  });
  await expect(
    nav.getByRole('button', { name: 'Role Management' }),
  ).toHaveCount(0);
  await expect(nav.getByRole('button', { name: 'Media Library' })).toHaveCount(
    0,
  );
  await nav.getByRole('button', { name: 'Academic Modules' }).click();
  await expect(
    reviewer.getByRole('heading', { name: 'No matching records' }),
  ).toBeVisible();
  await nav.getByRole('button', { name: 'News', exact: true }).click();
  await expect(reviewer).toHaveURL(/\/backend\/news$/);
  await expect(
    reviewer.getByRole('table', { name: 'Published records' }),
  ).toBeVisible();
  expect((await reviewer.goto('/backend/media-library'))?.status()).toBe(403);
  await reviewer.close();
});

test('public social icons follow saved profile URLs in the header and footer', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page, 'admin');
  await page
    .getByRole('button', { name: 'Academic Profile', exact: true })
    .click();
  const profiles = [
    ['Google Scholar', 'https://scholar.google.com/citations?user=example'],
    ['Scopus', 'https://www.scopus.com/authid/detail.uri?authorId=123'],
    ['ResearchGate', 'https://www.researchgate.net/profile/Sample'],
    ['LinkedIn', 'https://www.linkedin.com/in/sample'],
  ];
  for (const [name, url] of profiles) {
    await page.getByLabel(name, { exact: true }).fill(url);
  }
  await page.getByRole('button', { name: 'Save public profile' }).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.goto('/');
  for (const name of ['Header social profiles', 'Footer social profiles']) {
    const group = page.getByRole('navigation', { name });
    for (const [service, url] of profiles) {
      const link = group.getByRole('link', {
        name: service + ' (opens in a new tab)',
      });
      await expect(link).toHaveAttribute('href', url);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  }
  await page.goto('/profile');
  await page.setViewportSize({ width: 375, height: 812 });
  const profileCard = page.locator('.profile-panel');
  await expect(profileCard.getByRole('heading')).toHaveCSS(
    'text-align',
    'center',
  );
  await expect(profileCard.locator('.profile-location')).toHaveCSS(
    'justify-content',
    'center',
  );
  const profileLinks = page.getByRole('navigation', {
    name: 'Professional profile social links',
  });
  for (const [service, url] of profiles) {
    const link = profileLinks.getByRole('link', {
      name: service + ' (opens in a new tab)',
    });
    await expect(link).toHaveAttribute('href', url);
    await expect(link).toHaveAttribute('target', '_blank');
  }
  await page.goto('/backend/academic-profile');
  await page.getByLabel('Scopus', { exact: true }).clear();
  await page.getByRole('button', { name: 'Save public profile' }).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'Scopus (opens in a new tab)' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Google Scholar (opens in a new tab)' }),
  ).toHaveCount(2);
});
