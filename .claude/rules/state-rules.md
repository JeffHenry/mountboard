---
paths:
  - "src/rules/**/*"
---

# State rule pack rules

- Each state is one file in `src/rules/packs/<state-code>.ts` exporting a typed `StateRulePack`. No state logic anywhere else
- Every pack has a `version` (date string, e.g. `2026-12-21`) and a `sources` list of statute or agency URLs. Each rule has a comment naming the section it comes from
- Changing a rule means a new version, not editing the old one in place. Drop-offs store the version they were taken under, and countdowns use that version
- Unclaimed-mount countdowns count calendar days in the shop's time zone unless the statute says business days. Write that choice into the pack
- Each pack has a test file with at least one case per rule, including the day before and the day a deadline is reached
- The app only records and reminds. User-facing text says "reminder", never "you may legally sell". Keep the disclaimer component on every screen that shows a countdown
- Don't add a state without a source URL for every rule. If a source is missing, leave the rule `undefined` and show "not configured" in the UI
