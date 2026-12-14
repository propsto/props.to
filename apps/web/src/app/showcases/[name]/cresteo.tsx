"use client";

import { useEffect, useRef } from "react";
import Image, { type StaticImageData } from "next/image";
import {
  motion,
  MotionConfig,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { SpeechBubbles } from "@propsto/ui/molecules/speech-bubbles";
import clientForm from "./shots/client-form.png";
import clientPage from "./shots/client-page.png";
import conversationCounts from "./shots/conversation-counts.png";
import conversationLead from "./shots/conversation-lead.png";
import conversationMember from "./shots/conversation-member.png";
import giveProps from "./shots/give-props.png";
import leadNudges from "./shots/lead-nudges.png";
import moderation from "./shots/moderation.png";
import myCategory from "./shots/my-category.png";
import peopleFeedback from "./shots/people-feedback.png";
import peopleFeedbackAnonymous from "./shots/people-feedback-anonymous.png";
import received from "./shots/received.png";
import shakaInAction from "./shots/shaka-in-action.png";
import starterHumble from "./shots/starter-humble.png";

// The sign-in page's bubble colors (dark theme), each with a tint that reads
// as text on the navy background
interface Accent {
  fill: string;
  ink: string;
  on: string;
}
const AMBER: Accent = { fill: "#996600", ink: "#ffd978", on: "#ffffff" };
const PINK: Accent = { fill: "#ad1f58", ink: "#ff8fbd", on: "#ffffff" };
const INDIGO: Accent = { fill: "#3226d9", ink: "#a9a4ff", on: "#ffffff" };
const GREEN: Accent = { fill: "#19e653", ink: "#5cf08a", on: "#020817" };
const TEAL: Accent = { fill: "#1fad8e", ink: "#5fe3c6", on: "#020817" };
const GREY: Accent = { fill: "#a6a6a6", ink: "#d4d4d8", on: "#020817" };

const SHAKA = [
  {
    name: "Straightforward",
    line: "Clear, direct and on-time communication. No surprises.",
    accent: AMBER,
  },
  {
    name: "Humble",
    line: "We don't have all the answers, we build them together.",
    accent: PINK,
  },
  {
    name: "Accountable",
    line: "Your word matters, your actions matter more.",
    accent: INDIGO,
  },
  {
    name: "Kind",
    line: "Act with kindness, we are in this together.",
    accent: GREEN,
  },
  {
    name: "Approachable",
    line: "Open and accessible to clients and colleagues.",
    accent: TEAL,
  },
] as const;

// The invented team the stories follow: enough to read any story on its own
const CAST = [
  {
    name: "Irene",
    role: "Leads the Northbay account",
    category: "Solver",
    accent: GREEN,
  },
  { name: "Bruno", role: "Works on Atlas", category: "Solver", accent: AMBER },
  {
    name: "Lia",
    role: "Works on Atlas and Reporting",
    category: "Builder",
    accent: PINK,
  },
  {
    name: "Nico",
    role: "Looks after the old billing system",
    category: "Builder",
    accent: INDIGO,
  },
  {
    name: "Sofi",
    role: "Joined six weeks ago, on Reporting",
    category: "Starter",
    accent: TEAL,
  },
  {
    name: "Paula",
    role: "People and Operations",
    category: "Wizard",
    accent: GREY,
  },
] as const;

const PROJECTS = [
  ["Atlas", "rebuilding the portal where patients book appointments"],
  ["Reporting", "monthly dashboards for the clinics"],
  ["Legacy Systems", "keeping the old billing platform running"],
] as const;

// Moves its children against the scroll: the larger the depth, the further
// they travel while the block crosses the screen
function Parallax({
  depth,
  className,
  children,
}: Readonly<{
  depth: number;
  className?: string;
  children: React.ReactNode;
}>): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(
    scrollYProgress,
    [0, 1],
    still ? [0, 0] : [depth, -depth],
  );
  return (
    <div ref={ref} className={className}>
      {/* Full height, so a background layer sized in percent has something to measure against */}
      <motion.div className="h-full" style={{ y }}>
        {children}
      </motion.div>
    </div>
  );
}

function Reveal({
  delay = 0,
  className,
  children,
}: Readonly<{
  delay?: number;
  className?: string;
  children: React.ReactNode;
}>): React.ReactElement {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-12% 0px" }}
      transition={{ duration: 0.6, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}

// A real screenshot in a browser frame
function Frame({
  src,
  alt,
  address,
  priority,
}: Readonly<{
  src: StaticImageData;
  alt: string;
  address: string;
  priority?: boolean;
}>): React.ReactElement {
  return (
    <figure className="overflow-hidden rounded-xl border border-white/10 bg-white shadow-2xl shadow-black/50">
      <div className="flex items-center gap-2 border-b border-zinc-200 bg-zinc-100 px-4 py-2.5">
        <span aria-hidden className="size-2.5 rounded-full bg-zinc-300" />
        <span aria-hidden className="size-2.5 rounded-full bg-zinc-300" />
        <span aria-hidden className="size-2.5 rounded-full bg-zinc-300" />
        <span className="ml-3 truncate rounded-md border border-zinc-200 bg-white px-3 py-0.5 font-sans text-xs text-zinc-500">
          {address}
        </span>
      </div>
      <Image
        src={src}
        alt={alt}
        sizes="(min-width: 1024px) 820px, 100vw"
        placeholder="blur"
        priority={priority}
        className="h-auto w-full"
      />
    </figure>
  );
}

// One step of a story: a screen, and beside it the part of the story that
// screen shows. The text stays next to a tall screen while it scrolls past,
// then leaves with it. The scroll settles on each step (see the page's effect)
function Scene({
  title,
  shot,
  children,
}: Readonly<{
  title: string;
  shot: React.ReactNode;
  children: React.ReactNode;
}>): React.ReactElement {
  return (
    <div
      data-step=""
      className="grid scroll-mt-24 gap-8 lg:grid-cols-12 lg:gap-16"
    >
      <Reveal className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start lg:group-data-[flip]:order-2">
        <h3 className="mb-3 text-balance font-cal text-2xl tracking-wide text-[var(--ink)] md:text-3xl">
          {title}
        </h3>
        <div className="space-y-4 text-lg leading-relaxed text-zinc-300">
          {children}
        </div>
      </Reveal>
      <Parallax depth={28} className="lg:col-span-8">
        {shot}
      </Parallax>
    </div>
  );
}

// A story: what happened between people, then one Scene per screen
function Story({
  number,
  accent,
  kicker,
  title,
  intro,
  flip,
  children,
}: Readonly<{
  number: number;
  accent: Accent;
  kicker: string;
  title: string;
  intro: React.ReactNode;
  flip?: boolean;
  children: React.ReactNode;
}>): React.ReactElement {
  return (
    <section
      data-step=""
      data-flip={flip ? "" : undefined}
      className="group relative px-6 py-20 md:py-28"
      style={
        {
          "--fill": accent.fill,
          "--ink": accent.ink,
          "--on": accent.on,
        } as React.CSSProperties
      }
    >
      <div className="mx-auto max-w-7xl">
        <Reveal className="mb-16 max-w-3xl md:mb-24">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-[var(--fill)] px-3 py-1 font-sans text-xs font-semibold uppercase tracking-wider text-[var(--on)]">
            Story {number} · {kicker}
          </p>
          <h2 className="mb-6 text-balance font-cal text-4xl tracking-wide text-white md:text-5xl">
            {title}
          </h2>
          <div className="space-y-4 text-xl leading-relaxed text-zinc-300">
            {intro}
          </div>
        </Reveal>
        {/* The first step shares the screen with the story's opening, so the
            scroll settles on the story, not on that step */}
        <div data-scenes="" className="space-y-20 md:space-y-32">
          {children}
        </div>
      </div>
    </section>
  );
}

export function CresteoShowcase(): React.ReactElement {
  const still = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const bubblesY = useTransform(scrollY, [0, 900], still ? [0, 0] : [0, 280]);
  const titleY = useTransform(scrollY, [0, 900], still ? [0, 0] : [0, -140]);
  const titleFade = useTransform(scrollY, [0, 520], [1, 0]);

  // When the scroll stops just short of the next section or story step, glide
  // onto it. Only ahead, in the direction of travel: a step never pulls the
  // reader back, which CSS scroll-snap does to anyone using a mouse wheel
  useEffect(() => {
    let last = window.scrollY;
    let direction = 1;
    let timer: number | undefined;
    const settle = (): void => {
      const ahead = [
        ...document.querySelectorAll<HTMLElement>(
          "[data-step]:not([data-scenes] > :first-child)",
        ),
      ]
        .map(
          el =>
            el.getBoundingClientRect().top -
            parseFloat(getComputedStyle(el).scrollMarginTop),
        )
        .filter(
          gap =>
            gap * direction > 2 && gap * direction < window.innerHeight * 0.3,
        );
      if (ahead.length === 0) return;
      window.scrollBy({
        top: direction > 0 ? Math.min(...ahead) : Math.max(...ahead),
        behavior: still ? "auto" : "smooth",
      });
    };
    const onScroll = (): void => {
      if (window.scrollY !== last) direction = window.scrollY > last ? 1 : -1;
      last = window.scrollY;
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 140);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, [still]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-theme="dark"
        className="relative overflow-x-clip bg-[#020817] font-inter text-zinc-100"
      >
        <motion.div
          aria-hidden
          className="fixed inset-x-0 top-0 z-50 h-1 origin-left"
          style={{
            scaleX: scrollYProgress,
            background: `linear-gradient(90deg, ${AMBER.fill}, ${PINK.fill}, ${INDIGO.fill}, ${GREEN.fill}, ${TEAL.fill})`,
          }}
        />

        {/* Opening */}
        <header
          data-step=""
          className="relative flex min-h-screen items-center overflow-hidden px-6"
        >
          <motion.div className="absolute inset-0" style={{ y: bubblesY }}>
            <SpeechBubbles />
          </motion.div>
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,8,23,0.92)_0%,rgba(2,8,23,0.6)_55%,rgba(2,8,23,0.15)_100%)]"
          />
          <motion.div
            className="relative mx-auto max-w-4xl py-28 text-center"
            style={{ y: titleY, opacity: titleFade }}
          >
            <p className="mb-8 font-cal text-lg tracking-wider text-zinc-300">
              Cresteo <span className="mx-2 text-zinc-500">×</span> Props.to
            </p>
            <h1 className="mb-8 text-balance font-cal text-5xl tracking-wide text-white md:text-7xl">
              Feedback that sounds like Cresteo
            </h1>
            <p className="mx-auto max-w-2xl text-balance text-xl leading-relaxed text-zinc-300">
              Six short stories about people at Cresteo helping each other get
              better, with respectful and sincere feedback. Each one runs on the
              SHAKA, the Categories and the escalation path you already wrote.
              Props.to gives them a place to happen.
            </p>
            <p className="mt-14 font-sans text-xs uppercase tracking-[0.3em] text-zinc-400">
              Scroll
            </p>
          </motion.div>
        </header>

        {/* SHAKA */}
        <section data-step="" className="relative px-6 py-24 md:py-32">
          <div className="mx-auto max-w-6xl">
            <Reveal className="mx-auto mb-16 max-w-3xl text-center">
              <h2 className="mb-6 text-balance font-cal text-4xl tracking-wide text-white md:text-5xl">
                It starts with the words you already use
              </h2>
              <p className="text-lg leading-relaxed text-zinc-300">
                The SHAKA is loaded as Cresteo&apos;s values. Every note of
                thanks can name the dimension it shows, and every hard
                conversation names the one it is about. Nobody has to learn a
                new vocabulary.
              </p>
            </Reveal>
            <Parallax depth={28}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
                {SHAKA.map((value, index) => (
                  <Reveal
                    key={value.name}
                    delay={index * 0.08}
                    className="h-full"
                  >
                    <div
                      className="relative h-full rounded-3xl p-6"
                      style={{
                        backgroundColor: value.accent.fill,
                        color: value.accent.on,
                      }}
                    >
                      <p className="font-cal text-6xl leading-none">
                        {value.name[0]}
                      </p>
                      <p className="mt-4 font-cal text-xl tracking-wide">
                        {value.name}
                      </p>
                      <p className="mt-2 min-h-[3lh] text-sm leading-snug">
                        {value.line}
                      </p>
                      <span
                        aria-hidden
                        className="absolute -bottom-2 left-8 size-5 rotate-45 rounded-sm"
                        style={{ backgroundColor: value.accent.fill }}
                      />
                    </div>
                  </Reveal>
                ))}
              </div>
            </Parallax>
          </div>
        </section>

        {/* Who is who */}
        <section data-step="" className="relative px-6 py-24 md:py-32">
          <div className="mx-auto max-w-6xl">
            <Reveal className="mx-auto mb-14 max-w-3xl text-center">
              <h2 className="mb-6 text-balance font-cal text-4xl tracking-wide text-white md:text-5xl">
                First, who is who
              </h2>
              <p className="text-lg leading-relaxed text-zinc-300">
                The stories follow one Cresteo account team and its client. We
                made them up, so the stories could be specific.
              </p>
            </Reveal>
            <div className="grid gap-5 lg:grid-cols-3">
              <Reveal className="h-full">
                <div className="h-full rounded-3xl border border-white/10 bg-white/[0.04] p-7">
                  <p className="mb-3 font-sans text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    The client
                  </p>
                  <h3 className="mb-2 font-cal text-2xl tracking-wide text-white">
                    Northbay Health
                  </h3>
                  <p className="text-base leading-relaxed text-zinc-300">
                    A group of clinics. Emma runs clinic operations there and is
                    the person Cresteo talks to.
                  </p>
                  <p className="mb-3 mt-7 font-sans text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    What Cresteo does for them
                  </p>
                  <ul className="space-y-3 text-base leading-snug text-zinc-300">
                    {PROJECTS.map(([name, what]) => (
                      <li key={name}>
                        <span className="font-semibold text-white">{name}</span>
                        : {what}.
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
              <div className="grid gap-5 sm:grid-cols-2 lg:col-span-2">
                {CAST.map((person, index) => (
                  <Reveal
                    key={person.name}
                    delay={index * 0.06}
                    className="h-full"
                  >
                    <div className="flex h-full items-center gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5">
                      <span
                        aria-hidden
                        className="flex size-12 shrink-0 items-center justify-center rounded-full font-cal text-2xl"
                        style={{
                          backgroundColor: person.accent.fill,
                          color: person.accent.on,
                        }}
                      >
                        {person.name[0]}
                      </span>
                      <div className="min-w-0">
                        <p className="font-cal text-xl tracking-wide text-white">
                          {person.name}
                          <span className="ml-2 rounded-full border border-white/15 px-2 py-0.5 align-middle font-sans text-xs font-medium tracking-normal text-zinc-300">
                            {person.category}
                          </span>
                        </p>
                        <p className="text-sm leading-snug text-zinc-400">
                          {person.role}
                        </p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
            <Reveal>
              <p className="mx-auto mt-10 max-w-2xl text-center text-sm leading-relaxed text-zinc-400">
                Starter, Builder, Solver and Wizard are your four Categories.
              </p>
            </Reveal>
          </div>
        </section>

        <Story
          number={1}
          accent={AMBER}
          kicker="Straightforward"
          title="The Tuesday heads-up"
          intro={
            <>
              <p>
                Lia works on Atlas, the patient portal Cresteo is rebuilding for
                Northbay&apos;s clinics. A demo is set for Friday. On Tuesday
                she sees that the appointment sync, the piece that copies
                bookings into each clinic&apos;s calendar, will not be ready.
              </p>
              <p>
                She says so that same day and brings two ways to recover.
                Northbay moves the demo, and nobody is surprised on Friday.
              </p>
            </>
          }
        >
          <Scene
            title="Bruno puts it on the record"
            shot={
              <Frame
                src={giveProps}
                alt="Bruno writing props to Lia, with Straightforward and Accountable ticked and what both look like for a Builder"
                address="props.to/cresteo/lia.ferrari/props"
                priority
              />
            }
          >
            <p>
              Bruno, her teammate on Atlas, opens Lia&apos;s link. Instead of a
              blank box, the form asks two things: what did she do, and what did
              it change.
            </p>
            <p>
              He ticks Straightforward and Accountable. The form shows what both
              mean for a Builder, Lia&apos;s Category, in the words of your own
              document.
            </p>
          </Scene>
          <Scene
            title="Lia keeps it"
            shot={
              <Frame
                src={received}
                alt="Lia's received list, each note tagged with SHAKA dimensions and filters for each one"
                address="props.to/feedback"
              />
            }
          >
            <p>
              The note lands in Lia&apos;s list, next to everything else people
              have thanked her for. Each one carries its SHAKA dimensions, so
              she can look at one at a time.
            </p>
            <p>What Bruno wrote belongs to Lia. It stays on her account.</p>
          </Scene>
        </Story>

        <Story
          number={2}
          accent={PINK}
          kicker="Humble"
          title="Sofi's first dashboard"
          flip
          intro={
            <p>
              Sofi joined Cresteo six weeks ago as a Starter. Her first piece of
              client work is a monthly dashboard for Northbay&apos;s clinics.
              Before it goes out she asks Lia, a Builder on the same project, to
              review her queries. Together they find a number that was counted
              twice.
            </p>
          }
        >
          <Scene
            title="Lia names what Sofi did"
            shot={
              <Frame
                src={starterHumble}
                alt="The form with Humble ticked, showing what Humble looks like for a Starter"
                address="props.to/cresteo/sofi.mendez/props"
              />
            }
          >
            <p>
              Lia writes it down: “You asked for a review of the dashboard
              queries before they went to the client, instead of after.” She
              ticks Humble, and right there the form shows what Humble looks
              like for a Starter: “Listens actively and learns with curiosity.”
            </p>
            <p>That sentence comes from your own document.</p>
          </Scene>
          <Scene
            title="Sofi knows what is expected of her"
            shot={
              <Frame
                src={myCategory}
                alt="Sofi's page showing her Category, Starter, with mindset, focus, behavior, perceived attitudes, visible impact and challenges"
                address="props.to/org/cresteo"
              />
            }
          >
            <p>
              She can open her own Category any day: the mindset, the focus, the
              behavior, and the challenges that prepare the jump to Builder.
            </p>
          </Scene>
          <Scene
            title="Your wording, kept in one place"
            shot={
              <Frame
                src={shakaInAction}
                alt="The admin page where People and Operations write what each SHAKA dimension looks like for a Starter"
                address="props.to/org/cresteo/admin/levels"
              />
            }
          >
            <p>
              People and Operations write what each SHAKA dimension looks like
              in each Category. That is “SHAKA in action”: twenty cells, edited
              here, changed whenever you like.
            </p>
          </Scene>
        </Story>

        <Story
          number={3}
          accent={GREEN}
          kicker="Kind"
          title="Friday, four names"
          intro={
            <p>
              Irene leads the Northbay account. Bruno, Lia, Nico and Sofi work
              on its projects. Kindness is easier to practise when something
              reminds you who has not heard from you.
            </p>
          }
        >
          <Scene
            title="The page asks one question"
            shot={
              <Frame
                src={leadNudges}
                alt="Irene's list of the people she leads, with when she last gave each of them props"
                address="props.to/org/cresteo"
              />
            }
          >
            <p>
              On Friday Irene opens Cresteo&apos;s page and sees the four of
              them, with when she last told each one something good. Bruno,
              thirteen days ago. Lia, Nico and Sofi, not yet.
            </p>
            <p>
              It asks a question. It does not set a quota or keep a score. Props
              or a conversation are one click away.
            </p>
          </Scene>
        </Story>

        <Story
          number={4}
          accent={TEAL}
          kicker="Approachable"
          title="The client says it too"
          flip
          intro={
            <p>
              Emma runs clinic operations at Northbay, Cresteo&apos;s client.
              The night the new patient portal went live, Bruno stayed on the
              call until her night shift could log in. She wants Cresteo to
              know.
            </p>
          }
        >
          <Scene
            title="Northbay has its own page"
            shot={
              <Frame
                src={clientPage}
                alt="The Northbay client page listing its projects, one of them closed, and the Cresteo people on each"
                address="props.to/cresteo/northbay"
              />
            }
          >
            <p>
              It lists Northbay&apos;s projects and the Cresteo people on each,
              so Emma finds Bruno without knowing how Cresteo is organised.
            </p>
            <p>When a project closes, its team link stops taking feedback.</p>
          </Scene>
          <Scene
            title="Emma writes under her own name"
            shot={
              <Frame
                src={clientForm}
                alt="Emma, the client, writing to Bruno with Client or customer already selected"
                address="props.to/cresteo/bruno.acosta/props"
              />
            }
          >
            <p>
              She signs in with her own account, so the note has a real sender.
              Props.to already marks her as a client.
            </p>
          </Scene>
          <Scene
            title="Paula reads it first"
            shot={
              <Frame
                src={moderation}
                alt="The moderation queue with Emma's note to Bruno waiting for approval"
                address="props.to/org/cresteo/admin/moderation"
              />
            }
          >
            <p>
              Nothing from outside reaches a person before People and Operations
              approve it. Paula checks the note is about the work and approves
              it.
            </p>
            <p>
              Only then does it reach Bruno, filed under Northbay and the Atlas
              project.
            </p>
          </Scene>
        </Story>

        <Story
          number={5}
          accent={GREY}
          kicker="People and Operations"
          title="Review season, with everything in one place"
          intro={
            <p>
              It is December and Paula, in People and Operations, is preparing
              reviews. Today the Team Feedback workflow in Slack is where these
              notes arrive.
            </p>
          }
        >
          <Scene
            title="One page, and everyone knows about it"
            shot={
              <Frame
                src={peopleFeedback}
                alt="The Feedback page for admins listing who gave what to whom, with a client or project filter and a CSV download"
                address="props.to/org/cresteo/admin/feedback"
              />
            }
          >
            <p>
              Paula opens one page: who gave what to whom through Cresteo&apos;s
              links, with the SHAKA dimension, how the giver knows the person,
              and the client and project. She filters by Northbay and downloads
              the file.
            </p>
            <p>
              Nobody finds out afterwards. Every form says it before the person
              writes: “Cresteo has declared that props may be read as input to
              performance reviews.” And each time this page is opened, the audit
              log records who opened it.
            </p>
          </Scene>
          <Scene
            title="Anonymous stays anonymous"
            shot={
              <Frame
                src={peopleFeedbackAnonymous}
                alt="The anonymous list: text and recipient by month, with no giver"
                address="props.to/org/cresteo/admin/feedback?view=anonymous"
              />
            }
          >
            <p>
              Anonymous notes are listed apart, by month, with the text and who
              it was for. No name is kept, so there is none to show.
            </p>
          </Scene>
        </Story>

        <Story
          number={6}
          accent={INDIGO}
          kicker="Accountable"
          title="A late export, said the same day"
          flip
          intro={
            <>
              <p className="border-l-2 border-white/20 pl-4 italic text-zinc-200">
                “No one should find out about a problem in their exit
                conversation.”
              </p>
              <p>
                Nico looks after Northbay&apos;s old billing system. An export
                he owed the client on Monday arrives on Thursday, and nobody at
                Cresteo knew until the client asked. Irene, who leads the
                account, talks to him that same day.
              </p>
            </>
          }
        >
          <Scene
            title="Irene writes it down"
            shot={
              <Frame
                src={conversationLead}
                alt="Irene's view of the conversation about Nico: a Direct feedback step and a Repeated without change step, with an internal note"
                address="props.to/org/cresteo/people/nicovarela/conversations"
              />
            }
          >
            <p>
              Under Accountable, as Direct feedback, the first of your three
              steps: the fact, the date, the change expected, the support she
              offers.
            </p>
            <p>
              Three weeks later another date slips. She records the second step,
              Repeated without change, with a review date. From this step on
              People and Operations are emailed, so the short message your
              guidelines ask for is sent for her.
            </p>
          </Scene>
          <Scene
            title="Nico reads all of it, and answers"
            shot={
              <Frame
                src={conversationMember}
                alt="Nico's own view of the same conversation, without the internal note, with a place to reply"
                address="props.to/conversations"
              />
            }
          >
            <p>
              Nico sees every step and adds his own account. Marking a step as
              read does not mean he agrees with it.
            </p>
            <p>Irene&apos;s internal note stays with leads and admins.</p>
          </Scene>
          <Scene
            title="People and Operations see the pattern"
            shot={
              <Frame
                src={conversationCounts}
                alt="Counts of conversations by lead and by group, with no member names"
                address="props.to/org/cresteo/admin/conversations"
              />
            }
          >
            <p>Counts by lead and by group. It never ranks people.</p>
            <p>
              If it ever comes to a final conversation, they already have the
              full picture: what happened, what was discussed and what was
              agreed.
            </p>
          </Scene>
        </Story>

        {/* Closing */}
        <section
          data-step=""
          className="relative overflow-hidden px-6 py-28 md:py-40"
        >
          <Parallax depth={120} className="absolute inset-0 opacity-60">
            <div className="relative h-[130%]">
              <SpeechBubbles />
            </div>
          </Parallax>
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,8,23,0.95)_0%,rgba(2,8,23,0.7)_60%,rgba(2,8,23,0.3)_100%)]"
          />
          <div className="relative mx-auto max-w-4xl text-center">
            <Reveal>
              <h2 className="mb-6 text-balance font-cal text-4xl tracking-wide text-white md:text-6xl">
                Try it with one team
              </h2>
              <p className="mx-auto mb-14 max-w-2xl text-lg leading-relaxed text-zinc-300">
                One account team, one month. Keep what helps.
              </p>
            </Reveal>
            <div className="grid gap-5 text-left md:grid-cols-3">
              {[
                {
                  step: "1",
                  accent: AMBER,
                  title: "Sign in with Google",
                  body: "People use the Cresteo Google accounts they already have.",
                },
                {
                  step: "2",
                  accent: PINK,
                  title: "Your documents, loaded",
                  body: "The SHAKA, the four Categories and the escalation steps are set up from your own documents. You change the wording whenever you like.",
                },
                {
                  step: "3",
                  accent: TEAL,
                  title: "It belongs to the person",
                  body: "What someone receives is kept on their own account, not the company's. Props.to is open source, so you can read how.",
                },
              ].map((item, index) => (
                <Reveal key={item.step} delay={index * 0.1}>
                  <div className="h-full rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur">
                    <p
                      className="mb-4 inline-flex size-9 items-center justify-center rounded-full font-cal text-lg"
                      style={{
                        backgroundColor: item.accent.fill,
                        color: item.accent.on,
                      }}
                    >
                      {item.step}
                    </p>
                    <h3 className="mb-2 font-cal text-xl tracking-wide text-white">
                      {item.title}
                    </h3>
                    <p className="text-base leading-relaxed text-zinc-300">
                      {item.body}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal>
              <p className="mt-14 font-cal text-2xl tracking-wide text-white">
                Ready when you are. Talk to Leo.
              </p>
              <p className="mx-auto mt-10 max-w-2xl text-sm leading-relaxed text-zinc-400">
                The people, the client and the feedback on this page are
                invented. The screens are the real product, running with
                Cresteo&apos;s SHAKA and Categories. This page is private to
                Cresteo.
              </p>
            </Reveal>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}
