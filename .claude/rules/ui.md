---
paths:
  - "src/app/**/*.tsx"
  - "src/components/**/*.tsx"
  - "src/features/**/components/**/*.tsx"
---

# UI rules

- Phone first. Design every shop screen at 375px wide, then widen. Tap targets at least 44px
- Intake must stay under two minutes: no field that isn't required by the shop's state or by the MVP scope is mandatory
- Use shadcn/ui components from `src/components/ui/` before writing new primitives. Style with Tailwind utilities; no inline `style` and no new CSS files without a reason
- Forms use React Hook Form with the feature's Zod schema, so client and server validate the same way. Show field errors next to the field
- Every input has a visible label. Every icon-only button has an `aria-label`. Color is never the only signal for status
- Server components fetch data. Client components receive props and handle interaction only
- The public status page (`src/app/s/[token]/`) shows stage, estimated window, balance and shared photos only. Never the customer's address, phone, or license and tag numbers
- Show loading and empty states for every list. Show money with `formatCents` from `src/lib/money.ts`
