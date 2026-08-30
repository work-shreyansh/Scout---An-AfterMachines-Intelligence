# Scout design system

Last verified: 2026-08-30

## Direction

Scout is an Operate surface: quiet, evidence-led and familiar. Interface disappears behind two founder tasks—judge a signal, steer discovery. Preserve restraint. Never add marketing composition, AI spectacle or admin-table density.

## Information hierarchy

- Primary navigation: Signals, Control Room.
- Signals order: company, evidence, why it matters, likely buyer/next step, source/action.
- Control Room order: run status, daily pace, markets, Advanced, monitoring phrases.
- Status, confidence and telemetry stay secondary unless they change a decision.
- Use progressive disclosure for prompts, providers, budgets and term weights.

## Visual language

- Restrained light system: cool neutral canvas, white work surfaces, forest green action/state accent, ink text.
- One system sans family. Tight product scale: 12–30px, 500–760 weights.
- Use spacing and separators before containers. No nested cards.
- Radius: 14px for work surfaces, 9–10px for controls, pills only for compact status/chips.
- No gradients, glass, glow, decorative shadows, icon tiles or ornamental motion.

Core tokens live in `app/globals.css`: `--canvas`, `--surface`, `--line`, `--text`, `--muted`, `--accent`, semantic state colors and `--radius`.

## Interaction rules

- Buttons name decisions: “Save signal,” “Dismiss,” “Run Scout now.”
- Prefer inline and reversible actions. Monitoring phrases are removable chips, not CRUD rows.
- Use defaults first. Advanced areas use native `details`/`summary` when possible.
- Errors state problem and recovery. Success is brief and near changed content.
- Every control needs visible label, keyboard focus and sufficient contrast.

## Responsive rules

- Top navigation stays available; never place a large mobile sidebar before work.
- Multi-column signal/settings layouts collapse to one column below 680px.
- Actions wrap without horizontal overflow. Primary mobile actions can fill width.
- Typography remains fixed; responsiveness changes structure, not type scale.

## Avoid

Database-shaped tables for founder settings, walls of textareas, equally weighted knobs, repeated metadata, redundant headings, card grids, raw provider terms, unexplained scores, decorative AI aesthetics.
