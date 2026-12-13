# Requirements

## Product goal

Build GetGodowns as a connected warehouse operating system that starts with a trustworthy internal database and progressively opens property operations, owner workflows, customer discovery, enquiries, and brokerage CRM.

## Delivery priority

| Priority | Product area | Required outcome |
| --- | --- | --- |
| 1 | Database + Admin Dashboard | A command center for records, coverage, freshness, quality, gates, and action queues. |
| 2 | Property management + T0–T5 verification | Property records with a visible verification ladder, evidence queue, and tier advancement workflow. |
| 3 | Owner portal | Owners can see their spaces, onboarding progress, verification requests, and incoming interest. |
| 4 | Customer-facing website | Customers can browse verified inventory, understand trust signals, and start an enquiry. |
| 5 | Enquiries + matching | Enquiries capture requirements and produce explainable property matches. |
| 6 | Brokerage CRM | Leads move through a deal pipeline with owner, customer, next action, and fee visibility. |

## Product rules

- Unverified claims must never be styled as verified facts.
- T0–T5 status is visible on every property workflow; T3+ plus owner consent is the customer-facing threshold in this prototype.
- The supplied GetGodowns logo is the product mark and must be used in the application shell and customer-facing surface.
- The dashboard must be usable with sample data before a backend is connected. Sample records are clearly labeled as operational examples.
- Customer, owner, admin, enquiry, and CRM workflows should be connected through shared local state in the prototype so the core flow can be tested end-to-end.
- The interface uses React + TypeScript and Tailwind CSS utility classes only for styling.
