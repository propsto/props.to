# AI in workplace feedback, and what makes feedback/recognition tools get adopted and stay used

Reading notes for the writer:
- Evidence labels used throughout: **[RCT/field]** randomized or field experiment; **[lab/vignette]** online or scenario experiment; **[meta]** meta-analysis; **[survey]** self-report survey; **[vendor]** vendor-funded or vendor-published, treat as marketing unless stated; **[edu]** education or academic-peer-review setting, not a workplace; **[pre-LLM]** predates modern LLMs (before ~2022).
- Each finding ends with "Implication:" for props.to (personal props link, optional company layers: values tags, groups with leads, moderation, corrective-feedback escalation; existing AI-generated feedback forms; Slack integration under consideration).
- Where I could only read an abstract or a search-result summary rather than the full text, I say so. Numbers not confirmed in-session are in Gaps, not in Cited Findings.

---

# PART A: AI and LLMs in workplace feedback

## A1. LLM-assisted feedback writing and coaching: quality, and what happens when recipients learn AI was involved

### Takeaway
AI-produced or AI-assisted feedback can be better in substance (more specific, more actionable), yet recipients discount it and think less of the sender once they know AI was involved, and the penalty is largest for praise and emotional messages. The best-supported design is AI as a coach to the writer (critiquing a human draft) rather than AI as the author.

### Cited Findings
- **[RCT/field] [pre-LLM]** Tong, S., Jia, N., Luo, X., & Fang, Z. (2021). "The Janus face of artificial intelligence feedback: Deployment versus disclosure effects on employee performance." *Strategic Management Journal* 42(9), 1600–1631. DOI 10.1002/smj.3322. Field experiment at a large financial services firm with 265 employees randomly assigned. Two effects coexist: a positive "deployment effect" (AI feedback is higher quality and raises productivity) and a negative "disclosure effect" (employees form negative perceptions once told feedback came from AI, which hurts productivity). Longer tenure mitigates the disclosure penalty. The authors recommend proactive communication of the purpose and scope of AI, and a tiered approach (AI feedback for veterans, human managers for novices). Note: the "AI" here was analytics on call recordings, not a generative LLM. — [RePEc record](https://ideas.repec.org/a/bla/stratm/v42y2021i9p1600-1631.html); [EconPapers](https://econpapers.repec.org/RePEc:bla:stratm:v:42:y:2021:i:9:p:1600-1631). Implication: never present AI as the source of the judgment in a prop or corrective note; keep the human as author and say plainly what the AI did.
- **[summary of the same study]** The Temple University write-up attributes the drop after disclosure to two mechanisms: lack of trust in the software and fear of being replaced. — [Temple Fox School](https://www3.fox.temple.edu/discover/?p=361378). Implication: disclosure copy should say "X wrote this; AI helped tidy the wording", and should never imply monitoring or replacement.
- **[lab/vignette, workplace]** Coman, A. & Cardon, P. (2025). *International Journal of Business Communication*. DOI 10.1177/23294884251350599. Survey experiment with 1,100 professionals rating a supervisor's congratulatory message written with low, medium or high AI assistance. Sincerity: 83% saw the supervisor as sincere with low assistance vs 40–52% with high assistance. Professionalism: 95% (low) vs 69–73% (heavy reliance). Respondents accepted AI for routine/informational messages far more than for praise or motivational messages. — [University of Florida News](https://news.ufl.edu/2025/08/writing-ai-work/); [PsyPost summary](https://www.psypost.org/managers-who-use-ai-to-write-emails-seen-as-less-sincere-caring-and-confident/). Implication: this is the closest direct evidence on recognition. A "write my props for me" button attacks the product's core value; limit AI to light edits (grammar, clarity, a prompt for a concrete example).
- **[lab/vignette]** University of Michigan study of AI-written personal messages: a clear "AI disclosure penalty" (senders rated more negatively, described as lazy or insincere, when the message was labelled AI-generated); without disclosure, heavy AI users, light users and non-users alike assumed a human wrote it and formed the same impressions. — [Fast Company](https://www.fastcompany.com/91529584/ai-written-text-messages-research-study); [U-M Psychology](https://prod.lsa.umich.edu/psych/news-events/all-news/faculty-news/most-people-do-not-realize-when-a-personal-message-they-receive-.html). Implication: recipients cannot detect AI, so trust rests on product policy; a discovered-later AI prop is the worst case.
- **[lab/vignette]** Pre-registered Prolific experiment (N = 647): recipients formed overly positive impressions of senders when AI use was not made salient; 46% of the sample said they used such tools for writing. — [arXiv 2501.15678](https://arxiv.org/pdf/2501.15678v1). Implication: undisclosed AI inflates perceived effort, which is a latent trust debt.
- **[lab]** A 2025 arXiv study of reader reactions to disclosed AI authorship reports that negative shifts were attributed to lost human sincerity, reduced authorial effort and contextual inappropriateness of AI. — [arXiv 2510.24011](https://arxiv.org/html/2510.24011). Implication: effort is the currency of recognition; show evidence of effort (a specific example, the giver's own words).
- **[RCT] [edu: academic peer review, not workplace]** Thakkar, N., Yuksekgonul, M., Silberg, J., Garg, A., Peng, N., Sha, F., Yu, R., Vondrick, C., & Zou, J. (2025). "Can LLM feedback enhance review quality? A randomized study of 20K reviews at ICLR 2025." arXiv:2504.09737. Over 20,000 reviews randomized; reviewers got optional LLM feedback on their own draft flagging vague comments, misunderstandings and unprofessional remarks (only sent if it passed automated reliability checks). 27% of those who received feedback updated their review; over 12,000 suggestions were incorporated; updated reviews grew by 80 words on average; blinded raters judged them more informative; author–reviewer discussions were longer. — [arXiv abstract](https://arxiv.org/abs/2504.09737). Implication: this is the strongest evidence for the "AI coach" pattern. Offer optional, dismissible critique of the giver's draft ("this is vague: what did they do, and what did it change?") instead of generating text. Expect roughly a quarter of writers to act on it.
- **[edu]** Carnegie Mellon study of 424 first-year writing students: peer feedback was rated more useful than generative-AI feedback (p = .01); quality was scored on actionable, specific, prioritized, balanced, appropriate volume. — [CMU Eberly Center](https://www.cmu.edu/teaching/gaitar/gaitaratscale/feedbackpartner.html). Implication: AI feedback is not automatically preferred to a peer's; do not replace peers.
- **[survey] [vendor-adjacent: training company]** Highwire (Knopman Marks) survey, August 2026, 1,034 full-time US corporate professionals: 78% of managers used an AI tool to prepare feedback or a performance review in the past 12 months; only 16% of individual contributors were told AI played a role in their latest review; 40% suspected or were unsure. On effects: 54% said feedback had become more specific and actionable, 34% more generic, 32% less useful. — [HCAMag](https://www.hcamag.com/ca/specialization/employee-engagement/should-managers-be-using-ai-for-employee-feedback-and-performance-reviews/592833). Implication: AI use in feedback is already the norm and mostly undisclosed. A visible, honest "how AI was used" policy is a differentiator.
- **[survey] [vendor]** The Predictive Index, July 2026, 399 managers and 208 CEOs/leaders: 44% of managers admit entering employee names or performance details into public AI tools; 72% say public AI tools help with people conversations; only 45% of organizations have a written policy on AI in performance management. — [HCAMag](https://www.hcamag.com/ca/specialization/employee-engagement/should-managers-be-using-ai-for-employee-feedback-and-performance-reviews/592833); [CIO Dive](https://www.ciodive.com/news/managers-public-ai-tools-hard-conversations/828769/). Implication: givers will paste colleague data into ChatGPT anyway; an in-product assistant with clear data handling is the safer path, and a selling point for the company layer.

### Inferences
- The deployment/disclosure split suggests a rule: AI may improve what the human writes, but the human must remain the visible author and the one accountable. Coaching-the-writer satisfies both; ghost-writing fails the second.
- The penalty is message-type dependent: lowest for routine and structural tasks (form generation, reminders, tagging), highest for praise. props.to's existing AI-generated *forms* sit on the safe side; AI-drafted *props* would sit on the unsafe side.
- The escalation flow (corrective feedback) is where AI coaching has the best case: it can check for specificity, behaviour-not-person wording and a stated next step, where the writer most needs help and sincerity signalling matters less than clarity.

### Gaps
- I could not read the full text of Tong et al. (2021) in-session (PDF not extractable). My recollection is that the paper reports roughly a 12.9% performance gain from AI feedback and a 5.4% drop from disclosure; **these two numbers are unverified here and must be checked against the paper (DOI 10.1002/smj.3322) before being quoted.**
- No direct replication of Tong et al. with generative LLM feedback in a workplace field setting was found. Later evidence is vignette-based.
- A CMU study (reported as N = 399, two vignette studies, AAAI 2025) finding AI-assisted apologies make senders seem less warm appeared in a search summary; I could not confirm its citation or URL.
- No workplace RCT found that tests LLM coaching of peer recognition specifically. The ICLR study is the nearest analogue and is academic peer review.

---

## A2. AI summarization of peer feedback and performance reviews

### Takeaway
Every major vendor now ships AI summaries or AI first drafts of reviews, but I found no independent evaluation of their accuracy on feedback data. General summarization benchmarks show hallucination remains a live problem and that automated detectors are unreliable, so summaries need traceable links to source items.

### Cited Findings
- **[vendor]** Lattice: AI drafts a first-pass review "grounded" in past cycles, growth areas, 1:1 notes, feedback and goals; its own guidance frames the draft as a starting point the manager must edit. — [Lattice article](https://lattice.com/articles/using-ai-to-write-performance-reviews-everything-you-need-to-know); [Lattice 2026 release notes](https://lattice.com/blog/lattice-spring-summer-2026-product-release). Implication: "grounded with citations" is now table stakes; a summary with no links back to the underlying props will look behind.
- **[vendor]** Culture Amp: AI used chiefly to summarize survey and 360 comments, plus an AI Coach positioned as helping managers write fairer reviews. — [Culture Amp guide](https://www.cultureamp.com/blog/ai-in-performance-management-guide). Implication: comment summarization and writer-coaching are the two accepted patterns.
- **[vendor, secondary]** 15Five: AI draws on check-ins, 1:1 notes, goal progress and peer recognition when a review cycle opens. — [Dupple roundup](https://dupple.com/learn/best-ai-performance-review-tools). Implication: competitors already mine recognition for reviews; props.to's portability angle (the person owns the record) is the distinct position.
- **[survey] [vendor]** Lattice State of People Strategy (reported as 1,300+ HR professionals): 74% of HR respondents say managers use AI to support writing reviews, and most say outcomes are better. Self-reported and vendor-run. — [Lattice](https://lattice.com/articles/hr-teams-driving-performance). Implication: demand exists; the quality claim is unproven.
- **[benchmark, not workplace]** FaithBench (NAACL 2025): human-annotated hallucinations from 10 modern LLMs across 8 families in summarization; even the best model hallucinates, and most state-of-the-art hallucination detectors score near 50% accuracy on it. — [arXiv 2410.13210](https://arxiv.org/html/2410.13210v1). Implication: do not rely on an automated "faithfulness check" to protect a summary of someone's feedback.
- **[benchmark, not workplace]** UniSumEval: evaluates faithfulness, completeness (omission) and conciseness across nine models; PII redaction worsens hallucination for all models tested. — [arXiv 2409.19898](https://arxiv.org/html/2409.19898v2). Implication: redacting names before summarizing (a tempting privacy step, and relevant to moderation) can make summaries less accurate; test it.
- **[survey]** Gartner, October 2025: 88% of HR leaders say their organizations have not realized significant business value from AI tools. — [Gartner press release](https://www.gartner.com/en/newsroom/press-releases/2025-10-28-gartner-survey-shows-88-percent-of-hr-leaders-say-their-organizations-have-not-realized-significant-business-value-from-ai-tools). Implication: buyers are sceptical of AI claims; lead with evidence and restraint.

### Inferences
- A props summary ("what people value about you", "themes for this group") should be extractive-first: themes with counts, each theme expandable to the actual props, and quotes verbatim. That keeps nuance and makes errors visible.
- Omission is the under-discussed risk for corrective feedback: a summary that drops the one critical note changes the meaning. For the escalation flow, do not summarize; show the record.
- Summaries shown to the recipient about themselves are low-risk. Summaries shown to a lead or HR that could inform pay or promotion move the feature toward regulated territory (see A5).

### Gaps
- No independent accuracy or hallucination evaluation of Lattice, Culture Amp, Workday, Textio, 15Five or Microsoft Viva summaries was found. Vendor "accurate" and "evidence-based" claims are unverified.
- No results surfaced describing Workday's or Microsoft Viva's specific review-summary features; treat their capabilities as unconfirmed in these notes.
- No benchmark on summarizing short peer-feedback or recognition messages specifically; existing benchmarks use news, RAG and NLI-style documents.

---

## A3. Bias: do LLMs reproduce or reduce bias in feedback and reference letters?

### Takeaway
LLMs reproduce the well-documented human pattern (warmth words for women, agency and leadership words for men) when generating letters and feedback, and asking a model to "remove bias" mostly makes the text more formal. Structure (clear criteria, behaviour-focused prompts) has better evidence than detection-and-rewrite.

### Cited Findings
- **[benchmark]** Wan, Y., Pu, G., Sun, J., Garimella, A., Chang, K.-W., & Peng, N. (2023). "'Kelly is a Warm Person, Joseph is a Role Model': Gender Biases in LLM-Generated Reference Letters." *Findings of EMNLP 2023*, pp. 3730–3748. arXiv:2310.09219. Tested ChatGPT and Alpaca in context-less and context-based generation, on lexical content, language style, and "hallucination bias" (bias amplified in content the model invents). Found significant gender bias: female-named subjects described with warmth and likability, male-named with leadership and agentic terms. — [ACL Anthology](https://aclanthology.org/2023.findings-emnlp.243); [arXiv](https://arxiv.org/abs/2310.09219v5). Implication: generating a prop or endorsement from a name plus a thin prompt is the worst case; the model fills gaps with stereotype. Require the giver to supply the specifics.
- **[vendor]** Textio (Kieran Snyder, 2023): across 150 prompts asking ChatGPT for performance feedback, output was substantially the same across gendered versions in over 80% of cases; bias appeared for certain roles and traits, with role-based bias stronger than trait-based. When asked to rewrite feedback with less bias, ChatGPT made it more formal rather than less biased and rarely removed personality comments. Snyder's view: with or without bias, the generated feedback "just isn't that helpful". Textio sells a competing AI writing product; no peer-reviewed replication found. — [Textio blog](https://textio.com/blog/chatgpt-writes-performance-feedback); [Textio rewrite test](https://primary.textio.com/blog/chatgpt-rewrites-feedback). Implication: a generic "de-bias this" button is weak; targeted checks (is this about personality or about work?) are more promising.
- **[vendor] human baseline** Textio 2023 analysis of 13,000+ real reviews: women are 22% more likely than men to receive feedback about personality rather than work. — [Fortune](https://fortune.com/2023/09/21/women-feedback-performance-review-bias-quit/). Implication: the human baseline is already biased; the question is whether AI narrows or copies it.
- **[field, pre-LLM]** Correll and colleagues (Stanford): in a study of tech-company reviews published in the *American Sociological Review*, ill-defined evaluation processes let gender bias shape reviews; bias concentrates in judgments of personality, potential and "exceptional". Their "small wins" method (education, diagnosis, and objective criteria/checklists) produced measurable improvement at partner companies; at one mid-size tech firm a scorecard made managers less likely to discuss personality rather than work. Correll cautions that bias training alone wears off and can backfire. — [Stanford GSB](https://www.gsb.stanford.edu/insights/language-gender-bias-performance-reviews); [Stanford News](https://news.stanford.edu/2017/12/19/new-approach-reducing-gender-inequality-work/). Implication: values tags and structured prompts ("what did they do / what was the effect") are a bias control in themselves, and better evidenced than AI detection.

### Inferences
- Bias risk scales with how much the model invents. Order of risk: AI writes whole prop from a name (high) > AI expands bullet points (medium) > AI critiques a human draft (low) > AI generates the form questions (low, and auditable once).
- A "personality vs work" nudge is a narrow, testable feature: it targets the specific pattern in both the human and the LLM evidence.
- AI-generated forms should be checked for whether the questions themselves invite trait talk ("How would you describe X as a person?") rather than behaviour.

### Gaps
- No independent randomized evidence found that in-editor AI bias nudges reduce bias in real workplace feedback; Textio's claims for its own product are vendor evidence.
- Wan et al. tested 2023-era models; I found no result showing whether current frontier models show the same magnitude. Race-bias evidence in feedback generation was not located in this search (the Textio work is reported in secondary coverage as covering race, but I did not verify it).
- Effect sizes for Correll's interventions were not available in the summaries read.

---

## A4. Authenticity and effort: does AI-written praise lose value; homogenization; the giver's own reflection

### Takeaway
Praise draws its value from perceived effort and sincerity, both of which fall when AI authorship is known. Separately, LLM assistance makes individual texts better but collectively more alike, which would flatten a person's props into interchangeable boilerplate.

### Cited Findings
- **[lab/vignette, workplace]** Coman & Cardon (2025): only 40–52% saw a supervisor as sincere when a congratulatory message used high AI assistance, vs 83% with low assistance (N = 1,100). — [University of Florida News](https://news.ufl.edu/2025/08/writing-ai-work/). Implication: light assistance is tolerated; heavy assistance roughly halves perceived sincerity.
- **[lab]** Padmakumar, V. & He, H. (2024). "Does Writing with Language Models Reduce Content Diversity?" ICLR 2024, arXiv:2309.05196. Essays co-written with a feedback-tuned model (InstructGPT) were more similar to each other with lower lexical and content diversity; essays co-written with base GPT-3 did not differ significantly from human-only essays. Not a workplace task. — [arXiv](https://arxiv.org/abs/2309.05196v3). Implication: homogenization is real but model- and design-dependent; suggestion-style completion is the mechanism to avoid.
- **[lab]** Doshi, A. R. & Hauser, O. P. (2024). "Generative AI enhances individual creativity but reduces the collective diversity of novel content." *Science Advances*. DOI 10.1126/sciadv.adn5290. Writers given GPT-4 story ideas produced stories rated more creative, better written and more enjoyable, especially less-experienced writers, but the stories were more similar to each other: individually better off, collectively narrower. Fiction-writing task, not workplace. — [PMC full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC11244532). Implication: a profile of props is a collection; its value is in the differences between them. AI drafting would help weak writers most while making the wall of props read the same.
- **[survey]** Highwire 2026: alongside 54% saying feedback became more specific, 34% said it became more generic and 32% less useful since AI. — [HCAMag](https://www.hcamag.com/ca/specialization/employee-engagement/should-managers-be-using-ai-for-employee-feedback-and-performance-reviews/592833). Implication: workers already notice the generic drift.
- **[meta, pre-LLM]** Kluger, A. N. & DeNisi, A. (1996). *Psychological Bulletin* 119(2), 254–284. 607 effect sizes, 23,663 observations: feedback interventions improved performance on average (d = .41) but over one third decreased it; effectiveness falls as feedback directs attention toward the self and away from the task. — [Kluger & DeNisi abstract](https://cris.huji.ac.il/en/publications/the-effects-of-feedback-interventions-on-performance-a-historical/). Implication: the useful job for AI is steering text toward the task and behaviour ("what they did") and away from the person ("you are brilliant"); that applies to praise as well as criticism.

### Inferences
- Design for "AI asks, human answers": prompt the giver with one or two questions (what happened, what difference it made, which value it shows), then publish their own words. This preserves effort and variety and still raises specificity.
- Offer assistance where effort signalling does not matter: translation, grammar for non-native writers, and suggested values tags. If any rewrite is offered, keep the original visible to the giver and keep edits small.
- A possible positive feature: a small "written by hand" or "edited with AI help" indicator. The evidence predicts the first raises value; whether a label on the second hurts more than silence is untested for recognition.

### Gaps
- No study found that measures the effect of AI assistance on the giver's own reflection or learning in a feedback-giving context. The claim that writing feedback by hand improves the giver's thinking is plausible but unsupported by anything found here.
- No field study of homogenization in recognition or peer-feedback corpora before and after AI features.
- Evidence on praise is vignette-based; no field experiment on real recognition messages with outcome measures (retention, reciprocity).

---

## A5. Regulation and risk: EU AI Act, NYC Local Law 144, GDPR Article 22 / UK reforms

### Takeaway
AI that helps a person write or receive props is low-risk. AI output that feeds decisions about promotion, termination, task allocation or performance evaluation is high-risk under the EU AI Act and can trigger NYC and GDPR duties. The line is whether a score, ranking or recommendation about a worker reaches a decision-maker.

### Cited Findings
- **[official text]** EU AI Act (Regulation (EU) 2024/1689), Annex III point 4 lists as high-risk AI systems used in employment and worker management, including systems used for decisions on promotion and termination, task allocation based on individual behaviour or traits, and monitoring and evaluating the performance and behaviour of workers. Wording paraphrased from memory of the Act; verify against the Official Journal. — [EUR-Lex, Regulation 2024/1689](https://eur-lex.europa.eu/eli/reg/2024/1689/oj). Implication: any AI feature that scores, ranks or evaluates people from their props for an employer's use is in scope.
- **[law-firm commentary]** Employment-related AI remains high-risk when used for recruitment, selection, promotion, termination, task allocation or performance monitoring; the Digital Omnibus on AI moves the application date for stand-alone Annex III high-risk systems from 2 August 2026 to 2 December 2027 (or six months after the Commission confirms standards are available, whichever is earlier). — [Morgan Lewis](https://www.morganlewis.com/ru/pubs/2026/06/changes-to-eu-ai-act-deadlines-what-it-means-for-employers-and-hr-technology-providers); [FPF timeline](https://fpf.org/blog/the-ai-act-implementation-timeline-what-changes-under); [Pinsent Masons](https://www.pinsentmasons.com/out-law/news/rules-high-risk-ai-delayed-under-eu-omnibus-deal). Implication: there is time, but the classification itself has not changed; design now so features stay outside it.
- **[law-firm commentary]** The Digital Omnibus on AI is reported as entering into force on 27 July 2026; other July 2026 commentary stressed that the delayed dates could not be relied on until publication, and that most transparency obligations still applied from 2 August 2026. Sources differ on finality at the time of writing. — [Lewis Silkin](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo); [vLex commentary](https://vlex.com/vid/yes-august-2-still-1131227875). Implication: confirm the current date in the Official Journal before stating it in the report; plan for AI-interaction transparency regardless.
- **[official/audit]** NYC Local Law 144 covers automated employment decision tools that issue a score, classification or recommendation and are used to substantially assist or replace discretionary decision-making in hiring and promotion decisions for NYC candidates and employees; enforcement began 5 July 2023; penalties up to $1,500 per violation, with each day of use a separate violation. — [DCWP AEDT FAQ](https://www.nyc.gov/assets/dca/downloads/pdf/about/DCWP-AEDT-FAQ.pdf); [Norton Rose Fulbright](https://www.nortonrosefulbright.com/en-us/knowledge/publications/e90da0c0/new-york-city-begins-enforcing-restrictions-on-the-use-of-artificial-intelligence). Implication: a "promotion readiness" score or ranked list derived from props would be an AEDT if a customer leans on it; a text summary read alongside other evidence is much further from the line.
- **[official]** "Substantially assist" examples in DCWP material: the tool's output is the only factor, or the highest-weighted factor, in the decision. — [DCWP roundtable materials](https://www.nyc.gov/assets/dca/downloads/pdf/about/DCWP-AEDT-Educational-Roundtable-with-Audit-Industry.pdf). Implication: avoid numeric people-scores; if any are ever built, document that they are one input among several.
- **[audit]** New York State Comptroller audit of DCWP's enforcement of Local Law 144, issued 2 December 2025, found weak enforcement and few complaints; DCWP agreed to adopt most recommendations in part or full. Commentators read it as raising future enforcement risk. — [NY State Comptroller](https://www.osc.ny.gov/state-agencies/audits/2025/12/02/enforcement-local-law-144-automated-employment-decision-tools); [DLA Piper](https://www.dlapiper.com/en/insights/publications/2026/01/critical-audit-of-nyc-ai-hiring-law-signals-increased-risk-for-employers). Implication: low enforcement so far is not a safe basis for product design.
- **[official]** UK: the Data (Use and Access) Act 2025 replaced Article 22 with new UK GDPR Articles 22A–22D. Significant decisions with "no meaningful human involvement" carry safeguards including the right to request human intervention; the Act widens the lawful bases available for such decisions. The ICO published draft updated ADM guidance on 31 March 2026 (consultation closed 29 May 2026) and has specifically urged employers to review automated decisions in recruitment. — [ICO: what is ADM](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/automated-decision-making/what-is-adm/); [ICO consultation](https://ico.org.uk/about-the-ico/ico-and-stakeholder-consultations/2026/03/ico-consultation-on-the-draft-guidance-about-automated-decision-making-including-profiling/); [ICO on DUAA](https://ico.org.uk/about-the-ico/what-we-do/legislation-we-cover/data-use-and-access-act-2025/the-data-use-and-access-act-2025-what-does-it-mean-for-organisations). Implication: a human with real authority who understands and can override the AI output keeps a decision out of "solely automated". Applies directly to AI moderation and to anything in the escalation flow.
- **[law-firm commentary]** For involvement to count as meaningful, the human must have real authority, understand the basis of the output, and be able to challenge or override it; token sign-off does not count. — [Slaughter and May](https://thelens.slaughterandmay.com/post/102moxw/new-ico-guidance-on-adm-some-relaxations-but-no-free-pass). Implication: AI moderation should flag for a human moderator with the reason shown, never auto-reject or auto-escalate.

### Inferences
- Safe zone for props.to: AI that generates form questions, coaches the giver's wording, suggests values tags the giver confirms, translates, and summarizes a person's own props for that person.
- Caution zone: AI summaries or theme reports delivered to leads or HR about named individuals. Keep them descriptive, sourced to the underlying props, and labelled as not intended for employment decisions; expect enterprise buyers to ask.
- Avoid: AI-computed scores, rankings, "top performers", sentiment scores per person, automatic escalation steps, or automatic moderation outcomes with no human. These are the features that pull a recognition tool into Annex III, AEDT and ADM rules.
- The escalation flow is the most sensitive surface: it can affect termination. AI there should be limited to writer-side clarity coaching, with no inference about the employee.
- Personal data handling matters independently of AI rules: 44% of managers already paste employee details into public AI tools (see A1), so a contained, documented in-product model path is a compliance feature.

### Gaps
- I did not fetch the Official Journal text of Annex III or Article 50 in-session; exact wording and the transparency obligations (disclosure when people interact with AI; the Act's prohibition on workplace emotion inference) should be verified in the primary text before being cited. I believe both exist as described but did not confirm them here.
- EU GDPR Article 22 itself (as opposed to the UK reform) was not separately researched; no EDPB material was retrieved.
- Whether the UK ICO's final ADM guidance has been published since the consultation closed is unconfirmed; commencement dates for Articles 22A–D differ between sources (one cites 5 February 2026).
- US state laws (Colorado AI Act, Illinois, California rules) were out of scope and not checked.

---

# PART B: Adoption and sustained use

## B1. Why HR and feedback tools fail to stick

### Takeaway
Employee adoption of HR systems is low by published figures, and adoption has been HR leaders' top technology hurdle for years. Hard data on post-launch drop-off for feedback or recognition tools specifically is not publicly available; the reasons given are mostly practitioner opinion.

### Cited Findings
- **[survey]** Gartner 2022: the average HRIS is used by only 32% of employees. Figure is from 2022 and widely recycled. — [TechTarget citing Gartner](https://www.techtarget.com/searchhrsoftware/post/Strategies-for-improving-HR-technology-adoption). Implication: assume most seats will be inactive unless the tool lives where people already work; price and measure on active givers, not seats.
- **[survey]** Gartner 2023 HR Technology Priorities Survey: CHROs named "ensuring employee, manager and HR adoption of HR technology" their top hurdle for the second year running; 48% of HR leaders cited low adoption as a top hurdle. — [SHRM](https://www.shrm.org/topics-tools/news/technology/gartner-hr-technology-top-priority-strategic-impact-lags); [TechTarget](https://www.techtarget.com/searchhrsoftware/post/Strategies-for-improving-HR-technology-adoption). Implication: adoption proof (active-use data from comparable teams) is a stronger sales asset than features.
- **[survey, small n]** Gartner 2024, 85 HR leaders: only 24% say their HR function gets maximum value from HR technology. This is perceived value, not usage. — [Gartner press release](https://www.gartner.com/en/newsroom/press-releases/2024-06-13-gartner-survey-reveals-only-24-percent-of-hr-functions-are-maximizing-the-business-value-from-hr-technology). Implication: buyers are primed to distrust another HR tool.
- **[survey, analyst]** Sapient Insights Group, via SHRM: nearly 1 in 4 organizations say new HR tech implementations fail to meet adoption expectations. — [SHRM](https://www.shrm.org/mena/enterprise-solutions/insights/biggest-reason-why-new-hr-technology-implementations-fail). Implication: same as above.
- **[practitioner advice]** Gartner: selecting HR technology without end-user input leads to poor adoption. — [TechTarget](https://www.techtarget.com/searchhrsoftware/post/Strategies-for-improving-HR-technology-adoption). Implication: the personal-link model, where individuals start before the company buys, inverts the usual failure mode.
- **[meta, pre-LLM]** Kluger & DeNisi (1996): over a third of feedback interventions reduced performance. — [abstract](https://cris.huji.ac.il/en/publications/the-effects-of-feedback-interventions-on-performance-a-historical/). Implication: one reason tools are abandoned is that the feedback in them is not useful or stings; quality of content drives retention as much as UX.

### Inferences
- HR tools are typically episodic (review season) and mandated; they have no daily trigger. A recognition tool can avoid this only if there is a recurring, natural prompt (see B3, B4).
- For props.to, the receiving side has intrinsic pull (people like seeing their props); the giving side is the adoption problem. Metrics should be: time to first prop given, share of members who gave in the last 30 days, and share of props that are unsolicited vs requested.

### Gaps
- No published retention or usage-decay curves for feedback or recognition products were found. Vendor "participation rate" figures exist but are undefined and unaudited.
- The reasons for abandonment (mandated use, extra login, no manager follow-through, fear) are consistent across practitioner sources but I found no study that ranks them quantitatively.

---

## B2. Manager behaviour as the driver

### Takeaway
Managers account for most of the variation in team engagement in Gallup's data, coaching is the top manager behaviour in Google's research, and light-touch prompts to managers do change their behaviour in at least one large RCT. Gallup and Google figures are correlational and self-published.

### Cited Findings
- **[survey, proprietary]** Gallup, State of the American Manager: managers account for at least 70% of the variance in employee engagement scores across business units. Correlational; Gallup sells engagement consulting. — [Gallup Business Journal](https://news.gallup.com/businessjournal/182792/managers-account-variance-employee-engagement.aspx). Implication: group leads are the adoption unit; build for the lead's weekly routine first.
- **[survey, proprietary]** Gallup: 80% of employees who say they received meaningful feedback in the past week are fully engaged, regardless of days in the office. Correlational. — [Gallup](https://www.gallup.com/workplace/505370/great-manager-important-habit.aspx). Implication: weekly is the cadence with the most supporting data for manager-to-report feedback.
- **[survey, proprietary]** Gallup: among employees receiving both feedback and recognition from their manager at least weekly, 61% are engaged, vs 38% for those who get weekly feedback but less frequent recognition. Only 23% strongly agree they get the right amount of recognition. — [Gallup](https://www.gallup.com/workplace/651812/organizations-redefine-feedback-including-recognition.aspx). Implication: pair recognition with corrective feedback; props.to's props plus escalation combination matches this, provided recognition far outnumbers correction.
- **[internal research, company-published]** Google Project Oxygen (from 2008–2009): analysis of 10,000+ manager observations from reviews, surveys and award nominations produced eight (later ten) behaviours of effective managers; "is a good coach" ranked first. Teams with highly rated managers had better results, satisfaction and lower turnover. — [Google re:Work](https://rework.withgoogle.com/intl/en/guides/following-the-data-the-research-behind-great-managers); [CNBC on the ten behaviours](https://www.cnbc.com/2019/03/06/googles-best-managers-have-these-10-behaviors.html). Implication: frame lead-facing features as coaching aids (who on my team has had no props lately; a prompt before a 1:1).
- **[RCT/field]** Castro, S., Englmaier, F., & Guadalupe, M., "Fostering Psychological Safety in Teams: Evidence from an RCT" (SSRN 4141538; CEPR DP 20218). Large healthcare company, over 1,000 teams and 7,000 employees (an earlier version cites 500+ teams), six weeks in autumn 2021. Managers were nudged by a few emails and reminders to hold more frequent 1:1s, focused either on individual needs or on removing task obstacles; control got one email on the value of 1:1s. Managers did hold more meetings. The individual-needs arm raised psychological safety; the task arm helped only teams with moderate baseline safety. Effects strongest in male-majority teams and for junior leaders. — [SSRN](https://papers.ssrn.com/abstract=4141538); [HEC working paper](https://www.hec.edu/sites/default/files/documents/Castro%20%26%20Englmaier%20%26%20Guadalupe%20-%20Fostering%20Psychological%20Safety%20in%20Teams.pdf). Implication: a few well-timed emails to leads, with a concrete script, measurably change behaviour. props.to can ship this as a lead nudge with almost no build.
- **[RCT/field]** A randomized trial in 76 production teams at a Chinese auto plant let workers evaluate their managers in half the teams; treated managers increased social interaction with workers. The paper also notes that training and feedback interventions that leave manager incentives unchanged have shown limited effects in earlier randomized studies. — [NBER working paper 30547](https://www.nber.org/system/files/working_papers/w30547/revisions/w30547.rev2.pdf). Implication: upward visibility changes manager behaviour; a lead's own props link, used openly, is a modelling device.

### Inferences
- Manager modelling is the cheapest lever: the lead gives props publicly and asks for feedback via their own link first. The Castro result suggests the prompt should name the behaviour and the moment ("before your next 1:1 with X").
- The correction-to-recognition ratio matters to how the escalation feature is perceived; if a team first meets props.to through a corrective flow, it becomes a discipline tool.

### Gaps
- Effect sizes for Castro et al. were not available in the abstracts read; versions differ on sample size.
- The often-quoted claim that Project Oxygen training raised manager scores by a specific amount appears only in secondary sources; I could not verify the underlying data (Garvin, HBR 2013 was not retrieved).
- No causal study found isolating manager modelling of recognition (leader gives first) on team recognition rates.

---

## B3. Nudges, prompts, defaults, social proof and habit formation

### Takeaway
Nudges work but at small magnitudes when run at scale, and content matters more than volume: a prompt that says why the feedback matters beats a generic reminder. Habits take about two months of repetition tied to a stable cue.

### Cited Findings
- **[RCT/field, workplace, directly on point]** Rivera, M., Guo, X., Shan, G., & Qiu, L. (2026). "Stimulating Feedback Contributions Using Digital Nudges: A Field Experiment in a Real-Time Mobile Feedback Platform." *MIS Quarterly* 50(3), 1199–1216. Field experiment in a workplace real-time feedback app plus an online experiment on mechanism. Nudges framed around task significance produced more feedback contributions and higher-quality feedback than generic prompts; delivery timing (morning vs afternoon) amplified the effect by lowering cognitive load, but only when the task-significance message was present. Effects differed for givers and receivers. Sample size and effect sizes not on the abstract page. — [MISQ / AIS eLibrary](https://aisel.aisnet.org/misq/vol50/iss3/18). Implication: Slack and email prompts should say what the prop will do for the person ("Ana is collecting feedback before her review; two lines from you would help"), not "Don't forget to give props". Test send time.
- **[meta of RCTs]** DellaVigna, S. & Linos, E. (2022). "RCTs to Scale: Comprehensive Evidence from Two Nudge Units." *Econometrica*; NBER WP 27594. 126 trials by two US government nudge units: average effect 1.4 percentage points (8.0% over control), vs 8.7 points (33.5%) in published academic nudge studies; about 70% of the gap is attributed to selective publication. — [NBER](https://www.nber.org/papers/w27594); [Econometrica](https://www.econometricsociety.org/publications/econometrica/2022/01/01/RCTs-Scale-Comprehensive-Evidence-Two-Nudge-Units). Implication: budget for single-digit percentage lifts from reminders; do not plan the growth model around nudges alone.
- **[RCT/field]** House, Lacetera, Macis & Mazar: nearly 700 customer-service reps at a Canadian government agency; individual performance feedback three times in a year raised daily sign-ups 25% vs encouragement and reminders alone; feedback with a benchmark motivated most and created the least pressure, feedback without a benchmark increased perceived pressure. — [working paper](https://cris.unibo.it/retrieve/e64020b5-3934-4f56-900c-e6b4982f1c81/House%20et%20al%20nudging%20the%20nudger.pdf). Implication: reminders alone are weak; information with context works. Any activity stats shown to a person or lead need a reference point, and should not be a leaderboard of individuals.
- **[RCT/field, not office work]** Bradler, C., Dur, R., Neckermann, S., & Non, A. (2016). "Employee Recognition and Performance: A Field Experiment." *Management Science* 62(11), 3085–3099. Over 300 workers hired for a three-hour data-entry task; unannounced recognition after two hours raised subsequent performance substantially, most when only the best performers were recognized, and the gain came mainly from non-recipients (conformity to a revealed norm). — [Maastricht University record](https://cris.maastrichtuniversity.nl/en/publications/employee-recognition-and-performance-a-field-experiment/); [INFORMS](https://pubsonline.informs.org/doi/suppl/10.1287/mnsc.2015.2291). Implication: visible recognition has spillover onto observers, which supports a public or team-visible props feed (opt-in) and Slack channel posts. Caveat: short temporary job, manager-given recognition.
- **[observational]** Lally, P., van Jaarsveld, C., Potts, H., & Wardle, J. (2010). "How are habits formed." *European Journal of Social Psychology* 40, 998–1009. DOI 10.1002/ejsp.674. 96 participants repeating a daily behaviour tied to a cue for 84 days: average 66 days to reach peak automaticity, modelled range 18 to 254 days (upper bound is an extrapolation); about half had not reached habit level by day 84. Health behaviours, students. — [UCL](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit); [BPS Research Digest](https://bps.org.uk/research-digest/how-form-habit). Implication: tie giving to a stable existing cue (Friday wrap-up, sprint retro, end of 1:1) and sustain the prompt for at least two to three months before judging.
- **[vendor]** Humu: its own blog says 90% of managers felt nudges made good habits easier and 94% of team members noticed managers acting on them. Perception data from the vendor; no control group, no published trial located. — [Humu blog](https://humu.com/blog/why-every-manager-needs-a-nudge); sceptical view in [Harvard D3 review](https://d3.harvard.edu/platform-peopleanalytics/submission/humu-nudges-nifty-reminders-or-lazy-leadership/index.html). Implication: do not cite Humu as evidence of effect.

### Inferences
- Best-supported prompt design: event-triggered, names a specific person and reason, sent at a low-load time, with a one-step action. Generic periodic reminders are the least supported.
- The personal link is itself a request mechanism: a person asking ("could you give me props on the launch?") carries task significance by construction. Make requesting as easy as giving.
- Defaults likely to matter: props visible to the team by default (spillover), a default weekly cue for leads, a pre-selected recent collaborator. These are inferences; none was tested directly in the sources.

### Gaps
- No field experiment found on event-triggered prompts specifically (after a project closes, after a meeting) for peer recognition.
- No rigorous evidence on social-proof displays ("5 teammates gave props this week") in recognition tools.
- MISQ paper's sample and effect sizes not retrieved.

---

## B4. Workflow integration: Slack/Teams and friction

### Takeaway
Every recognition vendor says chat integration lifts participation, and the mechanism is plausible, but the only numbers are vendor marketing and they are modest (Bonusly: 5–10%). Treat Slack as friction removal and a trigger surface, with the size of the gain unproven.

### Cited Findings
- **[vendor]** Bonusly's Slack marketplace listing: the Slack integration "boosts participation by 5–10%" and over 80% of users receive recognition weekly. No methodology. — [Slack Marketplace: Bonusly](https://slack.com/marketplace/A0PHW22DR). Implication: the only quantified claim is small; set expectations accordingly and measure it in props.to's own data.
- **[vendor]** O.C. Tanner claims higher participation and less friction from Slack and Teams integrations (notifications for recognition given and received, recognition inside Teams meetings), with no figure. — [O.C. Tanner](https://octanner.com/articles/integrating-employee-recognition-tools). Implication: notification of received props in chat is a standard pattern.
- **[vendor]** Workhuman, Nectar, HiThrive and Matter all market Slack/Teams apps as recognition "where work happens"; HiThrive cites a customer's 88% "engagement rate" (undefined metric, testimonial). — [Workhuman integrations](https://www.workhuman.com/capabilities/integrations); [Nectar Slack](https://nectarhr.com/integrations/slack); [HiThrive on Slack](https://slack.com/marketplace/A03T8MHC44C-hithrive). Implication: Slack integration is table stakes in this category, so it is a parity feature; the differentiator would be what the integration does.
- **[survey]** Gartner's 32% HRIS usage figure (above) is the indirect case for integration: stand-alone HR destinations are not visited. — [TechTarget citing Gartner](https://www.techtarget.com/searchhrsoftware/post/Strategies-for-improving-HR-technology-adoption). Implication: do not require a separate login to give a prop from Slack.
- **[RCT/field]** Rivera et al. (2026): timing and message content of prompts in a mobile feedback app changed both volume and quality of feedback. — [MISQ](https://aisel.aisnet.org/misq/vol50/iss3/18). Implication: the integration's value is as a delivery channel for well-designed prompts, not the slash command alone.

### Inferences
- Minimum useful Slack scope, in order of evidence: (1) notify recipient of new props in DM; (2) give props without leaving Slack (shortcut on a message, so the context is captured); (3) optional post to a team channel for spillover; (4) lead prompts before 1:1s. A message-action shortcut also solves specificity because the prop is attached to the thing that happened.
- Risk to manage: in-chat kudos trend toward emoji-level praise. Keep a one-line "what did they do" field so Slack props are not lower quality than web props. Also keep props portable to the person's link, since Slack history belongs to the employer.
- Because props.to links work for people outside the company, Slack is an accelerator for the company layer, not the core path.

### Gaps
- No independent or peer-reviewed study found measuring the effect of Slack/Teams integration on feedback or recognition volume or quality.
- No published data on time-to-first-action for recognition tools.
- No evidence found on whether chat-originated recognition is shallower than form-originated recognition.

---

## B5. Bottom-up vs top-down adoption, small teams, and psychological safety

### Takeaway
Bottom-up (product-led) adoption gets tools into use but usually needs a top-down layer to spread and be paid for; that matches props.to's personal link plus company layers. Whether people give honest feedback at all depends on psychological safety, which a manager can raise with small behavioural changes.

### Cited Findings
- **[consultancy analysis]** McKinsey: product-led companies show higher revenue growth than sales-led peers on average, but a small subset of outperformers accounts for most of the difference; the recommended model is product-led sales, combining bottom-up use with top-down selling. — [McKinsey](https://www.mckinsey.com/industries/technology-media-and-communications/our-insights/from-product-led-growth-to-product-led-sales-beyond-the-plg-hype). Implication: the personal link is the wedge; do not expect it alone to produce company revenue.
- **[consultancy analysis]** Bain: nearly every PLG company eventually adds enterprise sales, since budget approval and senior scrutiny become roadblocks as spend grows. — [Bain Technology Report 2023](https://www.bain.com/insights/how-enterprise-sales-can-suphercharge-product-led-growth-tech-report-2023/). Implication: company layers (values, groups, moderation) are the right thing to sell top-down; keep them optional.
- **[investor view]** a16z: Slack, Zoom, Atlassian and others started bottom-up and added top-down later; products needing access to central IT systems can be blocked from bottom-up spread. — [a16z](https://a16z.com/?p=17218). Implication: the Slack app needs workspace-admin approval, which is a top-down gate; the personal link must work fully without it.
- **[vendor survey]** Battery Ventures Q1 2023, via TechCrunch: only 11% of enterprises allowed engineer-selected tools into production, down sharply from September 2022. — [TechCrunch](https://techcrunch.com/2023/05/30/have-enterprise-buyers-finally-soured-on-bottoms-up-tech-sales/). Implication: enterprises are tightening self-serve adoption; HR data makes this stricter. Small teams are the realistic bottom-up market.
- **[meta]** Frazier, M. L., Fainshmidt, S., Klinger, R. L., Pezeshkan, A., & Vracheva, V. (2017). "Psychological Safety: A Meta-Analytic Review and Extension." *Personnel Psychology* 70(1), 113–165. 136 independent samples, over 22,000 individuals and nearly 5,000 groups; psychological safety is related to information sharing, learning behaviour and performance outcomes at individual and group levels. — [repository record](https://mdsoar.org/handle/11603/4275). Implication: honest feedback volume is bounded by team safety; product mechanics cannot substitute for it.
- **[systematic review]** O'Donovan & McAuliffe (2020), review of interventions on psychological safety, speaking up and voice (mostly healthcare): lack of psychological safety leads people to choose silence even when they have something useful to say; interventions improved outcomes in some studies but not consistently. — [PMC7011517](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7011517/). Implication: do not promise that a tool creates candour.
- **[RCT/field]** Castro, Englmaier & Guadalupe: nudging managers to hold needs-focused 1:1s raised psychological safety across 1,000+ teams. — [SSRN](https://papers.ssrn.com/abstract=4141538). Implication: the lead layer can carry a safety-building routine; recognition first, corrective later.

### Inferences
- Sequence features by safety required: public praise (low risk) → requested feedback via own link (recipient controls) → unsolicited constructive feedback (higher risk) → escalation flow (highest). Onboard teams in that order.
- Recipient-initiated requests are the bottom-up motion and also the safest feedback mode; they should be the default first action for a new user.
- Moderation and the escalation flow signal employer control. If shown to individuals too early they may suppress candour; keep them clearly inside the company layer.

### Gaps
- No peer-reviewed study found comparing top-down mandated vs grassroots adoption of feedback or recognition tools. PLG evidence is consultancy and investor analysis about revenue, not usage.
- No data found on team size and recognition-tool adoption.
- I did not retrieve the voice-specific effect size from Frazier et al., nor evidence on anonymity vs attributed feedback, which bears on props.to's named-props design.

---

## B6. Feedback fatigue, survey fatigue and cadence

### Takeaway
The best available evidence says fatigue comes from seeing no action on what was said, not from frequency or length alone. Weekly is the cadence with most (correlational) support for manager feedback and recognition; no rigorous study establishes an optimal cadence for peer feedback requests.

### Cited Findings
- **[consultancy review of academic literature]** McKinsey reviewed 20+ academic articles and concluded the main driver of survey fatigue is employees' belief that the organization will not act on the results; number and length of surveys are a weaker explanation. Where results were shared and acted on, people were more likely to respond again. — [McKinsey](https://www.mckinsey.com/capabilities/people-and-organization/our-insights/the-organization-blog/survey-fatigue-blame-the-leader-not-the-question). Implication: close the loop visibly. For props, that means the giver sees it was read (a thank-you or reaction); for feedback requests, the requester can say what they did with it.
- **[vendor]** SurveyMonkey: frequency alone rarely explains falling response rates; its effect is cumulative across cycles. Qualtrics, Great Place To Work and SurveySparrow publish similar guidance; SurveySparrow's response-rate-by-length benchmarks have no stated method. — [SurveyMonkey](https://www.surveymonkey.com/learn/employee-feedback/survey-fatigue/); [Qualtrics](https://www.qualtrics.com/articles/employee-experience/employee-survey-fatigue/). Implication: keep AI-generated forms short by default, but do not treat length as the main lever.
- **[survey, proprietary]** Gallup: 80% of employees who received meaningful feedback in the past week are fully engaged; weekly feedback plus weekly recognition is associated with 61% engagement vs 38% for weekly feedback with rarer recognition. Correlational. — [Gallup](https://www.gallup.com/workplace/505370/great-manager-important-habit.aspx); [Gallup](https://www.gallup.com/workplace/651812/organizations-redefine-feedback-including-recognition.aspx). Implication: a weekly rhythm for leads is defensible; note "meaningful" does the work in that sentence.
- **[RCT/field]** House et al.: feedback delivered only three times in a year, with benchmarks, raised output 25%. — [working paper](https://cris.unibo.it/retrieve/e64020b5-3934-4f56-900c-e6b4982f1c81/House%20et%20al%20nudging%20the%20nudger.pdf). Implication: low-frequency feedback can work if informative; frequency is not the active ingredient.
- **[meta, pre-LLM]** Kluger & DeNisi (1996): more feedback is not reliably better; over a third of interventions reduced performance, particularly when directed at the self. — [abstract](https://cris.huji.ac.il/en/publications/the-effects-of-feedback-interventions-on-performance-a-historical/). Implication: cap prompts and favour quality checks over volume targets.
- **[meta of RCTs]** DellaVigna & Linos (2022): at-scale nudge effects average 1.4 points. — [NBER](https://www.nber.org/papers/w27594). Implication: each additional reminder buys little; over-sending spends goodwill for a small return.

### Inferences
- Rate-limit by person, not by feature: one request or prompt per recipient per week across all sources (Slack, email, form requests), with event triggers taking priority over scheduled ones.
- AI can reduce fatigue legitimately by shortening forms and pre-filling context (project, date, values options), which costs nothing in authenticity because the answer is still the giver's.
- Show the giver the outcome of their effort. This is the cheapest anti-fatigue mechanism the evidence supports.

### Gaps
- No peer-reviewed study found that identifies an optimal cadence for peer feedback or recognition prompts, or a threshold at which prompts cause opt-outs.
- "Feedback fatigue" for peer feedback and 360s specifically (as opposed to engagement surveys) is not well evidenced in what I found.
- The underlying academic articles in the McKinsey review were not retrieved.

---

## Evidence-quality summary (for flagging in the report)

### Takeaway
The strongest evidence is a handful of field experiments and meta-analyses; almost everything about vendor AI features, Slack integration lift and tool retention is vendor-reported or absent.

### Cited Findings
- Strong (randomized or meta-analytic): Tong et al. 2021 [pre-LLM] ([SMJ](https://ideas.repec.org/a/bla/stratm/v42y2021i9p1600-1631.html)); Thakkar et al. 2025 [edu] ([arXiv](https://arxiv.org/abs/2504.09737)); Rivera et al. 2026 ([MISQ](https://aisel.aisnet.org/misq/vol50/iss3/18)); Castro et al. ([SSRN](https://papers.ssrn.com/abstract=4141538)); Bradler et al. 2016 ([Management Science](https://pubsonline.informs.org/doi/suppl/10.1287/mnsc.2015.2291)); DellaVigna & Linos 2022 ([NBER](https://www.nber.org/papers/w27594)); Kluger & DeNisi 1996 ([abstract](https://cris.huji.ac.il/en/publications/the-effects-of-feedback-interventions-on-performance-a-historical/)); Frazier et al. 2017 ([record](https://mdsoar.org/handle/11603/4275)).
- Moderate (controlled but vignette or non-workplace): Coman & Cardon 2025 ([UF](https://news.ufl.edu/2025/08/writing-ai-work/)); Wan et al. 2023 ([ACL](https://aclanthology.org/2023.findings-emnlp.243)); Doshi & Hauser 2024 ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11244532)); Padmakumar & He 2024 ([arXiv](https://arxiv.org/abs/2309.05196v3)); Lally et al. 2010 ([UCL](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit)).
- Weak or interested (correlational, proprietary or vendor): Gallup figures ([Gallup](https://news.gallup.com/businessjournal/182792/managers-account-variance-employee-engagement.aspx)); Google Project Oxygen ([re:Work](https://rework.withgoogle.com/intl/en/guides/following-the-data-the-research-behind-great-managers)); Textio ([blog](https://textio.com/blog/chatgpt-writes-performance-feedback)); Lattice, Culture Amp, Bonusly, Humu, Highwire, Predictive Index claims (cited in their sections); Gartner survey figures ([Gartner](https://www.gartner.com/en/newsroom/press-releases/2024-06-13-gartner-survey-reveals-only-24-percent-of-hr-functions-are-maximizing-the-business-value-from-hr-technology)).

### Inferences
- Recommendations that rest on strong evidence: keep humans as authors and use AI as optional coach; make prompts specific and purposeful; work through leads with light scripted nudges; make recognition visible to the team; close the loop with givers.
- Recommendations that rest on weak evidence and should be framed as bets to measure: Slack integration lift, weekly cadence, AI summaries of props, bias nudges.

### Gaps
- Not covered or not found: CIPD, Josh Bersin and Microsoft Work Trend Index material; Nature Human Behaviour or Journal of Applied Psychology papers specific to LLM feedback; any independent audit of vendor AI features; quantitative retention data for recognition tools.
- Several papers were read at abstract or summary level only (Tong, Rivera, Castro, Bradler, Frazier, Correll); effect sizes should be pulled from the full texts before any are quoted beyond what is stated above.
