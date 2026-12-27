import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { useDoing } from "./parts";
import { draw, type Scene, type Shape } from "./picture";

const can = (d: ShareData) => { try { return !!navigator.canShare?.(d); } catch { return false; } };
const quit = (e: unknown) => { if ((e as Error)?.name !== "AbortError") throw e; }; // closing the share menu is not a fault

/**
 * One panel for sending a room, a question or a result. The pictures are made as soon as the panel is up,
 * because phones only open their share menu straight from a tap.
 */
export function Share({ scene, text, link, children }: { scene: Scene; text: string; link: string; children?: React.ReactNode }) {
  const code = useRef<HTMLCanvasElement>(null);
  const [files, setFiles] = useState<Record<Shape, File> | null>(null), [preview, setPreview] = useState("");
  const [said, setSaid] = useState(""), doing = useDoing();
  const key = JSON.stringify(scene);
  useEffect(() => {
    let live = true, url = "";
    const wait = setTimeout(() => void doing.run(async () => {
      const [tall, wide] = await Promise.all([draw(scene, "tall", code.current), draw(scene, "wide", code.current)]);
      if (!live) return;
      url = URL.createObjectURL(tall); setPreview(url);
      setFiles({ tall: new File([tall], "told-you-so-story.png", { type: "image/png" }), wide: new File([wide], "told-you-so.png", { type: "image/png" }) });
    }), 150);
    return () => { live = false; clearTimeout(wait); if (url) setTimeout(() => URL.revokeObjectURL(url), 5_000); };
  }, [key]);

  const copy = () => navigator.clipboard?.writeText(link).then(() => true, () => false) ?? Promise.resolve(false);
  const save = (file: File) => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5_000);
  };
  const story = () => doing.run(async () => {
    const copied = copy(), files1 = [files!.tall]; // both start inside the tap
    const sent = can({ files: files1 }) && matchMedia("(pointer: coarse)").matches ? navigator.share({ files: files1 }).catch(quit) : (save(files!.tall), null);
    const link1 = await copied ? "The link is copied, so add a Link sticker and paste it." : "Copy the link too, for a Link sticker.";
    setSaid(sent ? `Pick Instagram, then Story. ${link1}` : `The picture is saved. Add it to your story on your phone. ${link1}`);
    await sent;
  });
  const send: ShareData = scene.kind === "result" && files && can({ files: [files.wide] }) ? { files: [files.wide], text: `${text} ${link}` } : { title: "Told You So", text, url: link };
  const both = encodeURIComponent(`${text} ${link}`);

  return <div className="share">
    <QRCodeCanvas ref={code} value={link} size={400} fgColor="#1a2036" bgColor="#fdfcf8" hidden />
    <div className="share-look">{preview ? <img src={preview} alt={scene.kind === "invite" ? `An invitation: ${scene.title}` : `The result: ${scene.question} ${scene.answer}`} /> : <span className="quiet">Drawing it</span>}</div>
    <div className="share-ways">
      {children}
      <div className="picks">
        {"share" in navigator && <button type="button" className="main" onClick={() => doing.run(() => navigator.share(send).catch(quit))}>Share</button>}
        <button type="button" className="vote" onClick={async () => { if (await copy()) setSaid("The link is copied."); else window.prompt("Copy this link", link); }}>Copy link</button>
        <a className="vote" href={`https://wa.me/?text=${both}`} target="_blank" rel="noreferrer">WhatsApp</a>
        <a className="vote" href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer">Post on X</a>
        <button type="button" className="vote" disabled={!files} onClick={story}>Instagram story</button>
        <button type="button" className="vote" disabled={!files} onClick={() => { save(files!.wide); setSaid("The picture is saved."); }}>Save picture</button>
      </div>
      <p className="quiet" role="status">{said}</p>
      {doing.note}
    </div>
  </div>;
}

/** Brings friends to a room, or straight to one question in it. */
export function Invite({ code, room, ask }: { code: string; room: string; ask?: { id: string; question: string; by: string } }) {
  const link = `${location.origin}/r/${code}${ask ? `/e/${ask.id}` : ""}`;
  const scene: Scene = ask
    ? { kind: "invite", title: ask.question, line: `Seal your call before ${ask.by}. Nobody can read it until they all open.`, link }
    : { kind: "invite", title: `Take a seat at ${room}`, line: "Seal your predictions. Nobody can read them until they all open.", link };
  return <Share scene={scene} link={link} text={ask ? `${ask.question} Seal your call before ${ask.by}. Nobody can read it until they all open at once.`
    : `Take a seat at ${room}. We each seal a prediction, and nobody can read it until they all open at once.`}>
    <p>Send this to your friends, or show them the code to scan. Up to 20 can play, on any phone or laptop, with no account.</p>
    <p className="quiet">Anyone with the link can take a seat, so think before you post it in public.</p>
  </Share>;
}
