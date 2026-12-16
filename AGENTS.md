# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js/Express application. `server.js` mounts the API and serves the browser app. `routes/` contains Express endpoints; `lib/` contains business logic for orders, pricing, tax, coupons, inventory, the customer ledger, reports, dates, invoices, and JSON storage. `config.js` holds shop settings and defaults. The UI is in `public/` (`index.html`, `js/app.js`, `css/style.css`), and persistent sample/business data is in `data/db.json`. `docs/architecture.svg` diagrams the app. There is no test directory or build pipeline currently.

## Build, Test, and Development Commands

- `npm start` — starts the app on port 3000, or the port set by `PORT`.
- `npm test` — currently a placeholder that exits with an error; no test suite is configured.

There is no separate build command. Do not run the server against valuable data without backing up `data/db.json`; the app writes updates directly to that file.

## Coding Style & Naming Conventions

Follow the existing CommonJS style: `require()` imports, `var` declarations, single-quoted strings, semicolons, and two-space indentation. Use lowercase filenames such as `pricing.js`; export library functions through `exports.name`. Keep route handlers thin and put reusable business rules in `lib/`. No formatter or linter is configured, so match surrounding code and keep changes focused.

## Testing Guidelines

No framework, test files, or coverage threshold are present. For changes, manually verify the affected workflow and add automated tests when introducing test infrastructure. For pricing or invoice changes, cover GST slabs, coupon minimums/caps, rounding, and reconciliation between checkout totals and printable invoices. Avoid testing against the working `data/db.json` unless its original contents are backed up.

## Commit & Pull Request Guidelines

Git history is unavailable in this workspace, so existing commit conventions could not be verified. Use short imperative subjects, preferably with a type prefix, such as `fix: restore stock on cancellation` or `docs: explain invoice calculations`. PRs should summarize behavior changes, list verification performed, link related issues when available, and include screenshots for visible UI changes.

## Security & Configuration

Do not commit real credentials or customer data. `config.js` currently contains an admin key and shop details; keep secrets out of source control and treat `data/db.json` as potentially sensitive. Validate request data at API boundaries and preserve server-side pricing and stock checks.
