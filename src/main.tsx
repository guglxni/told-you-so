import "@fontsource-variable/besley";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource/dm-mono/400.css";
import "@fontsource/kalam/400.css";
import "./styles.css";
import "./home.css";
import { ConvexProvider, ConvexReactClient, useQuery } from "convex/react";
import { Component, Suspense, lazy, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { api } from "../convex/_generated/api";
import { Ask } from "./Ask";
import { Envelope } from "./Envelope";
import { Home } from "./Home";
import { go, sentence, usePath, useServerClock } from "./lib";
import { Me } from "./Me";
import { A, SoundSwitch } from "./parts";
import { Room } from "./Room";
import { report, startSentry } from "./sentry";

const Check = lazy(() => import("./Check"));
const Account = lazy(() => import("./Account"));
const client = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

class Catch extends Component<{ children: ReactNode; at: string }, { problem?: string }> {
  state: { problem?: string } = {};
  static getDerivedStateFromError(e: unknown) { return { problem: sentence(e) }; }
  componentDidCatch(e: unknown) { report(e); }
  componentDidUpdate(old: { at: string }) { if (old.at !== this.props.at && this.state.problem) this.setState({ problem: undefined }); }
  render() {
    if (!this.state.problem) return this.props.children;
    return <main className="page narrow"><h1>That did not open</h1><p>{this.state.problem}</p>
      <p><button onClick={() => location.reload()}>Reload</button> <button className="plain" onClick={() => go("/")}>Go to the start</button></p></main>;
  }
}

function App() {
  const path = usePath();
  const start = useQuery(api.people.start);
  useServerClock();
  useEffect(() => { if (start?.sentryDsn) void startSentry(start.sentryDsn); }, [start?.sentryDsn]);
  const [, top, a, sub, b] = path.split("/");
  const screen = top === "check" && a ? <Check id={a} />
    : top === "me" ? <Me />
    : top === "callback" ? <main className="page"><p className="quiet">Signing you in</p></main>
    : top !== "r" || !a ? <Home sample={start?.sample ?? null} />
    : sub === "ask" ? <Ask code={a} readsPages={start?.readsPages ?? false} />
    : sub === "e" && b ? <Envelope key={b} code={a} id={b} />
    : <Room key={a} code={a} />;
  return <>
    <header className="top"><A to="/" className="brand">Told You So</A>
      <nav>{start?.workosId && <Suspense fallback={null}><Account clientId={start.workosId} client={client} /></Suspense>}<SoundSwitch /></nav></header>
    <Catch at={path}><Suspense fallback={<main className="page"><p className="quiet">Loading</p></main>}>{screen}</Suspense></Catch>
  </>;
}

createRoot(document.getElementById("root")!).render(<ConvexProvider client={client}><App /></ConvexProvider>);
