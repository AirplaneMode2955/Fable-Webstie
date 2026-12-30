import FadeIn from '@/components/FadeIn';
import Image from 'next/image';
import Link from 'next/link';
import PhoneMore from '@/components/PhoneMore';
import TiltCard from '@/components/motion/TiltCard';
import InkUnderline from '@/components/motion/InkUnderline';
import PageHero from '@/components/PageHero';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Projects',
  path: '/projects',
  image: 'page-projects',
  description:
    'A look at the systems, tools, and projects Jett Iverson has built. From analytics dashboards to AI automation workflows.',
});

type Group = 'business' | 'app' | 'game' | 'tic';

type Project = {
  group: Group;
  title: string;
  description: string;
  longDescription: string;
  tags: string[];
  image: string;
  imageAlt: string;
  /** Tailwind object-fit/position classes for the image. Defaults to cover, anchored top. */
  imageClass?: string;
  /** Fill behind a letterboxed (object-contain) image. */
  imageBg?: string;
  /** Short result or fact shown on the card. Only add numbers that are backed up elsewhere on the site. */
  proof?: string;
  /** Real capture of the project, served from /public/projects. Falls back to `image` until it exists. */
  screenshot?: string;
  /** In-site path for something playable, e.g. /play/play-me-chess. */
  play?: string;
  /** Button text for `play`. Defaults to "Play it". */
  playLabel?: string;
  /** Slug of a matching write-up under /case-studies. */
  caseStudy?: string;
  github?: string;
  link?: string;
  status: 'live' | 'in-progress' | 'completed';
};

const projects: Project[] = [
  {
    group: 'business',
    title: 'The Insurance Center: Company Website',
    description:
      'Led the full design, build, and ongoing management of theinsurancecenter.com, the agency\'s primary digital presence and lead generation engine.',
    longDescription:
      'Took the website from concept to launch and have managed it since, handling everything from information architecture and design direction to SEO optimization and content strategy. The site serves as the agency\'s storefront, referral hub, and a key driver of inbound leads. Includes individual agent pages, a full blog, and structured data for local search.',
    tags: ['Web Design', 'SEO', 'CMS', 'Content Strategy'],
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&q=80',
    imageAlt: 'The Insurance Center home page: "Your Trusted Utah Insurance Agent Since 1995" with agency award badges',
    link: 'https://www.theinsurancecenter.com',
    proof: 'Organic search up 203% through the April 2026 site migration',
    caseStudy: 'organic-search',
    screenshot: '/projects/tic.jpg',
    imageClass: 'object-cover object-left-top',
    status: 'live',
  },
  {
    group: 'tic',
    title: 'Insurance Center Analytics Dashboard',
    description:
      'A custom dashboard that surfaces what\'s actually driving results. Marketing decisions come from real numbers instead of gut feelings.',
    longDescription:
      'Aggregates SEO performance, lead flow, keyword rankings, and revenue attribution into one place. The goal was to make it easy to answer "what\'s working?" in under 60 seconds. Built with React on the frontend and Python for data pipelines and API integrations.',
    tags: ['React', 'Python', 'Data Visualization', 'SEO Analytics'],
    image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80',
    imageAlt: 'Analytics dashboard showing charts and KPIs',
    proof:
      "Built to answer \"what's working?\" in under 60 seconds",
    caseStudy: 'marketing-dashboard',
    status: 'live',
  },
  {
    group: 'tic',
    title: 'TIC Sign',
    description:
      'An in-house e-signing app built so the agency can stop paying for DocuSign.',
    longDescription:
      'An agent uploads a PDF from Epic, places signature, initials and date boxes, and copies a signing link to the client. The client signs on any phone with no account. The app stamps the signatures into the PDF and adds a certificate page with who signed, when, from where and a document hash. Every PDF is encrypted before it is stored, links expire after 30 days, and agents can save box layouts for forms they send often. It runs on Vercel, so it works from any office with no one\'s laptop on.',
    tags: ['Next.js', 'TypeScript', 'PDF', 'E-Signature'],
    image: '/projects/tic-sign.jpg',
    imageAlt: 'TIC Sign: placing signature, initials and date boxes on a sample auto application',
    screenshot: '/projects/tic-sign.jpg',
    proof: 'Replaces a paid DocuSign seat with a tool the agency owns',
    status: 'in-progress',
  },
  {
    group: 'tic',
    title: 'TIC Proposal Generator',
    description:
      'Side-by-side quote comparisons that turn typed-in quotes into a branded, print-ready proposal.',
    longDescription:
      'Part of the in-house app I am building to replace AgencyZoom. An agent picks a template (personal, commercial, renewal or health), types in what the client has now and up to three quoted options, and gets a branded proposal: plain-English descriptions of each coverage, green where an option gives more and red where it gives less, a yearly total, and the savings against today. It saves with the lead so it can be edited and reprinted. The same app handles lead intake and rotation, follow-up tasks, e-signing and email.',
    tags: ['Next.js', 'TypeScript', 'SQLite', 'Sales Tools'],
    image: '/projects/tic-proposals.jpg',
    imageAlt: 'A sample side-by-side quote comparison from The Insurance Center showing yearly cost and savings for two options',
    screenshot: '/projects/tic-proposals.jpg',
    imageClass: 'object-cover object-left-top',
    proof: 'Built so an agent can produce a branded comparison in about 5 minutes',
    status: 'in-progress',
  },
  {
    group: 'business',
    title: 'SearchLight Digital',
    description:
      'An SEO and GEO agency built for the new era of search — where AI answers are the new page one and most businesses have no idea they\'re invisible.',
    longDescription:
      'SearchLight Digital is the agency I founded to solve a problem I kept running into: the rules of search have changed, but most agencies are still playing the old game. It focuses on SEO and Generative Engine Optimization — helping brands show up in Google, ChatGPT, Perplexity, and AI Overviews. Every strategy is built around where attention actually lives now, not where it lived five years ago.',
    tags: ['SEO', 'GEO', 'AI Search', 'Agency'],
    image: 'https://images.unsplash.com/photo-1432888498266-38ffec3eaf0a?w=800&q=80',
    imageAlt: 'SearchLight Digital home page: "Get Found In Google" over a spotlight beam',
    link: 'https://www.searchlightdigitalai.com/',
    screenshot: '/projects/searchlight.jpg',
    status: 'live',
  },
  {
    group: 'app',
    title: 'Chess Stats Dashboard',
    description:
      'Every Chess.com game I\'ve played, pulled live: rating history, openings, how games end, and the rivals I can\'t beat.',
    longDescription:
      'The page reads Chess.com\'s public API straight from the browser, with no server in between. Finished months are cached on the visitor\'s device, so a return visit only pulls the current month. Every chart is hand-built SVG with hover tooltips and a table view, and the colors were checked for color-blind readers. Filter by time control and date range to see whether I really am worse at blitz after 10pm.',
    tags: ['Next.js', 'TypeScript', 'Data Viz', 'Chess.com API'],
    image: '/projects/chess-stats.jpg',
    imageAlt: 'Chess Stats dashboard: current ratings, record, and rating history by time control',
    screenshot: '/projects/chess-stats.jpg',
    imageClass: 'object-cover object-left-top',
    play: '/chess',
    playLabel: 'Open the dashboard',
    status: 'live',
  },
  {
    group: 'app',
    title: 'Jett OS',
    description:
      'My personal operating system: a home-screen app for recovery, tasks, ideas, people and everything else I track.',
    longDescription:
      'It started as an Apple Watch replacement for Whoop. A Shortcut sends my health data up each morning and Claude turns it into a recovery score. It grew from there into the app I run my days from: tasks, ideas, people to follow up with, wins, a searchable vault, a daily briefing, school, golf and Liverpool. It has its own MCP server, so Claude can add tasks, save ideas and answer questions from it directly.',
    tags: ['Next.js', 'PWA', 'Claude API', 'MCP'],
    image: '/projects/jett-os.png',
    imageAlt: 'The Jett OS app icon',
    imageClass: 'object-contain p-10',
    imageBg: '#0a0b0f',
    proof: 'Claude reads and writes to it through its own MCP server',
    status: 'live',
  },
  {
    group: 'app',
    title: 'Utah Golf Tinder',
    description:
      'Track every golf course you\'ve played in Utah and see how far through the state\'s full catalog you\'ve made it.',
    longDescription:
      'A map-based web app that lets Utah golfers log which courses they\'ve played and visualize them on an interactive map. The app tracks your personal percentage of Utah\'s total golf courses played, turning it into a fun challenge to work through the whole state. Built for golfers who want to see their progress and discover courses they haven\'t hit yet.',
    tags: ['React', 'Maps', 'Web App', 'Golf'],
    image: 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=800&q=80',
    imageAlt: 'Golf Course Tinder start screen with 127 Utah courses tracked',
    github: 'https://github.com/AirplaneMode2955/Utah-Golf-Tinder',
    link: 'https://utah-golf-tinder.vercel.app/',
    screenshot: '/projects/utah-golf.jpg',
    imageClass: 'object-cover object-[50%_57%]',
    status: 'completed',
  },
  {
    group: 'app',
    title: 'Premier League Command Center',
    description:
      'A live, one-screen Premier League dashboard — fixtures, results, standings, and match detail, all visible without scrolling.',
    longDescription:
      'Built for match days: a dark, data-forward control room for the Premier League. A LIVE pill appears only when a match is actually in progress, live fixtures pulse and show the minute, and clicking any match swaps in a detail panel with possession, shots, xG, and key events. Data comes from FotMob\'s public JSON through a server-side proxy that caches every 35 seconds and normalizes a 743 KB payload down to the 12 KB the screen actually renders. If the upstream fails, the last good response is served with a "stale" chip so the screen never blanks.',
    tags: ['Next.js', 'TypeScript', 'API Proxy', 'Data Viz'],
    image: 'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=800&q=80',
    imageAlt: 'Premier League Command Center showing fixtures, results, league table and match stats',
    github: 'https://github.com/AirplaneMode2955/premier-league-command-center',
    link: 'https://plcc-live.vercel.app',
    proof: '743 KB upstream payload trimmed to the 12 KB the screen renders',
    screenshot: '/projects/plcc.jpg',
    imageClass: 'object-contain',
    imageBg: '#0b0d12',
    status: 'live',
  },
  {
    group: 'game',
    title: 'Play Me in Chess',
    description:
      'A chess bot trained on 311 of my real games. It plays my openings, at my strength, with my habits.',
    longDescription:
      'The bot comes in three strengths: Casual Jett, Jett, and Jett on a good day. The leaderboard runs on an API route I wrote, backed by Airtable. The server replays every win to check it, then keeps the five best at each strength by fewest moves.',
    tags: ['AI', 'Chess', 'API', 'Airtable'],
    image: '/projects/chess.jpg',
    imageAlt: 'Play Me in Chess start screen with the scouting report on The Eldrick',
    proof: 'Trained on 311 of my own games',
    play: '/play/play-me-chess',
    status: 'live',
  },
  {
    group: 'game',
    title: 'Retro Open',
    description:
      'Pixel golf from behind a stick golfer, with a new three-hole Daily every midnight and shared leaderboards.',
    longDescription:
      'Read the wind, pull back, time the swing, then bend the ball in the air. There are nine-hole rounds, five tournament courses, a new course every week, and a wall of rivals who each play like the golfer they spoof. Everything is drawn in code on a canvas. It installs to a phone and plays with no signal, the server works out every posted score from the card, and simulated golfers play each course in testing to keep the difficulty honest.',
    tags: ['Game', 'Golf', 'Canvas', 'API', 'Offline'],
    image: '/projects/retro-open.jpg',
    imageAlt: 'Retro Open: a pixel stick golfer lining up a shot toward the green',
    play: '/play/retro-open',
    status: 'live',
  },
  {
    group: 'game',
    title: 'Mini Chess',
    description:
      'Chess on a 5×5 board against a bot you can set to 400, 1000 or 2000 Elo, or full strength.',
    longDescription:
      'Gardner Minichess: one of every piece, one row of pawns, and no room to hide. The engine is written from scratch in JavaScript and runs in a Web Worker, with alpha-beta search, a transposition table and iterative deepening. The weaker levels add noise and the occasional blunder so they play like people at that rating. After the game, a review grades every move from Best to Blunder, graphs the evaluation, and estimates the rating you played at.',
    tags: ['Game', 'Chess', 'AI', 'JavaScript'],
    image: '/projects/mini-chess.jpg',
    imageAlt: 'Mini Chess: a 5×5 wooden chess board mid-game',
    proof: 'Custom engine searches 13 moves deep in under 1.5 seconds',
    play: '/play/mini-chess',
    status: 'live',
  },
  {
    group: 'game',
    title: 'Roxie Run',
    description: 'A paper cut-out runner starring my dog, a pile of stolen socks and my wife in pursuit.',
    longDescription:
      'Jump what stands, crawl under what hangs. Roxie runs from red rock to a golf course, a snowy canyon and the desert at night, each on its own torn sheet of paper with its own obstacles. A bone sets off the zoomies, a tennis ball saves one crash, and every sock counts toward outfits. When she trips, Izzy catches her. Everything on screen is drawn in code, and an automated player runs the course in testing to make sure every obstacle can be cleared.',
    tags: ['Game', 'Canvas', 'JavaScript'],
    image: '/projects/roxie-run.jpg',
    imageAlt: 'Roxie Run: a black and tan paper dog jumping a cactus in front of orange mesas',
    play: '/play/roxie-run',
    status: 'live',
  },
  {
    group: 'game',
    title: 'Gauntlet',
    description:
      '5×5 chess as a run: start with a king and a pawn, earn a real piece with every win, and face a bot that grows its army too.',
    longDescription:
      'Round 1 is your king and pawn against the bot\'s king and two pawns. Every win offers three pieces, from pawns up to a rare queen, and you choose the square it starts on for the rest of the run. The bot adds a piece of its own each round, searching every square to find where it hurts you most, and it always starts a pawn or more ahead in material. Its play climbs from about 400 Elo to 2200 over 8 rounds. A draw replays the round, a loss ends the run, and clearing round 8 beats the Gauntlet.',
    tags: ['Game', 'Chess', 'Roguelike', 'AI', 'JavaScript'],
    image: '/projects/gauntlet.jpg',
    imageAlt: 'Gauntlet: the round 4 setup, an earned army against the bot',
    proof: 'Start with 2 pieces, finish with up to 9; bot climbs from ~400 to ~2200 Elo over 8 rounds',
    play: '/play/gauntlet',
    status: 'live',
  },
  {
    group: 'game',
    title: 'Table Talk',
    description:
      'Order five Premier League clubs by a hidden stat — founding year, ground size, titles won. One shot a day.',
    longDescription:
      'A daily ranking game: drag five clubs into the order you think is right, lock it in, and see how close you got. It keeps your streak, gives you one attempt a day, and produces a shareable result grid.',
    tags: ['Game', 'Soccer', 'Daily', 'Next.js'],
    image: '/projects/table-talk.jpg',
    imageAlt: 'The Table Talk ranking game',
    play: '/play/table-talk',
    status: 'live',
  },
  {
    group: 'game',
    title: 'Birthdle',
    description:
      "A Wordle riff where the hidden answer is a famous person's birthday.",
    longDescription:
      'I built it to find out whether guessing dates carries the same daily-habit loop that makes Wordle stick. Plain JavaScript, no framework.',
    tags: ['Game', 'Daily', 'Vanilla JS'],
    image: '/og/play.png',
    imageAlt: 'The Birthdle game',
    play: '/play/birthdle',
    status: 'live',
  },
  {
    group: 'tic',
    title: 'Google Reviews Workflow',
    description:
      'An internal workflow system that tracks Google Review performance across agents. Making getting reviews a competitive, trackable team activity.',
    longDescription:
      'Google reviews are one of the highest-leverage local SEO signals, but getting agents to consistently ask for them was inconsistent. This workflow system tracks review requests, captures responses, and surfaces a leaderboard that shows each agent\'s review count and trend over time. The competitive element changed behavior. Reviews at The Insurance Center increased significantly after implementation.',
    tags: ['Automation', 'CRM Integration', 'Local SEO'],
    image: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=800&q=80',
    imageAlt: 'Team performance dashboard with review metrics',
    proof: '95 → 306 Google reviews, rating holding at 4.9',
    status: 'live',
  },
];

const groups: { id: Group; label: string; blurb: string }[] = [
  { id: 'business', label: 'Businesses', blurb: 'Sites and companies I built and run.' },
  { id: 'app', label: 'Apps I shipped', blurb: 'Built for curiosity, deployed for real.' },
  { id: 'game', label: 'Games', blurb: 'Small things I built because I wanted to play them. More in the Arcade.' },
  { id: 'tic', label: 'Work at The Insurance Center', blurb: 'Internal systems behind the results.' },
];

const statusStyles = {
  live: { label: 'Live', class: 'bg-accent/20 text-primary' },
  'in-progress': { label: 'In Progress', class: 'bg-secondary/20 text-secondary' },
  completed: { label: 'Completed', class: 'bg-primary/20 text-primary' },
};

export default function ProjectsPage() {
  return (
    <>
      {/* ── Page Banner ── */}
      <PageHero
        eyebrow="Work"
        title={<><InkUnderline variant="swoop">Projects</InkUnderline></>}
        watermark="Projects"
      >
            <p className="text-on-surface-variant text-xl max-w-xl">
              Systems and tools built to make complex work simple. Mostly for The Insurance Center,
              sometimes for curiosity.
            </p>
      </PageHero>

      {/* ── Tools & Stack ── */}
      <section className="py-16 px-8 bg-surface-container-low border-b border-white/5">
        <div className="max-w-screen-2xl mx-auto">
          <FadeIn>
            <span className="font-label text-xs uppercase tracking-luxe text-outline mb-6 block">
              Tools &amp; stack
            </span>
          </FadeIn>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                label: 'Build',
                tools: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Python'],
              },
              {
                label: 'Marketing & Data',
                tools: ['SEO / GEO', 'Google Ads', 'GA4 & Search Console', 'SQL'],
              },
              {
                label: 'Automation',
                tools: ['Zapier', 'Airtable', 'Claude / AI agents'],
              },
            ].map((group) => (
              <FadeIn key={group.label}>
                <div className="bg-surface-container-highest rounded-[1.25rem] border border-white/[0.08] p-6 h-full">
                  <p className="font-label text-[10px] uppercase tracking-luxe text-outline mb-4">
                    {group.label}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {group.tools.map((tool) => (
                      <span
                        key={tool}
                        className="font-label text-[10px] uppercase tracking-luxe px-3 py-1 bg-primary-container text-on-primary-container rounded-full"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Projects, grouped by type ── */}
      <section className="py-24 px-8 bg-surface-container-low">
        <div className="max-w-screen-2xl mx-auto space-y-20">
          {groups.map((group) => (
            <div key={group.id}>
              <FadeIn>
                <div className="mb-8">
                  <h2 className="font-headline italic text-4xl text-primary mb-2">{group.label}</h2>
                  <p className="text-on-surface-variant">{group.blurb}</p>
                </div>
              </FadeIn>
              <PhoneMore
                show={2}
                label={`Show ${projects.filter((p) => p.group === group.id).length - 2} more`}
                className="space-y-12"
              >
                {projects
                  .filter((project) => project.group === group.id)
                  .map((project, i) => (
                    <FadeIn key={project.title} delay={i * 0.05}>
                      <TiltCard max={3} className="rounded-[1.25rem]">
                        <div className="bg-surface-container-highest rounded-[1.25rem] overflow-hidden border border-white/[0.08] shadow-soft hover:shadow-premium transition-shadow duration-300">
                          <div className="grid grid-cols-1 md:grid-cols-5">
                            {/* Image */}
                            <div
                              className="relative md:col-span-2 aspect-video md:aspect-auto min-h-[240px]"
                              style={project.imageBg ? { backgroundColor: project.imageBg } : undefined}
                            >
                              <Image
                                src={project.screenshot ?? project.image}
                                alt={project.imageAlt}
                                fill
                                sizes="(max-width: 768px) 100vw, 360px"
                                className={project.imageClass ?? 'object-cover object-top'}
                              />
                              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-surface-container/20" />
                            </div>

                            {/* Content */}
                            <div className="md:col-span-3 p-8 md:p-10 flex flex-col justify-between">
                              <div>
                                {/* Tags + status */}
                                <div className="flex flex-wrap items-center gap-2 mb-5">
                                  <span
                                    className={`font-label text-[10px] uppercase tracking-luxe px-3 py-1 rounded-full ${statusStyles[project.status].class}`}
                                  >
                                    {statusStyles[project.status].label}
                                  </span>
                                  {project.tags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="font-label text-[10px] uppercase tracking-luxe px-3 py-1 bg-primary-container text-on-primary-container rounded-full"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>

                                <h3 className="font-headline italic text-3xl text-primary mb-3">
                                  {project.title}
                                </h3>
                                {project.proof && (
                                  <p className="font-label text-xs uppercase tracking-luxe text-secondary mb-4">
                                    {project.proof}
                                  </p>
                                )}
                                <p className="text-on-surface-variant/80 text-base mb-4 leading-relaxed">
                                  {project.description}
                                </p>
                                <PhoneMore
                                  show={0}
                                  label="More about it"
                                  buttonClassName="py-2 text-sm text-primary underline underline-offset-4"
                                >
                                  <p className="text-on-surface-variant text-sm leading-relaxed">
                                    {project.longDescription}
                                  </p>
                                </PhoneMore>
                              </div>

                              {(project.link || project.github || project.caseStudy || project.play) && (
                                <div className="mt-6 flex flex-wrap gap-3">
                                  {project.caseStudy && (
                                    <Link
                                      href={`/case-studies/${project.caseStudy}`}
                                      className="inline-flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-md font-label uppercase tracking-[0.18em] text-xs transition-all duration-200 hover:shadow-premium"
                                    >
                                      Read the case study
                                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                                    </Link>
                                  )}
                                  {project.play && (
                                    <Link
                                      href={project.play}
                                      className="inline-flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-md font-label uppercase tracking-[0.18em] text-xs transition-all duration-200 hover:shadow-premium"
                                    >
                                      {project.playLabel ?? 'Play it'}
                                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                                    </Link>
                                  )}
                                  {project.link && (
                                    <a
                                      href={project.link}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-2 border border-primary/40 text-primary px-5 py-2.5 rounded-md font-label uppercase tracking-[0.18em] text-xs hover:bg-primary hover:text-on-primary transition-all duration-200"
                                    >
                                      Visit Site
                                      <span className="material-symbols-outlined text-sm">open_in_new</span>
                                    </a>
                                  )}
                                  {project.github && (
                                    <a
                                      href={project.github}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-2 border border-primary/40 text-primary px-5 py-2.5 rounded-md font-label uppercase tracking-[0.18em] text-xs hover:bg-primary hover:text-on-primary transition-all duration-200"
                                    >
                                      View on GitHub
                                      <span className="material-symbols-outlined text-sm">open_in_new</span>
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </TiltCard>
                    </FadeIn>
                  ))}
              </PhoneMore>
            </div>
          ))}
        </div>
      </section>

      {/* ── Arcade CTA ── */}
      <section className="py-16 px-8 bg-surface-container-low border-t border-white/5">
        <div className="max-w-screen-2xl mx-auto text-center">
          <FadeIn>
            <p className="text-on-surface-variant text-lg mb-6">
              Plus a pixel city, a quiz, and a few older experiments.
            </p>
            <Link
              href="/play"
              className="inline-flex items-center gap-2 border border-primary/40 text-primary px-6 py-3 rounded-md font-label uppercase tracking-[0.18em] text-sm hover:bg-primary hover:text-on-primary transition-all duration-200"
            >
              Open the Arcade
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </FadeIn>
        </div>
      </section>

      {/* ── GitHub CTA ── */}
      <section className="py-20 px-8 bg-background border-t border-white/5">
        <div className="max-w-screen-2xl mx-auto text-center">
          <FadeIn>
            <p className="text-on-surface-variant text-lg mb-6">
              More experiments and work-in-progress on GitHub.
            </p>
            <a
              href="https://github.com/AirplaneMode2955"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-primary text-on-primary px-8 py-4 rounded-md font-label uppercase tracking-[0.18em] text-sm transition-all duration-200 shadow-soft hover:shadow-premium hover:scale-[1.03]"
            >
              GitHub / AirplaneMode2955
              <span className="material-symbols-outlined text-sm">open_in_new</span>
            </a>
          </FadeIn>
        </div>
      </section>
    </>
  );
}
