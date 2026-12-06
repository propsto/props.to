# Product principles

Rules and non-goals every product change must respect. Each section names the issue it came from.

## No leaderboards, no public prop counts, no receiving streaks (#252)

Props are evidence about a person's work, not a score.

- Nothing in the product ranks people: no leaderboard, no "top receivers" or "top givers", no ordering of people by how many props they have.
- How many props a person has received is shown to that person only. Public profiles, org pages, team pages and emails to other people never show a per-person count.
- No streaks, badges or milestones for receiving props.
- Showing the props themselves, with the owner's consent, is fine. It is the comparison between people that harms.

Why: public recognition helps, rank comparison lowers performance in cooperative teams and for people in the lower half (Blader et al.; Ashraf et al. 2014). Source: `reports/Workplace feedback research and portability.md`, recommendation 6.

Where it stands today: public pages (`apps/app/src/app/(public)`) list a person's links and show no counts. Known exception to review: the org admin Links table (`org/[orgSlug]/admin/links`) shows responses per member link to org admins.

A change that adds a count, an ordering or a comparison of people needs this section changed first, in its own PR.
