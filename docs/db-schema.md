# Database schema snapshot

Generated from committed Supabase migrations. Do not edit by hand.

Migration digest: `c31fb7695471b344`

| Table | Columns | RLS enabled in migrations |
|---|---|---|
| `automation_settings` | `id` text, `daily_signal_goal_min` integer, `daily_signal_goal_max` integer, `run_intensity` text, `quality_mode` text, `max_search_queries_per_day` integer, `max_ai_items_per_day` integer, `max_pages_fetched_per_day` integer, `max_source_text_chars` integer, `active_verticals` text[], `blocked_domains` text[], `preferred_sources` text[], `prompt_good_signal` text, `prompt_reject_rules` text, `prompt_company_fields` text, `prompt_outreach_context` text, `notes` text, `updated_by` uuid, `created_at` timestamptz, `updated_at` timestamptz | enabled |
| `collector_runs` | `id` uuid, `workflow_instance_id` text, `started_at` timestamptz, `finished_at` timestamptz, `status` text, `items_seen` integer, `items_new` integer, `items_prefiltered` integer, `ai_items_processed` integer, `signals_created` integer, `signals_deduplicated` integer, `opportunities_updated` integer, `opportunities_created` integer, `search_queries_used` integer, `search_results_discovered` integer, `pages_fetched` integer, `page_fetch_failures` integer, `openai_calls` integer, `companies_created` integer, `companies_matched` integer, `review_items_created` integer, `errors` jsonb, `metadata` jsonb | enabled |
| `companies` | `id` uuid, `canonical_name` text, `normalized_name` text, `domain` text, `vertical` text, `website_url` text, `careers_url` text, `ats_type` text, `ats_identifier` text, `country` text, `employee_count` integer, `metadata` jsonb, `created_at` timestamptz, `updated_at` timestamptz | enabled |
| `company_sources` | `id` uuid, `company_id` uuid, `source_type` text, `source_url` text, `external_identifier` text, `active` boolean, `last_checked_at` timestamptz, `last_success_at` timestamptz, `metadata` jsonb, `created_at` timestamptz, `updated_at` timestamptz | enabled |
| `entity_review_queue` | `id` uuid, `source_item_id` uuid, `proposed_company_id` uuid, `proposed_name` text, `proposed_domain` text, `similarity_score` numeric(4,3), `reason` text, `status` text, `created_at` timestamptz, `reviewed_at` timestamptz | enabled |
| `monitoring_terms` | `id` uuid, `vertical` text, `term_type` text, `term` text, `normalized_term` text, `weight` integer, `active` boolean, `last_searched_at` timestamptz, `created_at` timestamptz, `updated_at` timestamptz | enabled |
| `opportunities` | `id` uuid, `company_id` uuid, `stage` text, `opportunity_score` integer, `evidence_confidence` numeric(4,3), `icp_score` integer, `pain_score` integer, `signal_strength_score` integer, `urgency_score` integer, `solution_fit_score` integer, `economic_score` integer, `accessibility_score` integer, `why_now` text, `problem_summary` text, `recommended_solution` text, `likely_buyer_title` text, `estimated_value` numeric(12,2), `next_action` text, `scoring_detail` jsonb, `last_detected_at` timestamptz, `active` boolean, `last_scored_at` timestamptz, `created_at` timestamptz, `updated_at` timestamptz | enabled |
| `opportunity_signals` | `opportunity_id` uuid, `signal_id` uuid, `created_at` timestamptz | enabled |
| `search_queries` | `id` uuid, `vertical` text, `query` text, `search_provider` text, `active` boolean, `last_run_at` timestamptz, `run_count` integer, `metadata` jsonb, `created_at` timestamptz, `updated_at` timestamptz | enabled |
| `signals` | `id` uuid, `company_id` uuid, `source_item_id` uuid, `vertical` text, `signal_type` text, `matched_term_id` uuid, `headline` text, `evidence_quote` text, `observed_fact` text, `pain_category` text, `manual_work_present` boolean, `urgency_present` boolean, `confidence` numeric(4,3), `published_at` timestamptz, `discovered_at` timestamptz, `status` text, `metadata` jsonb, `created_at` timestamptz, `updated_at` timestamptz | enabled |
| `source_items` | `id` uuid, `source_type` text, `external_id` text, `source_url` text, `normalized_url` text, `company_id` uuid, `title` text, `snippet` text, `extracted_text` text, `r2_object_key` text, `published_at` timestamptz, `discovered_at` timestamptz, `content_hash` text, `processing_status` text, `rejection_reason` text, `metadata` jsonb, `created_at` timestamptz, `updated_at` timestamptz | enabled |

## Database functions

- `public.record_search_query_run(...)`
- `public.set_updated_at(...)`

## Sources

- `supabase/migrations/202608220001_initial_sales_radar.sql`
- `supabase/migrations/202608270001_production_pipeline_upgrade.sql`
- `supabase/migrations/202608270002_replace_brave_with_exa.sql`
- `supabase/migrations/202608270003_automation_control_room.sql`

This is a navigation reference, not proof of remote migration state. Use live metadata for production-sensitive work.
