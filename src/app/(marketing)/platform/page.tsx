import type { Metadata } from "next";
import { BookOpen, ClipboardList, FolderLock, Headphones, MessagesSquare, Settings2, ShieldCheck, Smartphone, UsersRound } from "lucide-react";
import { Container, DemoBanner, Eyebrow, PageIntro } from "@/components/marketing/ui";

export const metadata: Metadata = {
  title: "Platform",
  description: "Explore Vardren’s mobile and desktop tools for incident recording, team communications, evidence and operational administration.",
};

const workspaces = [
  { id: "frontline", icon: Smartphone, title: "Vardren Mobile", detail: "For officers on site", description: "Record incidents, keep a digital pocket notebook and access site conversations from the same device." },
  { id: "control", icon: Headphones, title: "Desktop portal", detail: "For supervisors and control", description: "Work through the incident timeline, review intelligence and coordinate the team across sites." },
  { id: "administration", icon: Settings2, title: "Administration", detail: "For organisation administrators", description: "Set up sites, manage members and permissions, and configure approval and retention rules." },
];

const modules = [
  { id: "incidents", icon: ClipboardList, title: "Incidents", description: "Record events with priorities, updates, evidence and a linked conversation." },
  { id: "notebook", icon: BookOpen, title: "Occurrence book and notebook", description: "Keep a site log and an officer’s own notes. Add corrections and amendments alongside the original." },
  { id: "communications", icon: MessagesSquare, title: "Team communications", description: "Use direct, group, site and incident channels, with priority messages and file sharing." },
  { id: "evidence", icon: FolderLock, title: "Evidence", description: "Store files privately and control sharing with revocable links for approved recipients." },
  { id: "intelligence", icon: ShieldCheck, title: "Intelligence", description: "Grade information, record approvals, share briefings and review reports when due." },
  { id: "workforce", icon: UsersRound, title: "Workforce", description: "Manage employee records and build rosters in the desktop workspace." },
];

export default function PlatformPage() {
  return <>
    <PageIntro label="Platform" title="One workspace for the whole operation.">
      <p>Officers, control rooms and managers work from the same operational record. Each role gets the tools it needs.</p>
    </PageIntro>
    <section className="marketing-section">
      <Container>
        <div className="marketing-section-heading"><div><Eyebrow>Workspaces</Eyebrow><h2>Start with how your team works.</h2></div></div>
        <div className="marketing-card-grid">
          {workspaces.map(({ id, icon: Icon, title, detail, description }) => <article key={id} id={id} className="marketing-card">
            <span className="marketing-card-icon"><Icon size={23} aria-hidden /></span>
            <h3>{title}</h3><p className="marketing-card-detail">{detail}</p><p>{description}</p>
          </article>)}
        </div>
      </Container>
    </section>
    <section className="marketing-section marketing-section--tint">
      <Container>
        <div className="marketing-section-heading">
          <div><Eyebrow>Capabilities</Eyebrow><h2>From the first report to the final review.</h2></div>
          <p>Use the tools your operation needs, with access based on a person’s role and site assignments.</p>
        </div>
        <div className="marketing-card-grid">
          {modules.map(({ id, icon: Icon, title, description }) => <article key={id} id={id} className="marketing-card">
            <span className="marketing-card-icon"><Icon size={23} aria-hidden /></span>
            <h3>{title}</h3><p>{description}</p>
          </article>)}
        </div>
      </Container>
    </section>
    <DemoBanner title="Take a look at your workflow in Vardren.">We can walk through how your team would handle incidents, site records and reviews.</DemoBanner>
  </>;
}
