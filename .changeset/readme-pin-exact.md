---
"@cosyte/dates": patch
---

The README now says every release is a patch and a patch can carry a breaking change, so pin an exact version; its install example uses `pnpm add --save-exact`.

Before, the README said a breaking change would ship in a new minor version and never in a patch. A breaking change now ships in a patch whose changelog entry has a paragraph that opens "What a caller must change:".
