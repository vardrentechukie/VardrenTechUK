import { redirect } from "next/navigation";

/** The console moved to /admin. The old address keeps working. */
export default function ConsoleRedirect() {
  redirect("/admin");
}
