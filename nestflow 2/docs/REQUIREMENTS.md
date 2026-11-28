# Requirements

## Must have (MVP)
1. **Auth and roles.** Admin and agent. Agents see only leads assigned to them; admins see the whole team.
2. **Lead capture.** Public accessible form (buyer, seller, relocation) creating a lead with a source tag.
3. **Lead management.** List, search, filter, edit. Fields: status, budget range, timeline, area of interest, source, assigned agent.
4. **Pipeline.** Stages: New, Contacted, Showing, Offer, Under Contract, Closed, Lost. Board view plus an accessible list/select alternative.
5. **Activity timeline.** Notes, calls, emails, status changes per lead.
6. **Tasks.** Follow-ups with due dates, "due today" and "overdue" views.
7. **Listings.** Mock CRUD; link listings to leads.
8. **Speed-to-lead.** On new lead: round-robin assign, create a first-contact task, notify the agent.
9. **Dashboard.** Leads by source, conversion by stage, average first-response time.

## Should have
10. Email templates with merge fields; logged sends.
11. CSV import and export.
12. Audit log of changes.
13. Duplicate detection by email or phone.

## Nice to have
14. Webhook intake for other forms.
15. Saved-search alerts.
16. Showings calendar.

## Non-functional
- **Accessibility:** WCAG 2.2 AA. axe in CI.
- **Security:** RLS on every table, server-side validation, rate limiting on public forms, no secrets in the repo.
- **Privacy:** consent stored as data (`consent_contact`, `consent_at`); messaging respects opt-out.
- **Performance:** Lighthouse mobile 90+ on public pages.
