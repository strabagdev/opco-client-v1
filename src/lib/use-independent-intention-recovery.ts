import { useEffect, useState } from "react";
import { isOperationalFact, operationPolicyKey } from "./operation-integrity";
import type { OpcoApi } from "./opco-api";
import type { StateUpdateOfflineStore } from "./state-update-offline";

/** Background recovery into the existing conflicts; never part of Registrar's critical path. */
export function useIndependentIntentionRecovery(params: {
  api: OpcoApi; store: StateUpdateOfflineStore; online: boolean;
  ownerKey: string | null | undefined; token: string | null | undefined;
  contractId: string | null | undefined; appViewId: string;
  config: unknown;
}) {
  const [error, setError] = useState<string | null>(null);
  const policy = isOperationalFact(params.config) ? operationPolicyKey(params.config) : null;
  const target = (params.config as {targetEntityTypeId?:string})?.targetEntityTypeId;
  const {api, store, online, ownerKey, token, contractId, appViewId} = params;
  useEffect(() => {
    if (!policy || !online || !ownerKey || !token || !contractId || !target || !store.restoreIndependentOperations) return;
    let active = true;
    const generation = api.getAuthSessionGeneration();
    const assertCurrent = () => { if (!active || !api.isAuthSessionCurrent(generation)) throw Error("AUTH_SESSION_CHANGED"); };
    void (async () => {
      let cursor: string | undefined;
      const seen = new Set<string>();
      do {
        const page = await api.getIndependentOperations(token, contractId, appViewId, cursor);
        assertCurrent();
        await store.restoreIndependentOperations!({ownerKey,contractId,appViewId,targetEntityTypeId:target,items:page.items,assertCurrent});
        if (page.nextCursor && seen.has(page.nextCursor)) throw Error("OPERATION_LEDGER_CURSOR_REPEATED");
        if (page.nextCursor) seen.add(page.nextCursor);
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      assertCurrent();setError(null);
    })().catch(() => { if (active && api.isAuthSessionCurrent(generation)) setError("No se pudo recuperar el historial de tus intenciones. Los datos locales se conservan; vuelve a conectar para reintentarlo."); });
    return () => { active = false; };
  }, [api, store, online, ownerKey, token, contractId, appViewId, policy, target]);
  return error;
}
