import "server-only";
import { applicationDefault, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { identityProjectId } from "./config";

/**
 * Firebase Admin SDK against Identity Platform, using Application Default Credentials: on Cloud Run that is the service's own
 * identity, locally it is `gcloud auth application-default login` or the Auth emulator (FIREBASE_AUTH_EMULATOR_HOST).
 * No key file is read or created.
 */
function app(): App {
  return getApps()[0] ?? initializeApp({ credential: applicationDefault(), projectId: identityProjectId() });
}

/** Auth for the Vardren staff pool (no tenant). */
export const staffAuth = () => getAuth(app());

/** Auth for one company's tenant. The tenant id comes from the database for the organisation, never from the browser. */
export const companyAuth = (tenantId: string) => {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(tenantId)) throw new Error("Invalid identity tenant id.");
  return getAuth(app()).tenantManager().authForTenant(tenantId);
};
