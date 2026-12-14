import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { Container, signInHref } from "./ui";

export function SiteFooter() {
  return <footer className="marketing-footer">
    <Container>
      <div className="marketing-footer-main">
        <div>
          <Link href="/" aria-label="Vardren home"><Wordmark tone="reverse" height={38} /></Link>
          <p>Security operations software for teams across the UK and Ireland.</p>
        </div>
        <nav aria-label="Product">
          <p>Product</p>
          <Link href="/platform">Platform</Link>
          <Link href="/security">Security</Link>
        </nav>
        <nav aria-label="Get in touch">
          <p>Get in touch</p>
          <Link href="/contact">Book a demo</Link>
          <a href={signInHref}>Sign in</a>
        </nav>
      </div>
      <p className="marketing-footer-bottom">© Vardren. All rights reserved.</p>
    </Container>
  </footer>;
}
