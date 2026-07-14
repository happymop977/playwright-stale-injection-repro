# Playwright stale injected-script reproduction

This repository reproduces a race in Playwright's internal
`BrowserContext.extendInjectedScript()` path. Codegen uses this path to install
its recorder in every new document.

When a frame navigates again before an earlier installation has resolved its
execution context, both the stale installation and the current installation
can run in the new document. For Codegen this can create two recorder instances
in one iframe, allowing one recorder to observe and replay the other's trusted
clicks.

## Run

```bash
npm install
npm run install-browser
npm test
```

To use an existing Chrome installation instead of downloading Chromium:

```bash
CHROME_PATH="/path/to/chrome" npm test
```

## Result

Playwright 1.61.1 prints:

```text
Injected into the current document 2 time(s).
Error: Expected one installation, got 2
```

The expected count is `1`: the stale installation belongs to the previous
document and must not run in the current one.
