# Props.to pilot data agreement

**DRAFT for founder review. Not agreed with Cresteo yet.**

This page sets out who owns the feedback collected during the props.to pilot, what happens when an employee leaves, and what happens when the pilot ends. It applies to the pilot company, Cresteo (`cresteo.com`).

Every statement marked **Fact** describes what the product does today (as of main on 2026-10-17). Every statement marked **Decision** is a proposal the founder needs to confirm or change before Cresteo signs.

## 1. Who owns feedback

- **Fact.** Each piece of feedback to a person belongs to the personal account of the person who received it (`Feedback.userId`, the recipient). The organization is an optional tag (`organizationId`). Feedback about a team or a thing (a product, an event) has no person as recipient and stays with the organization. The company name, group name and the recipient's role at the time are copied into the feedback record, so the record still reads correctly if the org or group is later deleted.
- **Fact.** By default only two people can open a piece of feedback: the recipient (once it is approved) and the sender who wrote it under their name. Anonymous feedback stores no sender, so the person who wrote it cannot open it again.
- **Fact.** Giving feedback takes a props.to account. A signed-out visitor is asked to sign in before the form shows, on every kind of link. A named prop is tied to the giver's account and carries that account's name; the giver cannot type another one on the form. That name is the one the account's owner entered: props.to checks that they control the email address (or Google account), not who they are. An anonymous prop is written while signed in and still stores no account, name or email.
- **Fact.** People outside the company, such as clients, can write to an employee only if the company allows outside feedback for everyone, or has marked the employee's client or project group as open to it. Their feedback waits for an admin's approval, with one case apart: feedback to the company's only OWNER/ADMIN has nobody to approve it. Through a client or project group it is then refused; when the company allows outside feedback for everyone it is delivered without review. Each prop to an employee also keeps the names of the clients and projects the employee was on when it was written.
- **Fact.** A company can open one more reader. When its admin answers "Yes" to "Do props inform performance reviews?" (Settings), company OWNERs and ADMINs get a Feedback page listing approved feedback to employees given through the company's links: who gave what to whom, with a CSV download. It lists only feedback whose form said, before the giver submitted, that admins can read it. That is recorded on each piece of feedback, so feedback written before the answer was "Yes", or before that notice existed, stays closed, and a form that did not carry the notice cannot produce listed feedback: the submission is refused and the giver is asked to reload. Everyone whose feedback can be listed there is therefore told beforehand; on a company link whose feedback is not listed (a Private link, an advice request, a team link) the form still states the company's answer. Feedback through a link marked Private, advice requests, and feedback through personal (non-company) links are never listed. Opening the page or downloading the file is written to the company's audit log.
- **Fact.** Anonymous feedback on that page shows the text and the recipient, never a giver: none is stored. It is listed apart from named feedback, by month, with no id or time of day. In a small team the content or the timing of a round can still suggest who wrote something; the product cannot prevent that.
- **Fact.** When moderation is on for an org (the default), company OWNERs and ADMINs see the text of pending feedback in the moderation queue so they can approve or reject it. A moderator never sees pending feedback addressed to themselves. Rejected feedback stays in the database and the recipient never sees it.
- **Fact.** When feedback becomes visible to the recipient (on submit when moderation is off, on approval when it is on), the product emails the recipient's account email. For non-anonymous feedback that email carries the first 200 characters of the first text answer and the sender's name. For pilot users the account email is the work address, so a copy of that text lands in, and is kept by, the company's mail system. Anonymous feedback emails carry no text and no sender.
- **Fact.** Anonymous feedback stores no sender account, name or email. The product does not record IP addresses with feedback or audit entries.
- **Decision.** Proposed wording for Cresteo: "Feedback is the employee's personal record. The company can moderate feedback given through its links. If the company declares that props may inform reviews, its admins can also read and download approved feedback to employees given through its links from that day on, except through links marked private and advice requests, and givers are told so before they write. Notification emails to the employee's work address include a short preview of the feedback and the sender's name, so the company's mail system holds a copy of that preview." Confirm this is acceptable to Cresteo.
- **Decision.** Should the notification email drop the feedback preview and sender name for org feedback during the pilot, so no feedback text reaches company mail? That would let the wording above say the company keeps no copy. Today the preview is sent.

## 2. When an employee leaves

What happens today when an admin removes a member from the org (Members page):

- **Fact.** Their org membership, org-scoped username (the org URL `/<org>/<user>` stops working) and group memberships are removed.
- **Fact.** Their org feedback links are paused, not deleted. Links the company set up for everyone ("managed links") move to the admin who removed them. A removed member cannot resume, pause or delete org links.
- **Fact.** All feedback they already received, and all feedback they gave under their name, including feedback through the company's links, stays on their personal account and they can still read it. It is not deleted. Feedback they gave anonymously was never tied to their account, so they cannot read it, before or after leaving.
- **Fact.** Feedback they gave or received that is listed on the company's Feedback page stays there after they leave, marked "not a current member", for as long as the organization exists. The giver's name shown is the one frozen on the feedback when it was written; the recipient's is the current name on their account. Deleting the organization removes the company's access; the personal copies remain.
- **Fact.** Feedback still awaiting moderation when they leave stays pending. Company moderators can still approve or reject it.
- **Fact.** Approving it after they leave still sends the notification email, with the preview and sender name, to their old work address. That mailbox is often disabled or forwarded to a manager.
- **Fact.** Removal is recorded in the org audit log (`MEMBER_REMOVED`) with who did it and when.
- **Fact.** Their props.to account stays open. If they only ever signed in with their work Google account, they lose access once the company disables that account. A password or passkey still works. A personal email can be saved during onboarding, but sign-in does not use it yet.
- **Decision.** Should pending feedback for a departed employee be approved, rejected or left alone by default? Today it is left to the moderators.
- **Decision.** Should employees be told to set a password before they leave so they keep access to their feedback? Or is losing access with the work account acceptable for the pilot?

## 3. When the pilot ends

- **Fact.** The product has no way for a company or a user to delete an organization or delete an account, and no export of everything: a person can export the props they received, and admins can download the Feedback page's list (section 1). Self-service deletion and export are deferred (see `.github/PILOT_READINESS.md`). Anything below is done by the founder by hand.
- **Fact.** If the founder deletes an organization with the existing repo function (`deleteOrganization`), the following are deleted with it: memberships, settings, invites, categories, audit log and the org's slugs. Feedback stays on each recipient's personal account, with the org tag cleared and the company name kept in the snapshot. Org links lose their org tag and become personal links of their owners, so any still active would then show on the owner's public profile; pause them first. Today this delete fails while the org still has groups, so groups have to be removed first.
- **Fact.** A user account that has received feedback cannot be deleted. The database blocks it (`Feedback_userId` foreign key is `RESTRICT`). Deleting a person's data means deleting their feedback first, by hand.
- **Decision.** Default at pilot end: (a) keep everything running, (b) delete the org and leave employees' personal accounts and feedback in place, or (c) delete the org and every account created for the pilot, including feedback. The schema is built for (b). Confirm with Cresteo.
- **Decision.** Notice period and deadline: how long before deletion users are told, and how many days after the pilot ends the data is gone.
- **Decision.** Whether users get an export before deletion. There is no export feature, so it would be a manual dump per person.
- **Decision.** Where the data lives (hosting provider and region), backup retention, and who is the contact for data requests. Fill in the real values before sending this.

## Sign-off

| Party              | Name                | Date       |
| ------------------ | ------------------- | ---------- |
| props.to (founder) | Leonardo Giovanetti | 2026-11-06 |
| Cresteo            |                     |            |
