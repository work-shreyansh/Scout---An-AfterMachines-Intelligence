# Future outreach integrations

Last verified: 2026-08-30

Scout remains the discovery control plane. Warmbly/email delivery and LinkedIn execution remain separate services. Do not integrate them now, vendor their source or put provider secrets in Scout settings.

## Required boundary

Future Scout output is an approved, provider-neutral command:

```ts
interface ApprovedOutreach {
  schemaVersion: "1";
  idempotencyKey: string;
  signalId: string;
  providerAccountRef: string;
  company: { name: string; domain?: string };
  recipient: {
    externalRef: string;
    name?: string;
    title?: string;
    email?: string;
    linkedinUrl?: string;
  };
  channel: "email" | "linkedin";
  subject?: string;
  body: string;
  approvedBy: string;
  approvedAt: string;
}
```

Execution service returns provider, external ID, accepted time and status. Webhooks return append-only events with provider event ID, type, occurred time, optional provider sequence and a raw payload reference. Duplicate idempotency keys or provider event IDs must be safe.

## Non-negotiable rules

- Human approval before execution.
- Snapshot mutable company/message context at approval.
- Provider API/webhook authentication at service boundary.
- Sign webhooks, reject stale timestamps and replayed event IDs, and tolerate out-of-order delivery.
- Scout stores provider-neutral state; adapters translate.
- Failures and cancellations are explicit states, never inferred from missing events.
- Send only fields required by the chosen channel. Encrypt retained contact data and raw payloads; define deletion and retention before launch.
- LinkedIn automation must pass a separate policy/terms review before any adapter exists.

Likely future entities: `outreach_drafts` and append-only `outreach_events`. Do not create them until an execution service and approval flow are chosen.
