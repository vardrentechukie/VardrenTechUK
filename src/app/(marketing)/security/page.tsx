import type { Metadata } from "next";
import { Check, FolderLock, KeyRound, Lock, ScrollText, UsersRound, WifiOff } from "lucide-react";
import { Container, DemoBanner, Eyebrow, PageIntro } from "@/components/marketing/ui";

export const metadata: Metadata = {
  title: "Security",
  description: "Learn about Vardren’s account security, site permissions, private evidence storage, audit history and encrypted offline records.",
};

const controls = [
  { icon: KeyRound, title: "Account security", points: ["Authenticator-app two-step sign-in.", "HTTP-only session cookies and an eight-hour absolute session limit by default.", "Recovery codes and the ability to sign out other devices."] },
  { icon: UsersRound, title: "Site and role permissions", points: ["Access assigned to roles and sites.", "Approval permissions for sensitive workflows.", "Restricted channels and intelligence views."] },
  { icon: FolderLock, title: "Private file sharing", points: ["Files stored privately and opened through short-lived links.", "Revocable sharing links for external recipients.", "Audit entries for sensitive file access."] },
  { icon: ScrollText, title: "Audit and retention", points: ["Audit history for sensitive and administrative actions.", "Finalised notebook entries are locked, with amendments kept alongside the original.", "Scheduled retention reviews. Chat deletion requires an explicit company setting."] },
  { icon: Lock, title: "Data and credentials", points: ["Application records and files are stored in a private backend.", "Integration credentials are encrypted before storage.", "The browser only receives credentials scoped to its permitted operations."] },
  { icon: WifiOff, title: "Offline records", points: ["Pending records are encrypted on the device and scoped to the account and organisation.", "Updates sync after connectivity returns.", "A person reviews conflicting edits before resolving them."] },
];

export default function SecurityPage() {
  return <>
    <PageIntro label="Security" title="Protect the records your team relies on.">
      <p>Manage who can access sensitive information, keep a trace of important actions and control how you share evidence.</p>
    </PageIntro>
    <section className="marketing-section">
      <Container>
        <div className="marketing-section-heading"><div><Eyebrow>Security controls</Eyebrow><h2>Know how your records are protected.</h2></div></div>
        <div className="marketing-card-grid marketing-card-grid--two">
          {controls.map(({ icon: Icon, title, points }) => <article key={title} className="marketing-card">
            <span className="marketing-card-icon"><Icon size={23} aria-hidden /></span>
            <h3>{title}</h3>
            <ul className="marketing-checklist">{points.map((point) => <li key={point}><Check size={17} aria-hidden />{point}</li>)}</ul>
          </article>)}
        </div>
      </Container>
    </section>
    <section className="marketing-section marketing-section--tint">
      <Container className="marketing-section-heading marketing-section-heading--last">
        <div><Eyebrow>Using Vardren safely</Eyebrow><h2>Keep people and policies in the loop.</h2></div>
        <div className="marketing-notes">
          <p>People who can open a conversation can save its shared files. Review membership before sharing sensitive material.</p>
          <p>Emergency alerts notify your team in Vardren. In an emergency, call 999 or 112.</p>
          <p>Synchronise pending records before clearing browser data, which also clears unsent records.</p>
        </div>
      </Container>
    </section>
    <DemoBanner title="Have a question about security?">Tell us what your team needs to verify and we’ll cover it in your demo.</DemoBanner>
  </>;
}
