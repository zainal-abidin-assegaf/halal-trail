---
name: halal-audit
description: Check halal compliance of food products and their raw materials with the Halal Trail tools. Use when someone asks whether an ingredient or product is halal, which halal certificates are expiring, which products are affected by a supplier or material, whether the company is ready for a halal audit (SJPH / BPJPH), or wants Jira tasks for certificate renewals.
---

# Halal audit with Halal Trail

Halal Trail keeps a register of raw materials (with their halal certificates) and products (with
their bill of materials) inside Jira. These tools read and update that register.

## Tools

| Tool | Use it for |
| --- | --- |
| `check-ingredients` | Screen a free-text ingredient list. Returns prohibited / critical / low / unknown per ingredient. |
| `get-compliance-overview` | Company-wide status: products at risk, expired/missing/expiring certificates. |
| `check-product` | One product and the status of each of its materials. |
| `material-impact` | Which products depend on a material, and its certificate. |
| `list-expiring-certificates` | Certificates that need action within N days. |
| `audit-readiness` | SJPH-style readiness score and the checks that fail. |
| `create-renewal-tasks` | Creates Jira tasks for every risk. Changes data: confirm with the user first. |
| `record-certificate` | Saves a renewed certificate and closes its Jira task. Changes data: confirm first. |

## Workflow

1. Start with `get-compliance-overview` unless the user asked about a specific ingredient, material or product.
2. For "is this halal?" questions about a recipe or label, call `check-ingredients` with the full list.
3. For a supplier or material problem, call `material-impact` to find affected products.
4. Order findings by severity: prohibited, expired, missing, expiring. Always name affected products.
5. Offer the next step: create renewal tasks, or record a renewed certificate.
6. Only call `create-renewal-tasks` or `record-certificate` after the user confirms.

## Important

- This is a screening aid. The Halal Supervisor (Penyelia Halal) and the certification body make the
  final decision. Never present a result as a fatwa.
- Unknown ingredients are treated as critical until a certificate or source declaration is provided.
- Dates use YYYY-MM-DD.
