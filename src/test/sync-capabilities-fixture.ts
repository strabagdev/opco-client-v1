/** Explicit modern capability route for synthetic transports that exercise business writes. */
export function syncCapabilitiesFixtureResponse(url: unknown): Response | undefined {
  const match = new URL(String(url)).pathname.match(/\/contracts\/([^/]+)\/sync-capabilities$/);
  if (!match) return undefined;
  return Response.json({ok:true,data:{version:1,scope:{contractId:decodeURIComponent(match[1])},
    records:{create:"original-receipt-v1",legacyReplay:"identity-v1",patch:"original-receipt-v1",reconciliation:"revision-bound-v1"},stateUpdate:{atomicReceipt:true}}});
}
