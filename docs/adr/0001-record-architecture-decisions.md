# ADR 0001: Record architecture decisions

- Status: Accepted
- Date: 2026-06-02
- Deciders: Founding Engineer

## Context

We are standing up a greenfield HR consultation + HR SaaS platform. Early
technical decisions (stack, data model, multi-tenancy, hosting) have long-lived
consequences and will be made by a growing team of human and agent contributors.
We need a lightweight, durable way to capture *why* a decision was made, not just
*what* the code does.

## Decision

We will use Architecture Decision Records (ADRs), one Markdown file per decision,
stored in `docs/adr/` and numbered sequentially (`NNNN-title.md`). Each ADR
records context, the decision, and consequences. ADRs are immutable once
Accepted; a decision that changes is captured in a new ADR that supersedes the
old one (note it in both).

Format is intentionally minimal (a trimmed Michael Nygard template):
**Status, Date, Deciders, Context, Decision, Consequences.**

## Consequences

- New contributors (human or agent) can read `docs/adr/` to understand the
  reasoning behind the architecture without archaeology through git history.
- Small overhead per significant decision; trivial choices do not need an ADR.
- Superseded ADRs remain for historical context rather than being deleted.
