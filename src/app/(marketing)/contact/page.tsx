import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Container, Eyebrow } from "@/components/marketing/ui";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Book a demo",
  description: "Request a Vardren demo for your security operation in the UK or Ireland.",
};

export default function ContactPage() {
  return <section className="marketing-contact">
    <Container className="marketing-contact-grid">
      <div className="marketing-contact-copy">
        <Eyebrow>Book a demo</Eyebrow>
        <h1>Let’s talk about your operation.</h1>
        <p>Tell us how your team works today. We’ll show you where Vardren could fit.</p>
        <h2>What we can cover</h2>
        <ul className="marketing-checklist">
          <li><Check size={17} aria-hidden />How officers capture and share records</li>
          <li><Check size={17} aria-hidden />What supervisors and control rooms can see</li>
          <li><Check size={17} aria-hidden />Site permissions and evidence sharing</li>
        </ul>
      </div>
      <ContactForm />
    </Container>
  </section>;
}
