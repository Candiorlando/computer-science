// One client list for caseload, case search, the roster, and the IPE builder.
// A counselor sees only clients assigned inside their own tenant. A case
// that exists but is outside this list is denied.

import { isMasterAdmin } from "./rbac";
import { visibleCounselorsFor } from "./tenants";
import {
  findClientByCaseId,
  getCounselorClients,
  sortCaseload,
  type ClientUser,
  type CounselorUser,
} from "./users";

export type CaseAccess = "ok" | "missing" | "denied";

export function clientsForCounselor(viewer: CounselorUser): ClientUser[] {
  if (isMasterAdmin(viewer)) return [];
  const byCase = new Map<string, ClientUser>();
  for (const counselor of visibleCounselorsFor(viewer)) {
    for (const client of getCounselorClients(counselor)) {
      byCase.set(client.caseId, client);
    }
  }
  return sortCaseload([...byCase.values()]);
}

export function caseAccess(viewer: CounselorUser, caseId: string): CaseAccess {
  const client = findClientByCaseId(caseId);
  if (!client) return "missing";
  if (isMasterAdmin(viewer)) return "denied";
  return clientsForCounselor(viewer).some((item) => item.caseId === caseId) ? "ok" : "denied";
}
