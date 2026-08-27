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

The product runs as a web dashboard backed by Supabase and a scheduled Cloudflare workflow. Daily automation runs around 6am IST. Users review signals, opportunities, companies, runs, monitoring terms, and review queues.

## Capabilities and Constraints

The app must keep secrets out of the browser. Non-secret tuning controls can live in Supabase so authenticated users can adjust them from the UI. Automation must stay within Cloudflare request limits while aiming for one or two strong signals per day.

## Brand Commitments

Product name is Scout by Aftermachines. Voice should be plain, practical, and useful for sales/research work.

## Evidence on Hand

Existing routes, Supabase schema, and Cloudflare workflow live in this repository. Real signal evidence comes from source pages stored in `source_items` and linked to `signals`.

## Product Principles

- Show evidence before opinion.
- Prefer a few useful signals over many weak ones.
- Let domain experts tune the system without code.
- Keep settings understandable for non-technical users.
- Make every signal explain company, pain, buyer, and next action.
