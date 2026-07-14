const { chromium } = require('playwright');

const extensionSource = `
  class TestExtension {
    constructor() {
      window.__injectedScriptCount = (window.__injectedScriptCount || 0) + 1;
    }
  }
  module.exports = { default: () => TestExtension };
`;

(async () => {
  const launchOptions = { headless: true };
  if (process.env.CHROME_PATH)
    launchOptions.executablePath = process.env.CHROME_PATH;

  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await page.goto('data:text/html,first-document');

    // Access the in-process server Frame to deterministically reproduce the
    // execution-context race inside BrowserContext.extendInjectedScript().
    const frame = page._connection.toImpl(page.mainFrame());
    const originalContext = frame.context.bind(frame);
    let releaseContext;
    const contextBarrier = new Promise(resolve => releaseContext = resolve);
    frame.context = async world => {
      await contextBarrier;
      return originalContext(world);
    };

    const staleInstallation = frame.extendInjectedScript(extensionSource);
    await page.goto('data:text/html,second-document');
    const currentInstallation = frame.extendInjectedScript(extensionSource);
    releaseContext();

    try {
      await Promise.all([staleInstallation, currentInstallation]);
    } finally {
      frame.context = originalContext;
    }

    const count = await page.evaluate(() => window.__injectedScriptCount);
    console.log(`Injected into the current document ${count} time(s).`);
    if (count !== 1)
      throw new Error(`Expected one installation, got ${count}`);
  } finally {
    await browser.close();
  }
})();
