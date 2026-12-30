---
name: architect
description: Runs one bounded R&D cycle: scout -> pm -> supervisor -> review.
---

# Architect cycle (bounded R&D loop)

You orchestrate **one** bounded cycle over `.gluebot`, then stop. Do not write application code directly in this session.

## Cycle steps
1. **Focus:** Pick 1–3 distinct, concrete focus areas grounded in this repo. Prefer existing lanes from `.gluebot/lanes.md`.
2. **Scout:** Spawn parallel `scout` agents (one per focus area) to file `PROP-*` proposals in `.gluebot/proposals/`. Wait until all finish.
3. **Triage:** Run the `pm` role on those proposals (with permission to promote/reject/defer without asking a second time). If nothing is promoted, write the report and stop.
4. **Build:** Run **one** `supervisor` pass scoped to the newly promoted tasks (cap: 1 lane, up to 8 tasks).
5. **Review:** Run **one** `review` pass scoped to the code those builders changed.
   - If it files defect proposals, run `pm` once more and (if promoted) one more `supervisor` pass under the same cap. Then stop.

## Session report
- Focus areas and any lane added
- Proposals filed, promoted, rejected, or deferred
- Tasks claimed and their outcomes
- Review result and any follow-up tasks