
/** Reports errors and opening delays. Loaded only when a DSN is set. Replay stays off: it would film unsealed calls. */
let sdk: typeof import("@sentry/react") | undefined;

const clean = (text: string) => text.replace(/seat=[0-9a-f]+/g, "seat=hidden").replace(/\/(r|e|check)\/[^/?#\s]+/g, "/$1/hidden");

export async function startSentry(dsn: string) {
  if (sdk) return;
  sdk = await import("@sentry/react");
  sdk.init({
    dsn, tracesSampleRate: 1, environment: location.hostname === "localhost" ? "development" : "production",
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false },
    integrations: (all) => all.filter((i) => i.name !== "Breadcrumbs" && i.name !== "BrowserSession"),
    beforeSend: (event) => {
      if (event.request) event.request = { url: clean(event.request.url ?? "") };
      event.exception?.values?.forEach((x) => { x.value = clean(x.value ?? ""); });
      delete event.user; delete event.extra;
      return event;
    },
    beforeSendTransaction: (event) => ({ ...event, request: undefined, user: undefined, transaction: clean(event.transaction ?? "") }),
  });
}

/** From the opening second to the moment this screen lifted its flaps. */
export function reportOpening(opensAt: number, lateMs: number) {
  sdk?.startInactiveSpan({ name: "envelope opened", op: "ui.open", forceTransaction: true, startTime: opensAt / 1000,
    attributes: { "open.late_ms": lateMs } }).end((opensAt + Math.max(lateMs, 0)) / 1000);
}
export const report = (e: unknown) => { sdk?.captureException(e); };
