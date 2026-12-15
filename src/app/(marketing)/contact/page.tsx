import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { Container, Eyebrow, Heading, Lead } from "@/components/marketing/ui";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Request a demo",
  description: "Tell us about your security operation and we’ll show you how Vardren would work for your officers, supervisors and control room.",
};

export default function ContactPage() {
  return (
    <section className="bg-(--vardren-cloud-grey) py-16 sm:py-24">
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <Eyebrow>Request a demo</Eyebrow>
          <Heading as="h1" className="mt-4">Let’s talk about your operation.</Heading>
          <Lead className="mt-5">Tell us a little about your company and what you’d like to improve. We’ll get back to you to arrange a walkthrough.</Lead>
          <ul className="mt-8 grid gap-4 text-fg-secondary">
            {["A walkthrough built around your sites and roles", "Answers to your security and data questions", "No obligation, and no sales pressure"].map((item) => (
              <li key={item} className="flex gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-(--vardren-signal-blue)" aria-hidden />{item}</li>
            ))}
          </ul>
        </div>
        <ContactForm />
      </Container>
    </section>
  );
}
