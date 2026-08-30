---
target: Scout Signals and Control Room
total_score: 20
max_score: 40
na_heuristics:
p0_count: 0
p1_count: 4
timestamp: 2026-08-30T03-33-32Z
slug: app-signals-page-tsx
---
# Scout UI critique

Method: dual-agent (A: ux_critique · B: ux_detector)

## Design Health Score

| # | Heuristic | Score | Key issue |
|---|---|---:|---|
| 1 | Visibility of system status | 2 | Run feedback exists; settings and signal decisions lack clear confirmation. |
| 2 | Match with real world | 3 | Plain overall; verticals, confidence and prompt machinery need translation. |
| 3 | User control and freedom | 2 | No undo, reset or dirty-state protection. |
| 4 | Consistency and standards | 3 | Status vocabulary conflicts between badges and controls. |
| 5 | Error prevention | 2 | No min/max relationship check or run safeguard. |
| 6 | Recognition over recall | 3 | Labels visible; Control Room still requires long-page scanning. |
| 7 | Flexibility and efficiency | 1 | No daily triage filters or direct decision actions. |
| 8 | Aesthetic and minimalist design | 2 | Calm palette; eight equal routes and 20+ exposed settings. |
| 9 | Error recovery | 1 | Generic worker failure offers no recovery path. |
| 10 | Help and documentation | 1 | Settings lack consequence-oriented guidance. |
| **Total** | | **20/40** | **Acceptable, structurally overexposed** |

## Design Specificity Verdict

Signals is Scout-specific because evidence, pain, buyer and next action dominate. Control Room and shell are category-interchangeable admin UI. Deterministic scan found zero mechanical violations across `app/signals/page.tsx`, `app/control-room/page.tsx`, `app/monitoring/page.tsx`, `app/layout.tsx` and `components/PageChrome.tsx`. Browser checks found no overflow or console errors at desktop and mobile sizes.

## Overall Impression

Useful evidence model trapped inside archive/admin navigation. Biggest opportunity: make Scout a daily decision inbox plus one calm place to steer discovery.

## What's Working

- Evidence-first signal anatomy earns trust.
- Plain section labels reduce jargon.
- Restrained palette, visible focus and responsive stacking form a sound base.

## Priority Issues

- **P1 — Daily inbox missing.** Signals reads like an archive. Default to actionable signals, small status filters and direct Save/Dismiss actions.
- **P1 — Machinery exposed.** Fold prompts, raw source lists and safety limits into Advanced. Keep outcome controls obvious.
- **P1 — Decision feedback weak.** Use one status vocabulary, explicit actions and recovery-oriented run messages.
- **P1 — IA too equal.** Keep only Signals and Control Room in primary navigation. Redirect legacy routes after moving required capability.
- **P2 — Control Room editing is database-shaped.** Replace monitoring tables with grouped, removable term chips and a single friendly add flow.

## Persona Red Flags

- **Founder operator:** repeated select-and-save triage, no small daily queue, eight-route scan cost.
- **Nontechnical founder:** raw prompts, weights, evidence limits and internal run language create fear of breaking automation.
- **Keyboard/screen-reader user:** no active navigation state; signal status controls lack explicit context.

## Minor Observations

- Use “Run Scout now,” not “Trigger automation.”
- Empty Signals should link directly to Control Room.
- Confidence should recede unless it changes decisions.
- Sign-out should not compete with page work.

## Questions to Consider

- Which controls do founders change weekly? Keep only those open.
- Can a founder decide from company, evidence, why it matters and next action alone?
- Can every legacy route become a redirect without losing backend capability?

Questions skipped: user already specified target IA, audience, tone, scope and progressive-disclosure rules.
