# Halal Trail

**Halal compliance for food businesses, inside Jira.**

Indonesia's halal product law makes halal certification mandatory for food and beverages, with the
last group of businesses due by October 2028. Indonesia is only one of many halal markets worldwide.
Getting the certificate is hard, but *keeping* it is
harder: every critical raw material needs a valid halal certificate from its supplier. Certificates
expire quietly, a new supplier swaps an emulsifier, and the product loses its halal status without
anyone noticing until the audit.

Halal Trail turns Jira into a lightweight **Halal Product Assurance System (SJPH)**:

- **Material register.** Every raw material with its supplier, halal certificate number, issuer and expiry date.
- **Products as a bill of materials.** A product is only as halal as its weakest material, so each product shows *Halal OK*, *Watch* or *At risk*, and why.
- **Ingredient screening.** Paste an ingredient list from a spec sheet or label (English or Bahasa Indonesia, E-numbers included). A rule base of 30+ halal-critical ingredient families flags what is prohibited (pork, lard, rum, angciu, mirin...), what needs a certificate (gelatin, E471, rennet, L-cysteine, flavours...) and what is low risk, with what to ask the supplier.
- **Renewal tasks in Jira.** One click, or a daily scheduled scan, creates a Jira task for every expired, missing or expiring certificate, listing the products affected. Tasks are routed to your Halal team found through the **Teamwork Graph**, to the member with the fewest open halal tasks.
- **Close the loop from the issue.** The Halal Trail issue panel lets whoever got the new certificate record it on the task; the material is updated and the task moves to Done.
- **Audit readiness.** A score based on what a halal auditor checks first, with the fixes.
- **Halal Auditor Rovo agent.** Ask "Which products lose halal status if the yeast supplier doesn't renew?" or paste a recipe and ask if it is halal. Answers in English or Bahasa Indonesia.
- **MCP server.** The same eight tools are exposed through the Atlassian MCP server (`rovo:mcp`) so any MCP client can use them, plus a reusable `rovo:skill` (`skills/halal-audit/SKILL.md`).

> Halal Trail is a screening and tracking aid. The company's Halal Supervisor and the certification
> body make the final decision.

## Forge modules

| Module | What it does |
| --- | --- |
| `jira:globalPage` | The Halal Trail app: overview, materials, products, ingredient check, audit readiness, settings |
| `jira:issuePanel` | Record a renewed certificate on a renewal task, or quick-check new ingredients on any issue |
| `scheduledTrigger` | Daily scan that creates renewal tasks automatically |
| `action` x 8 | `check-ingredients`, `get-compliance-overview`, `check-product`, `material-impact`, `list-expiring-certificates`, `audit-readiness`, `create-renewal-tasks`, `record-certificate` |
| `rovo:agent` | Halal Auditor agent using the actions above |
| `rovo:mcp` | Exposes the same actions as MCP tools |
| `rovo:skill` | Reusable halal audit skill for any agent |
| Teamwork Graph API | `atlassianTeamsBySpace`, `atlassianUserInTeams`, `atlassianTeamMembers` to find and route to the Halal team |

Storage uses Forge KVS. All Jira calls from people use `asUser()`, so Jira permissions are respected.
Nothing leaves Atlassian (Runs on Atlassian).

## Try it

1. Install the app (installation link in the Devpost submission).
2. In Jira, open **Apps > Halal Trail > Settings**, click **Load sample bakery**, choose a Jira project for tasks, and save.
3. Open **Overview** and click **Create Jira tasks for every risk**.
4. Open one of the new tasks; in the **Halal Trail** panel record a new certificate. The task moves to Done and the product turns green.
5. In Rovo chat, pick **Halal Auditor** and try the conversation starters.
6. Optional: in Settings, **Find teams** to route tasks to a team from the Teamwork Graph.

For an MCP client, an admin enables the app's tools under Atlassian Administration > Connected apps,
then adds `https://mcp.atlassian.com/forge/<appId>` as a remote MCP server.

## Develop

```bash
npm install
npm test            # rule base and compliance logic
forge deploy && forge install
```

No local setup? Use the **Deploy to Atlassian** GitHub Action (`.github/workflows/forge.yml`). Add the
`FORGE_EMAIL` and `FORGE_API_TOKEN` repository secrets and run it from the Actions tab.

## License

MIT
