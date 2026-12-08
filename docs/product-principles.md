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

## Props are not money (#253)

Non-goals, on every plan and pricing tier:

- No points, credits or currency attached to giving or receiving props.
- No redeemable rewards, gift cards or catalogues.
- No thresholds ("10 props unlocks…"), quotas or eligibility rules driven by props.
- No paid tier that adds any of the above. Pricing tiers sell layers (values, levels, conversations, reports, sign-in), never reward mechanics.

Why: symbolic recognition performs about as well as small cash, while award rules get gamed and demotivate people who were already doing well (Bareket-Bojmel et al. 2017; Gubler et al. 2016; Robinson et al. 2021). Source: `reports/Workplace feedback research and portability.md`, recommendation 7.

A request for points or rewards is answered with this section; changing it needs its own PR.

## Claims we do not make (#261)

Applies to the marketing site (`apps/web`), in-product copy (`apps/app`, `apps/auth`), emails (`packages/email`), docs and sales material.

Do not write:

- Praise-to-criticism ratios (for example "5:1" or "3:1"). The best-known ratio was withdrawn after its maths was shown to be wrong.
- "X% more engaged", "X times less likely to leave" or any retention or engagement multiplier presented as an effect of recognition. These figures come from vendor-funded surveys and show correlation.
- "Replaces performance reviews". Props are evidence a person can bring to a review; they are not a review process.
- "Builds a growth mindset". The effects found in schools are small and have not been shown at work.
- "Objective", "unbiased" or "meritocratic". Peer input carries the giver's bias, and calling a process meritocratic has been shown to increase bias.

Write instead:

- Say what the product does: "collect specific props from the people you work with", "keep them when you change jobs".
- When citing research, name the source and the setting it was done in.

Portability: any claim that props help in hiring is phrased as "evidence from entry-level and freelance markets suggests ...", never as a general result.

Before merging copy changes, search the diff for the phrases above.

Source: issue [#261](https://github.com/propsto/props.to/issues/261) and [`reports/Workplace feedback research and portability.md`](../reports/Workplace%20feedback%20research%20and%20portability.md), recommendation 18.

## Non-goals: props are never turned into pay (#266)

We do not build, and we decline when a customer asks for:

- A prop score or any single number per person computed from props. Counts measure how generous the givers are more than what the recipient did.
- Rankings of people or teams by props received or given.
- Forced distributions or quotas built on props.
- Bonus pools that colleagues allocate to each other through props. When peers rate each other for a share of a fixed pot, studies find sabotage and lower output.
- Any automatic formula from props to pay, bonus, promotion or rating. Automatic decisions about people raise legal exposure under GDPR, and bias enters when soft inputs are converted to pay.

What we offer instead:

- The organization's declaration of whether props inform performance reviews, shown to givers at the moment of writing (#262).
- A person choosing specific props as evidence for a review, with the giver's name kept (#263, #264; planned).
- Aggregate checks for admins of organizations that turn review use on (#265).

In sales conversations: "props.to keeps props as evidence a person can read and cite. It does not score, rank or pay people from them, and we will not add that."

For contributors: a PR that adds a per-person total, rank, score or pay export built from props is declined on this rule.

Source: issue [#266](https://github.com/propsto/props.to/issues/266) and [`reports/Workplace feedback research and portability.md`](../reports/Workplace%20feedback%20research%20and%20portability.md), recommendation 23.

## Conversations stay out of props reports and out of anything portable (#275)

Props and conversations are separate records. Props are recognition a person keeps; conversations are the organization's record of a corrective process. Mixing the two recreates the dual-purpose problem.

- Conversation data never appears in value or level reports, org distribution reports, review or "cite in review" packs, profile or hiring-manager views, personal exports, or anything sent to a third party. Conversation data means conversations, their steps, shared and internal notes, member replies, stages, outcomes, and whether a prop was attached to a conversation as evidence.
- Reports and exports read `Feedback` only. They must not select or filter on `Feedback.conversationId`, so a prop reads the same whether or not it was attached to a conversation.
- Conversation counts live only on the admin conversations overview (#274), as counts without member names.
- The conversation record belongs to the organization and does not travel with the member. A member reads the shared parts in the app while they are a member. This matches the privacy page (`apps/web/src/app/(default)/privacy/page.tsx`).
- Order of introduction: onboarding, tours, emails and marketing present features as praise first, then requests, then advice, then conversations. Conversations are never part of a member's first-run onboarding.

Why: when the same record serves recognition and correction, raters soften or distort it, and candour depends on people feeling safe that what they write stays in its lane (Toegel & Conger 2003; Frazier et al. 2017). Source: issue [#275](https://github.com/propsto/props.to/issues/275) and [`reports/Workplace feedback research and portability.md`](../reports/Workplace%20feedback%20research%20and%20portability.md), recommendation 33.

Where it stands today: the org distribution report (`packages/data/repos/org-report.ts`) reads feedback only and never touches conversations. The feedback repos never filter on `Feedback.conversationId`, but `getFeedback` and `getFeedbackForUser` (`packages/data/repos/feedback.ts`) use `include`, which returns every scalar field, `conversationId` included. A report or export must pick its fields explicitly and never serialize those results unchanged.

Authors of value and level reports (#236), the org distribution report (#257), "cite in review" (#263) and the free export (#280): check this section before merging.

## Conversations: the stages are a default order, not a promise (#272)

- The three stages (direct feedback, repeated without change, final conversation) are the usual order. A conversation can start at any stage and a stage can be repeated.
- props.to never states or implies that a set number of steps comes before any decision an organization makes about someone's employment. Copy must not say "three-step process", "step 1/2/3", "three strikes" or similar.
- Direct feedback is context, not a strike: copy and reports must not count it as a warning.
- A repeated step belongs to the same issue as the step before it; a different issue is a new conversation.
- Stage names are open to testing; names that describe the conversation ("the event", "the pattern", "where this leaves us") are candidates, not decided.

Why: a habitual ladder can read as an implied contract, regulators are separating informal steps from formal action, and three rungs is convention rather than evidence. Source: issue [#272](https://github.com/propsto/props.to/issues/272) and [`reports/Workplace feedback research and portability.md`](../reports/Workplace%20feedback%20research%20and%20portability.md), recommendation 30.

## What AI may not do (#287)

Today the only model call in the product generates form questions (`packages/forms/generate.ts`). No AI summary, AI moderation or AI scoring exists. These rules apply before any of that is built.

1. AI never produces a score, rank, rating or sentiment label for a person, and never an output meant to be read as a recommendation about pay, promotion, discipline or dismissal. Scores and recommendations about workers are where automated-decision and high-risk rules apply, and they turn props into the number #266 rules out.
2. A summary may only cover a person's own received props, is shown to that person first, and is extractive: themes with a count, each of which opens the exact props it came from, word for word. No generated sentences about the person, because a summariser that invents or omits puts words in a giver's mouth.
3. Conversations, their steps and internal notes are never summarised, classified or sent to a model. They are the organization's record of a corrective process and stay out of anything derived from props (see the conversations section above).
4. In moderation, AI may flag a prop for a human with a stated reason. It never approves, rejects, hides or escalates anything by itself, so every outcome has a person who decided it and can explain it.
5. Any summary a lead or admin can see carries the line: `Not intended for employment decisions.` A summary read by someone with power over the person is the one most likely to be used that way.
6. Every AI feature says where it was used, and a person can ignore or dismiss its output without consequence. People can only weigh model output they know is model output.

Why: summarisers still invent and omit content, even on benchmarks built to catch it (FaithBench), and scores or recommendations about workers fall under high-risk and automated-decision rules: the EU AI Act (Regulation (EU) 2024/1689), GDPR Art. 22 and NYC Local Law 144. This is research, not legal advice. Source: issue [#287](https://github.com/propsto/props.to/issues/287) and [`reports/Workplace feedback research and portability.md`](../reports/Workplace%20feedback%20research%20and%20portability.md), recommendation 45.

A pull request that adds a model call must say in its description which of these rules it touches.

## Things: no scores, votes or badges (#296)

Feedback about a thing (an organization entity or a person's own thing) is shown as what people wrote, who wrote it and when. These are non-goals and are not built, on any page, public or private:

- star averages or any average of rating or scale answers;
- vote, like or "helpful" counts on feedback items;
- computed badges ("top rated", "most loved", "verified") or rankings of things;
- a headline recommend score (NPS or similar).

A template may still ask a rating or scale question; each answer is shown with its item and is never rolled up.

If a response base is shown, write it as a count over a known denominator, for example "12 of 40 invited people answered". Never show a percentage or a count without its base, and never merge member and outside feedback into one number.

Why: voluntary ratings are skewed by who chooses to answer, early votes pull later ones, and public aggregates are regulated separately from individual reviews. Source: issue [#296](https://github.com/propsto/props.to/issues/296) and [`reports/Workplace feedback research and portability.md`](../reports/Workplace%20feedback%20research%20and%20portability.md), recommendation 54.

## Organization things stay with the organization

Feedback collected on an organization's entity (a product, project, event or service) belongs to the organization. It has no recipient person, so it is never part of anyone's personal record and does not move when a member leaves.

What can travel with a person:

- a contributor credit ("contributed to X as role"), once contributor credits exist (#297);
- items the organization has itself published or explicitly released.

Nothing else. Feedback about a person is the opposite case: it stays in that person's account when they leave.

This is fixed when the feedback is given, so the entity form says it before anyone submits.
