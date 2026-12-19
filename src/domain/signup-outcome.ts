/**
 * What the sign-up screen does when the step after account creation (first sign-in and workspace load) throws.
 * Two-step sign-in is mandatory, so a brand-new account always meets MfaEnrollmentRequired there. The account and
 * organisation already exist at that point, so it is the cue to enrol an authenticator, never a failed sign-up.
 * There is deliberately no outcome that skips enrolment.
 */
export type SignupFailureOutcome = "enrol-authenticator" | "failed";

export function afterSignupFailure(error: unknown): SignupFailureOutcome {
  return (error as { code?: unknown } | null)?.code === "MFA_ENROLLMENT_REQUIRED" ? "enrol-authenticator" : "failed";
}
