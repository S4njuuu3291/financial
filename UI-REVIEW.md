# Radical UI redesign review

8 November 2026. Direction: ENERGY 3 / RHYTHM 3 / MOTION 2, as recorded in DESIGN.md.

## Implemented

Horizontal navigation, a large balance with an integrated daily chart, an ivory monthly statement, a transaction list with detail/edit sheets, ranked expenses, and separate narrow/tablet/desktop compositions. Manrope and Instrument Serif are bundled locally, including their licenses.

The existing financial API and SQLite schema were retained. New net cash flow uses existing income minus expense; the statement separately displays balance adjustments and reconciliation.

## Measured checks

| Check | Result | Evidence |
| --- | --- | --- |
| UI interactions | PASS | 10 tests in `frontend/src/App.test.tsx`, run with Vitest 5.1.0 and Testing Library in jsdom. |
| TypeScript and production build | PASS | `npm run build --prefix frontend`, TypeScript followed by Vite 6.4.5. |
| Live app | PASS | Port 8000 health endpoint returned OK; served HTML exactly matched the newest dist/index.html. |
| Production assets | PASS | Latest JS/CSS and all three WOFF2 fonts returned HTTP 200; fonts had valid WOFF2 headers. |
| API integration | PASS | HTML/assets, empty/populated dashboard, search, ledger, CSV, SQLite backup and invalid-month response checked through FastAPI TestClient on temporary SQLite. |
| Primary dark text palette | PASS | 12 text/surface combinations, minimum measured contrast 4.70:1. |
| Ivory statement text | PASS | Main text 11.79:1; secondary text 4.88:1. |
| Primary button states | PASS | Minimum 8.21:1 across default, hover and active. |
| Destructive/error states | PASS | Minimum measured destructive button text 5.14:1; error text 8.17:1. |
| Non-text contrast | PASS | Input border 3.64:1; category bars 5.15:1 or higher; dimmed expense chart bars 3.36:1. |
| Dependency audit | PASS | npm reported zero vulnerabilities after updating the newly added test runner. |
| Browser visual acceptance | Pending | Computer Use discovery returned no available apps or browsers. A browser connection was requested; none was available during these checks. |

The tests use clearly named in-memory fixtures. API write checks use a temporary database. No personal transaction was edited, added or deleted by verification.

## Recorded interaction tests

1. Open record details, edit the title, save and see the refreshed row.
2. Paginate, filter by kind, search to an empty result, and reset to all records.
3. Use `/` for search and `N` for a new record; do not intercept typing in a field; handle dialog cancel.
4. Inspect a chart day with the keyboard and filter the ledger with Enter.
5. Require an explicit second confirmation before deleting a record.
6. Display a revision conflict, disable further save, and close/reload.
7. Recover from an API error and navigate to the full transaction view.
8. Create a transaction from the sheet and show its new row.
9. Change to an empty previous month and return to the current month.
10. Show first-use actions and reject an unchanged balance correction.

These are DOM interaction tests. jsdom does not render CSS, measure viewport layout, implement a real native-dialog focus trap, or reproduce a phone keyboard. Dialog open/close methods are stubbed in the harness. None of those checks substitute for browser acceptance.

## Anti-slop Delivery Gate

### Hard Gate

- R-02 PASS: no em dashes in authored frontend UI copy.
- R-03 Pending browser verification: mobile/tablet/desktop states are implemented; actual overflow, 200% zoom and touch behavior have not been measured.
- R-17, R-18 PASS: financial values originate from the API; no fictional testimonials or product metrics.
- R-23 PASS: broad redesign authority was explicitly granted; navigation retains the two working destinations, and no fictional identities or image assets were introduced.
- R-24 PASS: navigation changes the active view, and download links point to existing endpoints. Navigation and export-link construction are exercised in the tests.
- R-25 PASS for declared palette: computed text and non-text contrast ratios are recorded above. Rendered color combinations still require browser inspection.
- R-26 PASS for tested DOM flows/source: details, forms, filters, pagination, chart selection and navigation have real handlers. Tests exercise the listed ten workflows; downloads were verified through the actual API.
- R-27 PASS: loading, refresh, empty, filtered-empty, API-error and form-error states exist. Empty/error/recovery behavior is tested.
- R-28 PASS: no generic FAQ introduced.
- R-32 Pending native browser check: keyboard shortcuts, chart keyboard selection and cancel event pass DOM tests. Native focus containment/restoration and visible focus need browser verification.
- R-33 PASS: React and CSS were authored directly; no source-rewriting runtime helper or injected theme script.
- R-34 PASS: fixed dark theme is the requested direction. The ivory statement is a region of that theme; no theme toggle is shipped.
- R-35 Partial verification: production build, ten DOM workflows, API integration and live HTTP asset checks pass. Full visual and native-browser click-through are pending.
- R-36, R-38 PASS: no unsupported security, customer or performance claims; all reported test results and contrast measurements were obtained during this task.
- R-37 PASS: a Design Read and all three dials were declared before the rebuild; major decisions are written in DESIGN.md.
- R-39 PASS in source/DOM review: native controls, visible field labels, named icon buttons, state styles, reduced-motion handling, page title/language and landmarks. Actual browser target/focus checks remain pending.
- R-40 PASS in source/HTTP review: fixed chart canvas dimensions, locally bundled fonts with preloads, no hero imagery or blocking third-party scripts. No field performance metrics claimed.

### Purpose-Gate

- R-01 PASS: the only gradient is the chart fill, fading toward its baseline to express the area under the balance line. Its reason is documented.
- R-04 PASS: icons represent create, edit, delete, download, help, navigation or transaction direction. Navigation and section headings primarily use text.
- R-06 PASS: local Manrope serves dense currency records; Instrument Serif establishes a journal-like heading voice. No decorative monospace headlines or wide-tracked uppercase labels.
- R-07 PASS: no background grid or ornamental texture. The chart has axis guides because it displays amounts.
- R-08 PASS: arrows identify actual movement, download or navigation, rather than decorating every action.
- R-09 PASS: record counts reflect actual filtered data. No pill above the heading or invented status badge.
- R-10 PASS: no glass or backdrop blur.
- R-12 PASS: shadows are limited to overlay elevation and active chart-point indication.
- R-13 PASS: no glow treatment.
- R-14 PASS: open balance/chart, single monthly statement and ruled records have different roles and compositions.
- R-19 PASS: short view and sheet transitions indicate context changes, and chart selection scrolls to its filtered records. Reduced-motion preference disables these effects; loading rotation ends after four seconds.
- R-22 PASS: no unrelated illustrations.

### Liveliness

- PASS in source/design review: explicit dials, a dominant balance, structural whitespace, one apricot accent, and the ruled-journal motif are implemented.
- Pending browser review: actual visual energy, hierarchy and rhythm at each viewport cannot be certified from the source or DOM tests alone.

### Craftsmanship and quality locks

- C-1, C-3, C-5 PASS: decisions follow the cash-ledger tasks, with written reasons and real source data.
- C-2 PASS for tested DOM/API workflows; complete native-browser click-through remains pending.
- C-4 Pending: inspect real responsive layout, native dialog focus, zoom, and phone keyboard behavior.
- R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31 PASS in source/design review: content-driven composition, deliberate radii, direct action labels, no marketing buzzwords, a specific written identity, requested dark palette, one accent and no cloned product shell.

## Remaining browser acceptance

Inspect 320, 390, 768, 1024 and 1440px widths, 200% zoom, long notes, long titles, negative and large balances, empty months and failure states. Use keyboard only to navigate and close sheets, check focus restoration and chart selection, then verify all download/form controls against a disposable database. The current review does not claim a complete visual PASS.
