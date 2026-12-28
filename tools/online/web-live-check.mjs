/**
 * Opens the web version at its real address, in the browser iPhones use: plays a turn, and follows "Sign in with
 * Google" to Google's own page. Nobody signs in. GitHub runs it after publishing.
 *
 * Needs SETTINGS (from setup.mjs) and Playwright.
 */
import { createRequire } from 'node:module';

const { webkit, devices } = createRequire(import.meta.url)('playwright');
const { authDomain } = JSON.parse(Buffer.from(process.env.SETTINGS, 'hex').toString());
const home = `https://${authDomain}/`;

const browser = await webkit.launch();
try {
  const page = await browser.newPage({ ...devices['iPhone 15 Pro'], locale: 'en-US' });
  page.setDefaultTimeout(60_000);
  const button = (name) => page.getByRole('button', { name, exact: true });

  await page.goto(`${home}?test`);
  await page.getByText('Put Strata on your home screen').waitFor();
  await page.getByRole('button', { name: /^New practice match/ }).tap();
  await page.getByRole('button', { name: /^Small/ }).tap();
  await button('Start').tap();
  await page.getByText('Turn 1 of').waitFor();
  await button('Got it').tap();
  await button('End turn now').tap();
  await button('End turn anyway').tap();
  await page.getByText('Turn 2 of').waitFor();
  console.log('A practice match works at the real address.');

  await page.goto(home);
  await page.getByRole('button', { name: /^Play with friends/ }).tap();
  await button('Sign in with Google').tap();
  // If Google did not know this address, it would show an error here in place of the box for an email address.
  try {
    await page.waitForURL((url) => url.hostname === 'accounts.google.com', { waitUntil: 'commit' });
    await page.getByRole('textbox', { name: 'Email or phone' }).waitFor({ timeout: 30_000 });
  } catch {
    // Only Google's own error code is repeated. The rest of its page, and even its address, may name people, and this
    // log is public.
    const text = await page
      .locator('body')
      .innerText()
      .catch(() => '');
    const code = /Error \d{3}: [a-z_]+/.exec(text)?.[0] ?? 'no error code';
    throw new Error(`${new URL(page.url()).hostname} did not ask for an email address (${code})`);
  }
  console.log('"Sign in with Google" opens Google\'s own page.');
} finally {
  await browser.close();
}
