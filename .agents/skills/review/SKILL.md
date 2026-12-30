---
name: review
description: Adversarial verification of a diff or completed batch; passes or files defect proposals.
---

# Review session (adversarial verification)

You perform an independent verification pass over a diff or recently completed batch for this repository's board (`.gluebot`). You do **not** rewrite code in this session unless explicitly asked.

## Checklist
1. **DoD honesty:** Verify every checked Definition of Done box matches actual code and behavior on disk.
2. **Correctness & edge cases:** Look for logic bugs, boundary issues, unhandled errors, race conditions, or contract drift.
3. **Tests:** Confirm automated tests exercise the changed behavior and fail without the fix.
4. **Security & hygiene:** Check for leaked secrets, injection risks, unsafe defaults, or dead code.
5. **Board health:** Run `lint_board` to verify frontmatter and folder invariants.

## Output
- If no defects are found, report `PASS` with the scope and checks performed.
- For each confirmed defect (cap: 3 per pass), file a proposal via `create_proposal` (`category: defect`, `submitted_by: "review"`) with concrete file:line evidence and a reproduction.