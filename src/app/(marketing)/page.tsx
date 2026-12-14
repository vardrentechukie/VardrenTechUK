import type { Metadata } from "next";
import Image from "next/image";
import { ArrowRight, Check, Headphones, ShieldCheck, Smartphone, UsersRound } from "lucide-react";
import Link from "next/link";
import { Container, DemoBanner, Eyebrow } from "@/components/marketing/ui";
import { DemoEmail } from "@/components/marketing/demo-email";
import { IncidentPreview, RotaPreview, MobilePreview } from "@/components/marketing/visuals";

export const metadata: Metadata = {
  title: "Workforce and security operations software | UK and Ireland",
  description: "Plan shifts, coordinate frontline teams and keep incident records together with Vardren’s security operations platform.",
};

const modules = [
  {
    id: "workforce", icon: UsersRound, label: "Workforce", title: "Plan shifts and manage your people.",
    description: "Give office teams one place to look after the rota, check staff information and see what needs attention.",
    points: ["Build and review rosters in the desktop workspace.", "Manage employee records and role assignments.", "Review attendance, timesheets and payroll information."],
    href: "/platform#workforce", cta: "Explore workforce tools", Preview: RotaPreview,
  },
  {
    id: "frontline", icon: Smartphone, label: "Frontline teams", title: "Give officers the tools to record the shift.",
    description: "Capture what happens on site and keep everyone working from the same record.",
    points: ["Create incident reports and occurrence entries on mobile.", "Keep pocket notebook entries and add amendments.", "Queue supported records offline and sync when you reconnect."],
    href: "/platform#frontline", cta: "Explore Vardren Mobile", Preview: MobilePreview,
  },
  {
    id: "control", icon: Headphones, label: "Control and reporting", title: "See what happened and what needs action.",
    description: "Bring site reports, evidence and conversations together so control can follow incidents and supervisors can review them.",
    points: ["Follow incident timelines and site conversations.", "Review intelligence before it’s shared.", "Manage evidence access and export records for reporting."],
    href: "/platform#control", cta: "Explore operations and reporting", Preview: IncidentPreview,
  },
];

export default function HomePage() {
  return <>
    <section className="marketing-hero">
      <Container className="marketing-hero-grid">
        <div className="marketing-hero-copy">
          <Eyebrow>Built for security companies</Eyebrow>
          <h1>Workforce management for <em>security teams.</em></h1>
          <p>Plan shifts, support officers on site and give control one record of what happened. Built for security teams across the UK and Ireland.</p>
          <DemoEmail />
          <Link href="/platform" className="marketing-text-link marketing-hero-link">Explore the platform <ArrowRight size={17} aria-hidden /></Link>
        </div>
        <div className="marketing-hero-visual">
          <div className="marketing-hero-image">
            <Image src="/brand/operations-at-dusk.webp" alt="A security officer checking a handheld device outside a commercial site at dusk" fill preload sizes="(max-width: 720px) 100vw, (max-width: 1100px) 48vw, 560px" />
          </div>
          <div className="marketing-hero-report"><IncidentPreview compact /></div>
        </div>
      </Container>
    </section>

    <section className="marketing-section marketing-overview">
      <Container>
        <Eyebrow>The Vardren platform</Eyebrow>
        <h2>Connect the office, the site and the control room.</h2>
        <p>From planning coverage to reviewing an incident, each team sees the information it needs to do its job.</p>
        <nav aria-label="Explore capabilities" className="marketing-capability-nav">
          {modules.map(({ id, icon: Icon, label }) => <Link key={id} href={`#${id}`}><Icon size={20} aria-hidden />{label}<ArrowRight size={16} aria-hidden /></Link>)}
        </nav>
      </Container>
    </section>

    {modules.map(({ id, icon: Icon, label, title, description, points, href, cta, Preview }, index) => (
      <section key={id} id={id} className={`marketing-section marketing-feature${index % 2 === 0 ? " marketing-section--tint" : " marketing-feature--reverse"}`}>
        <Container className="marketing-split">
          <div>
            <span className="marketing-card-icon"><Icon size={23} aria-hidden /></span>
            <Eyebrow>{label}</Eyebrow>
            <h2>{title}</h2>
            <p>{description}</p>
            <ul className="marketing-checklist">{points.map((point) => <li key={point}><Check size={17} aria-hidden />{point}</li>)}</ul>
            <Link href={href} className="marketing-text-link">{cta} <ArrowRight size={17} aria-hidden /></Link>
          </div>
          <div className="marketing-feature-art"><Preview /></div>
        </Container>
      </section>
    ))}

    <section className="marketing-trust">
      <Container className="marketing-trust-inner">
        <span className="marketing-card-icon"><ShieldCheck size={24} aria-hidden /></span>
        <div><h2>Handle sensitive records with care.</h2><p>Set permissions by site and role, store evidence privately and keep an audit history of important actions.</p></div>
        <Link href="/security" className="marketing-text-link">Security and data protection <ArrowRight size={17} aria-hidden /></Link>
      </Container>
    </section>
    <DemoBanner title="See Vardren on a shift like yours.">Bring a site, a workflow or a reporting requirement. We’ll walk through how your team could handle it in Vardren.</DemoBanner>
  </>;
}
