# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are Aftermachines founders reviewing early sales opportunities and tuning the discovery system. One user may be non-technical but knows what a useful signal looks like.

## Product Purpose

Scout finds companies showing operational pain that may be worth automating. Success means the team can review a small number of credible daily signals, understand why each matters, and adjust future discovery without code changes.

## Positioning

Scout combines targeted monitoring, source evidence, AI extraction, and founder feedback into a daily sales-research workflow.

## Operating Context

The product runs as a small web control plane backed by Supabase and a scheduled Cloudflare workflow. Daily automation runs around 6am IST. Founders use only Signals to review discoveries and Control Room to tune or run discovery. Supporting company, opportunity, run and review records stay behind those surfaces.

## Capabilities and Constraints

The app must keep secrets out of the browser. Non-secret tuning controls can live in Supabase so authenticated users can adjust them from the UI. Automation must stay within Cloudflare request limits while aiming for one or two strong signals per day.

## Brand Commitments

Product name is Scout by Aftermachines. Voice is short, plain and practical. Scout feels like a calm internal instrument, never a marketing site or generic AI dashboard.

## Evidence on Hand

Existing routes, Supabase schema, and Cloudflare workflow live in this repository. Real signal evidence comes from source pages stored in `source_items` and linked to `signals`.

## Product Principles

- Show evidence before opinion.
- Prefer a few useful signals over many weak ones.
- Let domain experts tune the system without code.
- Keep settings understandable for non-technical users.
- Make every signal explain company, pain, buyer, and next action.
- Keep one obvious primary action per task.
- Hide budgets, prompts and provider machinery until a founder asks for Advanced.
- Keep discovery and outreach execution separate.

## Primary Surfaces

- **Signals:** a daily decision queue. Company, evidence, why it matters and action dominate.
- **Control Room:** discovery pace, markets and monitoring phrases stay obvious. Prompts, source tuning and safety limits live under Advanced.

Legacy UI routes redirect to these surfaces. Their database records and automation responsibilities remain intact.
