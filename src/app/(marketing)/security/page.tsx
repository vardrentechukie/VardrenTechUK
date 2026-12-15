import type { Metadata } from "next";
import { ClipboardList, FolderLock, KeyRound, Lock, ScrollText, ShieldCheck, UsersRound, WifiOff } from "lucide-react";
import { ButtonLink, Container, Eyebrow, Heading, Lead, Section } from "@/components/marketing/ui";

export const metadata: Metadata = {
  title: "Security",
  description: "How Vardren protects security operations data: authentication, access control, communications integrity, audit history and retention.",
};

const areas = [
  { icon: KeyRound, title: "Authentication", points: ["Salted password hashing and HTTP-only session cookies", "Authenticator-app two-factor verification, which administrators can require", "Sessions with an absolute eight-hour lifetime by default", "Saved recovery codes. Using one signs out every session and resets the authenticator", "Rate limits on sign-in, sign-up and recovery"] },
  { icon: UsersRound, title: "Access control", points: ["Permissions by role, adjustable by your administrators", "People only see the sites they are assigned to", "Restricted intelligence limited to supervisors", "Approval workflows for incidents and intelligence", "Review and sign out of devices and sessions from the admin area"] },
  { icon: FolderLock, title: "Communications integrity", points: ["Sent messages cannot be deleted; edits and withdrawals keep the original on record", "Acknowledgements are recorded with the person and the time", "Client pages use private, expiring links that supervisors can revoke at any time", "Shared files are stored privately and opened through short-lived links", "Previews and downloads of shared files are written to the audit history", "Restricted channels are limited to supervisors and control"] },
  { icon: ScrollText, title: "Audit and retention", points: ["Audit history for sensitive actions and administrative changes", "Finalised notebook entries are locked, and amendments are recorded alongside the original", "Retention review on a schedule you set. Nothing is deleted automatically"] },
  { icon: Lock, title: "Data protection", points: ["Application data held in a private database and storage, accessed only through the Vardren server", "Integration credentials encrypted before they are stored", "The browser never receives database credentials", "Database access for public roles is removed from application tables"] },
  { icon: WifiOff, title: "Working offline", points: ["Pending records are encrypted on the device with non-extractable keys", "Records are scoped to the person’s account and organisation", "Conflicts are shown and resolved by a person, not overwritten", "Clearing browser data also clears unsent records, so sync promptly"] },
];

export default function SecurityPage() {
  return (
    <>
      <section className="bg-(--vardren-midnight-navy) py-20 sm:py-24">
        <Container>
          <Eyebrow tone="dark">Security</Eyebrow>
          <Heading as="h1" tone="dark" className="mt-4 max-w-3xl">Built for records that matter.</Heading>
          <Lead tone="dark" className="mt-5 max-w-2xl">Security companies hold sensitive information about people, incidents and intelligence. Vardren is designed so that your organisation controls who can reach it, and every important action leaves a trace.</Lead>
        </Container>
      </section>

      <Section>
        <div className="grid gap-6 md:grid-cols-2">
          {areas.map(({ icon: Icon, title, points }) => (
            <section key={title} className="rounded-2xl border border-border-strong bg-white p-7 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-(--blue-50) text-(--vardren-signal-blue)"><Icon className="size-5" aria-hidden /></span>
                <h2 className="text-xl font-semibold text-(--vardren-midnight-navy)">{title}</h2>
              </div>
              <ul className="mt-5 grid gap-3">
                {points.map((point) => (
                  <li key={point} className="flex gap-3 text-[15px] leading-relaxed text-fg-secondary"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-(--vardren-signal-blue)" aria-hidden />{point}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Section>

      <Section tone="grey">
        <div className="max-w-3xl">
          <div className="flex items-center gap-3"><ClipboardList className="size-6 text-(--vardren-signal-blue)" aria-hidden /><Eyebrow>Good to know</Eyebrow></div>
          <Heading className="mt-3">Honest about what the platform does and doesn’t do.</Heading>
          <div className="mt-6 grid gap-4 leading-relaxed text-fg-secondary">
            <p>Anyone who can open a conversation can save the files shared in it, so add people to channels and groups with care. Emergency alerts are messages in Vardren. They do not contact the emergency services and are not a monitored alarm.</p>
            <p>Vardren helps your organisation keep and protect its records. It does not replace your own policies, data protection assessments or legal advice.</p>
          </div>
          <ButtonLink href="/contact" arrow className="mt-8">Ask us a security question</ButtonLink>
        </div>
      </Section>
    </>
  );
}
