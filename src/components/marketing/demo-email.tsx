"use client";

import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

export const demoEmailKey = "vardren-marketing-demo-email";

export function DemoEmail() {
  const router = useRouter();

  function continueToDemo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    if (typeof email === "string") {
      try { sessionStorage.setItem(demoEmailKey, email.trim()); }
      catch { /* The contact form still works when browser storage is unavailable. */ }
    }
    router.push("/contact");
  }

  return (
    <form className="marketing-demo-email" method="post" onSubmit={continueToDemo}>
      <label htmlFor="marketing-demo-email" className="sr-only">Work email</label>
      <input id="marketing-demo-email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="Enter your work email" required />
      <button type="submit" className="marketing-button marketing-button--primary">Book a demo <ArrowUpRight size={17} aria-hidden /></button>
    </form>
  );
}
