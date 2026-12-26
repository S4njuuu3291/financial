# Laras: an open personal ledger

Reading this as: a personal finance workspace for daily records, in a bold editorial ledger style, dial ENERGY 3 / RHYTHM 3 / MOTION 2.

The owner requested a radical redesign, a primarily dark palette, and freedom to rebuild the composition. Anti-slop remains active in during mode, followed by a delivery audit.

## Identity

- Ink-like charcoal (#18191a) is the dominant canvas, chosen from the owner's dark-theme preference. Warm ivory (#f0eee8) keeps the numbers readable; apricot (#eeb393) identifies the primary action, balance series and outflows.
- A single ivory monthly statement (#eee9df) is the visual counterweight to the dark ledger. It groups a bounded accounting period, so its contrast has a content purpose.
- Instrument Serif gives the wordmark, page title and section headings the character of a personal journal. Manrope's open shapes and tabular numerals serve currency and dense records. Both are self-hosted WOFF2, with their OFL licenses included.
- The repeated motif is a ruled record: open sections, restrained horizontal rules, period labels, ranked expenses, and a monthly statement. No stock illustrations or fabricated activity.

## Composition

- Horizontal navigation replaces the sidebar: only two actual destinations exist, so neither needs a permanent column.
- The current balance is the largest number. The daily chart is directly beneath it, linking today's amount with its recorded history.
- The ivory statement contains monthly income, expenses, net cash flow, opening balance, adjustments and closing balance. Net cash flow explicitly excludes adjustments, and the reconciliation includes them.
- Transactions form the main working list. Each row opens a detail sheet with its full timestamp and note, then explicit edit/delete actions. Single-line note previews are intentionally abbreviated because the full text is available in that sheet.
- Expense categories occupy a secondary column. Their ordering and bar lengths come from the real API amounts. Only the largest category gets the accent; the other bars use a readable neutral.
- The transaction view expands the ledger to the full width for detailed searching and review.

## Interaction

- The chart is one native button, with a large touch target. Pointer position selects a day; Left/Right inspect dates and Enter/Space applies the date filter. Selection scrolls to the filtered ledger, respecting reduced motion.
- Native dialog sheets slide from the right on desktop and rise from the bottom on phones. Native modal behavior keeps the dialog above the underlying workspace; Escape, a close button and an outside click close it unless a save is in progress.
- `N` opens a new record and `/` focuses search. Shortcuts are suspended in editable fields and while a dialog is open.
- The theme is fixed dark as requested. The monthly statement is a deliberately contrasting region within that theme, not a second theme.

## Visual treatment

- ENERGY 3: oversized balance, a large serif heading and the ivory statement establish a strong first screen.
- RHYTHM 3: open balance/chart, bounded monthly report, ruled transaction list, and ranked category column have different compositions that follow their content.
- MOTION 2: one short entrance on a view change, a directional sheet transition, and deliberate scrolling to filtered records. No animated currency counters or decorative loops. Loading rotation stops after four seconds; reduced-motion preference disables animation and smooth scrolling.
- The chart's one transparent apricot fill fades toward the baseline to connect the line to its magnitude. This is an information layer within the plot, not a background color effect.
- Shadows mark only dialogs, toast elevation and the active chart point. Ordinary content sits flat.
- Standard controls use 5–6px radii. The monthly paper has a 3px corner; circular transaction marks encode direction; mobile sheets have a 14px top corner to identify the movable overlay.
- Icon vocabulary is limited to real actions and money direction. Most headings and navigation rely on text.

## Responsive behavior

- Narrow screens use stacked balance, statement, records and expenses. Transaction title, date and amount reflow within a record without a horizontally scrolling table.
- At 600px the full transaction row gains its own date/amount columns; the expense list uses two columns. Forms gain two columns and sheets move to the side.
- At 980px the balance and statement share a row; at 1250px the report column receives its full 350px measure. Content width tops out at 1520px.
- Type and balance sizes are fluid, long amounts can wrap, form fields use 16px input text, and controls keep 44px minimum touch height.

Validation results and the remaining browser acceptance checks are recorded in UI-REVIEW.md.
