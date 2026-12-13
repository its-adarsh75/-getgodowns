# Architecture & Design

## Product architecture

A Vite-powered React + TypeScript single-page operating system with a shared local state layer for the prototype. The shell exposes six product areas in the requested priority order: Admin dashboard, Properties and verification, Owner portal, Customer site, Enquiries and matching, and Brokerage CRM. The prototype uses strategy-grounded sample data and is deliberately structured so its state transitions can be replaced by API/database calls later.

## Design movement

Evidence Ledger: a restrained graphite-and-cobalt operations interface inspired by field notebooks, survey sheets, and documentary evidence, now paired with the supplied GetGodowns wordmark for customer-facing moments.

## Core principles

1. **Evidence before polish** — every metric has a label, source cue, or freshness signal.
2. **Scan before drill-down** — admin users resolve the operating question quickly, then inspect a record.
3. **One record, many surfaces** — the same property can be verified internally, viewed by an owner, matched to a customer, and moved through CRM.
4. **Progressive trust** — T0–T5 makes “not ready yet” visible and gives every role a next action.

## Color philosophy

Ink blue carries trust and operations. Paper and mist surfaces feel like a working evidence pack. The supplied red/orange logo introduces a clear brand signal on customer and owner surfaces; cobalt marks progress, green marks confirmed evidence, amber flags attention, and red is reserved for risk.

## Layout paradigm

A persistent left rail is the operating-system table of contents. Admin screens use an asymmetric data canvas; owner and customer surfaces intentionally simplify the density into clear cards, search, trust signals, and calls to action.

## Signature elements

- T0–T5 verification ladder with a plain-language meaning and explicit next action.
- Monospaced micro-labels for dates, evidence references, and record IDs.
- The supplied GetGodowns logo lockup as the bridge between internal rigor and customer-facing simplicity.

## Interaction philosophy

Interactions are direct and reversible: filters update working sets, advancing a verification tier moves the item out of the queue, enquiry actions create connected records, and CRM cards expose the next action. The prototype uses toast feedback so every mutation is visible.

## Animation

Use subtle 150–200ms transitions for view changes, filter updates, drawer entry, and status changes. Avoid decorative motion. Progress fills may animate once on load, but should remain calm and readable.

## Typography system

IBM Plex Sans is used throughout, with medium section headings and regular operational copy. Small metadata uses uppercase tracking and monospaced text to feel like a field record.

## Brand essence

The field operating system for trustworthy warehouse decisions in India — **rigorous, grounded, decisive**.

## Brand voice

Headlines are short and operational. CTAs are specific and low-drama: “View verified space”, “Advance evidence”, and “Create shortlist”.

## Wordmark & logo

Use the supplied GetGodowns logo image at `/assets/getgodowns-logo.jpeg`; do not redraw or substitute the mark.

## Signature brand colors

Evidence Ink `#17324D`, brand red from the supplied logo, and brand orange from the supplied logo.
