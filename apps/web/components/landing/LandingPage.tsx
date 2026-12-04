"use client";

import {
  Calendar,
  ChartColumn,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Users,
} from "lucide-react";
import { Accordion, Button, Drawer } from "@heroui/react";
import { animate } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TaglineReveal } from "./TaglineReveal";

const navLinks = [
  { id: "steps", href: "#steps", label: "How it works" },
  { id: "benefits", href: "#benefits", label: "Benefits" },
  { id: "faq", href: "#faq", label: "FAQ" },
] as const;

const benefits = [
  {
    title: "Roster & logins",
    copy: "Add players once and create a login, or link an email that already has a MyClub account.",
    icon: Users,
  },
  {
    title: "Calendar & fixtures",
    copy: "Put training and matches on one shared month with a venue, start time, and notes.",
    icon: Calendar,
  },
  {
    title: "Attendance & replies",
    copy: "Players reply from mobile or browser, and every response feeds the club’s attendance rate.",
    icon: CircleCheck,
  },
  {
    title: "Matches & finance",
    copy: "Record opponents, scores, income, and expenses—results and balance calculate automatically.",
    icon: ChartColumn,
  },
] as const;

const steps = [
  {
    title: "Create your club",
    copy: "Enter your details, upload a logo and jerseys, or import roster, finance, and event CSVs.",
  },
  {
    title: "Add your roster",
    copy: "Add players with positions and shirt numbers, then create their logins or link existing accounts.",
  },
  {
    title: "Plan and track",
    copy: "Schedule training and matches, collect player replies, and track results, attendance, and balance.",
  },
] as const;

const faqs = [
  {
    question: "Who is MyClub for?",
    answer:
      "Amateur club managers and players. Managers run the roster, schedule, lineups, inventory, and finances in the browser, while players reply to events, check fixtures, and report injuries or leave from the mobile app or browser.",
  },
  {
    question: "Can players use MyClub on a phone?",
    answer:
      "Yes. Players can use the Expo mobile app or any mobile browser to view fixtures, reply to training and matches (up to 12 hours before start), and update injury or leave status.",
  },
  {
    question: "What can managers run from the web?",
    answer:
      "Managers can run the full club in the browser: roster and player profiles, monthly calendar, attendance tracking, match scores, a drag-and-drop 11-player lineup builder, income and expense records, equipment inventory, and club announcements.",
  },
  {
    question: "How do players get access?",
    answer:
      "Add players during club registration via CSV import or from the Roster page. Create a new login with a password for each player, or leave the password blank to link an email that already has a MyClub account.",
  },
  {
    question: "Can one person manage more than one club?",
    answer:
      "Yes. One login can belong to multiple clubs with different roles—such as managing one club and playing for another. A club switcher appears automatically whenever an account has more than one membership.",
  },
  {
    question: "Does MyClub track attendance and club finances?",
    answer:
      "Yes. Attendance rates update from player replies and manager marks (with late counted as attended), match results derive from recorded scores, and your club balance is calculated directly from logged income and expense transactions.",
  },
] as const;

const tagline = ["Players. Fixtures. Financials.", "All in One Place."];

function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={shown ? "lp-reveal is-shown" : "lp-reveal"}>
      {children}
    </div>
  );
}

export function LandingPage() {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [blurred, setBlurred] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const scrollAnimation = useRef<{ stop: () => void } | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduceMotion(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const nodes = navLinks
      .map((link) => document.getElementById(link.id))
      .filter((node): node is HTMLElement => node != null);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.15, 0.4] },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const section = document.getElementById("steps");
    if (!section) return;
    let frame = 0;
    let timer = 0;
    const update = () => {
      frame = 0;
      const limit = (navRef.current?.getBoundingClientRect().bottom ?? 72) + 8;
      const next = section.getBoundingClientRect().top <= limit;
      setBlurred((current) => (current === next ? current : next));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 50);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1080px)");
    const onChange = () => {
      if (media.matches) setOpen(false);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function scrollToSection(id: string) {
    const node = document.getElementById(id);
    if (!node) return;
    scrollAnimation.current?.stop();
    const top = Math.max(
      0,
      node.getBoundingClientRect().top + window.scrollY - 96,
    );
    const nextHash = `#${id}`;
    if (reduceMotion) {
      window.scrollTo(0, top);
      history.replaceState(null, "", nextHash);
      return;
    }
    scrollAnimation.current = animate(window.scrollY, top, {
      duration: 0.75,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (value) => window.scrollTo(0, value),
    });
    history.replaceState(null, "", nextHash);
  }

  function onSectionClick(
    event: React.MouseEvent<HTMLAnchorElement>,
    id: string,
  ) {
    event.preventDefault();
    setOpen(false);
    scrollToSection(id);
  }

  return (
    <div className="lp">
      <a href="#content" className="lp-skip button-sm">
        Skip to content
      </a>
      <div className="lp-nav-wrap">
        <header
          ref={navRef}
          className={blurred ? "lp-nav is-blurred" : "lp-nav"}
        >
          <span className="lp-nav-solid" aria-hidden="true" />
          <span
            className="lp-nav-frost"
            style={{
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
            }}
            aria-hidden="true"
          />
          <Link href="/" className="lp-brand title-2" aria-current="page">
            MyClub
          </Link>
          <nav className="lp-nav-links" aria-label="Primary navigation">
            {navLinks.map((link) => (
              <a
                key={link.id}
                href={link.href}
                className="lp-nav-link title-4"
                aria-current={active === link.id ? "location" : undefined}
                onClick={(event) => onSectionClick(event, link.id)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="lp-nav-actions">
            <Link href="/login" className="lp-nav-link title-4">
              Sign in
            </Link>
            <Link
              href="/register"
              className="lp-button lp-button-primary button-sm lp-nav-cta"
            >
              Create your club
            </Link>
          </div>
          <button
            type="button"
            className="lp-menu-button"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            <span
              className={open ? "lp-burger is-open" : "lp-burger"}
              aria-hidden="true"
            >
              <span />
              <span />
              <span />
            </span>
          </button>
        </header>
      </div>
      <Drawer.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Drawer.Content placement="left">
          <Drawer.Dialog aria-label="Mobile navigation" className="lp-drawer">
            <Drawer.CloseTrigger aria-label="Close menu" />
            <Drawer.Header className="lp-drawer-header">
              <span className="title-2">MyClub</span>
            </Drawer.Header>
            <Drawer.Body className="lp-drawer-body">
              <nav className="lp-drawer-nav" aria-label="Mobile navigation">
                {navLinks.map((link) => (
                  <a
                    key={link.id}
                    href={link.href}
                    className="lp-drawer-link title-2"
                    onClick={(event) => onSectionClick(event, link.id)}
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="lp-drawer-actions">
                <Link
                  href="/register"
                  className="lp-button lp-button-primary button-md lp-drawer-cta"
                  onClick={() => setOpen(false)}
                >
                  Create your club
                </Link>
                <Link
                  href="/login"
                  className="lp-drawer-signin button-md"
                  onClick={() => setOpen(false)}
                >
                  Sign in
                </Link>
              </div>
            </Drawer.Body>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
      <main id="content" className="lp-main" tabIndex={-1}>
        <section className="lp-hero-section" aria-labelledby="hero-title">
          <img
            className="lp-hero-photo"
            src="/soccer-ground.jpg"
            alt="Aerial view of a soccer pitch"
          />
          <span className="lp-hero-scrim" aria-hidden="true" />
          <div className="lp-wrap lp-hero">
            <div className="lp-hero-copy">
              <h1 id="hero-title" className="lp-hero-title">
                <span className="lp-hero-line">Run your club</span>{" "}
                <span className="lp-hero-line">with less effort.</span>
              </h1>
              <p className="lp-hero-tagline">
                Players. Fixtures. Financials. All in One Place.
              </p>
            </div>
            <div className="lp-hero-actions">
              <Button
                size="lg"
                className="lp-hero-cta"
                onPress={() => router.push("/register")}
              >
                Create your club
              </Button>
              <Link href="/login" className="lp-hero-signin button-md">
                Sign in
              </Link>
            </div>
          </div>
        </section>

        <Reveal>
          <section
            id="steps"
            className="lp-section"
            aria-labelledby="steps-title"
          >
            <div className="lp-wrap">
              <div className="lp-section-intro">
                <h2 id="steps-title" className="heading-3">
                  Set up your club in three steps.
                </h2>
              </div>
              <ol className="lp-steps">
                {steps.map((step, index) => (
                  <li className="lp-card" key={step.title}>
                    <p className="caption-3 lp-step-index">{index + 1}</p>
                    <h3 className="title-2">{step.title}</h3>
                    <p className="body-6">{step.copy}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section
            className="lp-section lp-tagline-section"
            aria-labelledby="tagline"
          >
            <div className="lp-wrap">
              <TaglineReveal lines={tagline} />
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section
            id="benefits"
            className="lp-section"
            aria-labelledby="benefits-title"
          >
            <div className="lp-wrap">
              <div className="lp-section-intro">
                <h2 id="benefits-title" className="heading-3">
                  Everything your club runs on
                </h2>
                <p className="body-3">
                  Roster, schedule, attendance, matches, and finances in one
                  shared club record.
                </p>
              </div>
              <div className="lp-benefits">
                {benefits.map((benefit) => {
                  const BenefitIcon = benefit.icon;
                  return (
                    <article className="lp-card" key={benefit.title}>
                      <BenefitIcon className="lp-icon" size={24} />
                      <h3 className="title-2">{benefit.title}</h3>
                      <p className="body-6">{benefit.copy}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="faq" className="lp-section" aria-labelledby="faq-title">
            <div className="lp-wrap">
              <div className="lp-section-intro lp-faq-intro">
                <h2 id="faq-title" className="heading-3">
                  FAQ
                </h2>
              </div>
              <div className="lp-faq">
                <Accordion className="lp-faq-accordion" variant="surface">
                  {faqs.map((item) => (
                    <Accordion.Item key={item.question} id={item.question}>
                      <Accordion.Heading>
                        <Accordion.Trigger className="title-2">
                          {item.question}
                          <Accordion.Indicator className="lp-faq-indicator">
                            <span>
                              <ChevronDown
                                aria-hidden="true"
                                className="lp-faq-chevron lp-faq-chevron-down"
                                size={16}
                              />
                              <ChevronUp
                                aria-hidden="true"
                                className="lp-faq-chevron lp-faq-chevron-up"
                                size={16}
                              />
                            </span>
                          </Accordion.Indicator>
                        </Accordion.Trigger>
                      </Accordion.Heading>
                      <Accordion.Panel>
                        <Accordion.Body className="body-3">
                          {item.answer}
                        </Accordion.Body>
                      </Accordion.Panel>
                    </Accordion.Item>
                  ))}
                </Accordion>
              </div>
            </div>
          </section>
        </Reveal>

        <section className="lp-final-band" aria-labelledby="final-title">
          <img
            className="lp-final-photo"
            src="/field-landscape.jpg"
            alt=""
            aria-hidden="true"
          />
          <span className="lp-final-scrim" aria-hidden="true" />
          <div className="lp-wrap">
            <div className="lp-final">
              <h2 id="final-title" className="heading-3">
                <span className="lp-hero-line">
                  Start managing your club now.
                </span>
              </h2>
              <Button
                size="lg"
                className="lp-hero-cta"
                onPress={() => router.push("/register")}
              >
                Create your club
              </Button>
            </div>
          </div>
        </section>
      </main>
      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div className="lp-footer-brand">
            <p className="title-2 lp-footer-title">MyClub</p>
            <p className="body-6 lp-footer-tagline">
              Players, fixtures, and financials for amateur clubs—all in one
              place.
            </p>
            <div className="lp-footer-actions">
              <Link
                href="/register"
                className="lp-button lp-button-primary button-sm lp-footer-cta"
              >
                Create your club
              </Link>
              <Link href="/login" className="lp-footer-link title-4">
                Sign in
              </Link>
            </div>
          </div>
          <nav aria-label="Footer navigation">
            <ul className="lp-footer-links">
              {navLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.href}
                    className="lp-footer-link title-4"
                    onClick={(event) => onSectionClick(event, link.id)}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <Link href="/privacy" className="lp-footer-link title-4">
                  Privacy & Terms
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}
