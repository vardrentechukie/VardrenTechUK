import type { Metadata } from "next";
import { ButtonLink, Container, Eyebrow, Heading, Lead, Section } from "@/components/marketing/ui";
import { catalogue, groupNames, type AppGroup } from "@/config/catalogue";

export const metadata: Metadata = {
  title: "Platform",
  description: "Vardren modules: incidents, the daily occurrence book, officer notebooks, intelligence, communications and administration.",
};

const groupBlurbs: Partial<Record<AppGroup, string>> = {
  core: "The everyday record: notebook entries, incidents, the daily occurrence book and chat.",
  intel: "Graded intelligence reports, alerts and briefings with approval and review dates.",
};

const order: AppGroup[] = ["core", "intel"];

export default function PlatformPage() {
  return (
    <>
      <section className="bg-(--vardren-midnight-navy) py-20 sm:py-24">
        <Container>
          <Eyebrow tone="dark">Platform</Eyebrow>
          <Heading as="h1" tone="dark" className="mt-4 max-w-3xl">One platform for the whole operation.</Heading>
          <Lead tone="dark" className="mt-5 max-w-2xl">Officers use Vardren Mobile, supervisors and control use the desktop portal, and administrators configure the rest. They all read and write the same record, so what an officer saves is what control and supervisors see.</Lead>
        </Container>
      </section>

      <Section>
        <div className="grid gap-8 md:grid-cols-3">
          {[
            ["Vardren Mobile", "The officer’s workspace on their own device: a notebook, incident reporting, the occurrence book and chat, with an emergency alert always within reach."],
            ["Desktop portal", "Incidents, the occurrence book, intelligence approvals and chat for supervisors and control rooms."],
            ["Vardren Admin", "Organisation set-up for your administrators: sites, members, roles, retention, integrations and approval rules."],
          ].map(([name, body]) => (
            <div key={name} className="rounded-2xl border border-border-strong bg-(--vardren-cloud-grey) p-6">
              <h2 className="text-xl font-semibold text-(--vardren-midnight-navy)">{name}</h2>
              <p className="mt-2 leading-relaxed text-fg-secondary">{body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section tone="grey">
        <div className="max-w-2xl">
          <Eyebrow>Modules</Eyebrow>
          <Heading className="mt-3">Switch on what you use. Hide what you don’t.</Heading>
          <Lead className="mt-4">Your administrators decide which modules are available and who can use them. Every module below is part of the platform.</Lead>
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {order.map((group) => {
            const apps = catalogue.filter((app) => app.group === group);
            return (
              <section key={group} aria-labelledby={`group-${group}`} className="rounded-2xl border border-border-strong bg-white p-6">
                <h3 id={`group-${group}`} className="text-lg font-semibold text-(--vardren-midnight-navy)">{groupNames[group]}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-fg-secondary">{groupBlurbs[group] ?? ""}</p>
                <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                  {apps.map(({ id, name, Icon }) => (
                    <li key={id} className="flex items-center gap-2.5 text-[15px] text-fg-secondary">
                      <Icon className="size-4 shrink-0 text-(--vardren-signal-blue)" aria-hidden />{name}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-3">
          {[
            ["Roles that match your structure", "Security officers, supervisors, control room operators and administrators each get the tools and permissions their job needs, and your administrators can adjust them."],
            ["Approvals you control", "Choose which roles can approve incidents and intelligence, and who can send broadcasts and check-in requests."],
            ["Connect your other systems", "Store integration credentials securely for rostering and other tools, and preview a roster before you rely on it."],
          ].map(([title, body]) => (
            <div key={title}>
              <h3 className="text-lg font-semibold text-(--vardren-midnight-navy)">{title}</h3>
              <p className="mt-2 leading-relaxed text-fg-secondary">{body}</p>
            </div>
          ))}
        </div>
      </Section>

      <section className="bg-(--vardren-midnight-navy)">
        <Container className="flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
          <h2 className="max-w-xl font-brand text-3xl font-extrabold tracking-tight text-white">Want to see it working with your sites and roles?</h2>
          <ButtonLink href="/contact" arrow>Request a demo</ButtonLink>
        </Container>
      </section>
    </>
  );
}
