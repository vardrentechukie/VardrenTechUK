import { D, type useVardren } from "./store";
import type { WorkspaceSession } from "@/services/contracts";

type LoginResult = WorkspaceSession;
type Store = ReturnType<typeof useVardren>;

/** Copies a signed-in workspace session into the shared store and the legacy data module. Used by the sign-in flow and by the legacy host while sections are migrated. */
export function applyWorkspaceSession(s: Store, result: LoginResult) {
  s.prepareWorkspace();
  D.me.id = result.officer.id;
  D.me.name = result.officer.name;
  D.me.collar = result.officer.collarNumber;
  D.me.sia = result.officer.siaLicence;
  D.me.device = "This browser · local session";
  D.ORG.name = result.organizationName;
  D.ORG.tenants.splice(0,D.ORG.tenants.length,result.organizationName);
  D.ORG.id = result.officer.organisationId;
  D.sites.splice(0, D.sites.length, ...result.sites.map((site) => ({
    ...site,env:(site.environment??s.env.id) as typeof s.env.id,client:site.client??result.organizationName,zones:site.zones?.length?site.zones:["General"],jurisdiction:(site.jurisdiction??"scotland") as typeof s.jurisdiction.id,town:site.region,
  })));
  D.incidents.splice(0, D.incidents.length, ...result.incidents);
  D.evidence.splice(0, D.evidence.length, ...result.evidence);
  s.setAuthenticatedRoleId(result.officer.roleId??({ officer: "security-officer", supervisor: "supervisor", controller: "control-operator", admin: "org-admin" } as const)[result.officer.role]);
  if(result.preferences)s.applyPreferences(result.preferences);
  s.setGrantedCapabilities(result.officer.capabilities ?? []);
  s.replaceIncidents(result.incidents);
  s.setEvidence(result.evidence);
  s.setBackendIdentity(`${result.officer.organisationId}/${result.officer.id}`);
  s.setFrontline(result.officer.frontline === true);
  s.setBackendUser(result.officer.name);
}
