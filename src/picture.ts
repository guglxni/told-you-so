/** What goes on a picture. An invitation is a sealed envelope by night. A result is an open one by day. */
export type Scene =
  | { kind: "invite"; title: string; line: string; link: string }
  | { kind: "result"; question: string; answer: string; rows: { name: string; call: string; points: number; stamp: boolean }[] };
export type Shape = "tall" | "wide"; // tall fits a story, wide fits a post
const SIZE = { tall: [1080, 1920], wide: [1200, 675] } as const;
const SERIF = 'Chubbo, "Besley Variable", Georgia, serif', SANS = '"Schibsted Grotesk Variable", system-ui, sans-serif', HAND = 'Kalam, cursive';
type C = CanvasRenderingContext2D;

const art = new Map<string, Promise<HTMLImageElement>>();
/** The drawings the page itself uses, from styles.css. Firefox needs a size written on them before it will paint one. */
function drawing(name: string, w: number, h: number) {
  if (!art.has(name)) art.set(name, new Promise((ok, no) => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim().replace(/^url\(["']?|["']?\)$/g, "");
    const img = new Image(); img.onload = () => ok(img); img.onerror = () => { art.delete(name); no(new Error("The picture could not be drawn. Copy the link instead.")); };
    img.src = raw.includes("width='") && name === "tint" ? raw : raw.replace("viewBox=", `width='${w}' height='${h}' viewBox=`);
  }));
  return art.get(name)!;
}

function wrap(c: C, text: string, wide: number, most: number) {
  const lines: string[] = []; let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > wide) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  if (lines.length > most) { lines.length = most; lines[most - 1] += "…"; }
  return lines.map((l) => { let s = l; while (c.measureText(s).width > wide && s.length > 2) s = `${s.replace(/…$/, "").slice(0, -1)}…`; return s; });
}
/** Writes text that shrinks until it fits, and returns where the next thing can start. */
function write(c: C, text: string, x: number, y: number, wide: number, font: (size: number) => string, size: number, most: number, lead = 1.08) {
  c.font = font(size);
  while (size > 26 && (wrap(c, text, wide, 99).length > most || Math.max(...text.split(" ").map((w) => c.measureText(w).width)) > wide)) c.font = font(size -= 4);
  for (const l of wrap(c, text, wide, most)) { c.fillText(l, x, y + size * .8); y += size * lead; }
  return y;
}
const heavy = (s: number) => `700 ${s}px ${SERIF}`, plain = (s: number) => `400 ${s}px ${SANS}`, bold = (s: number) => `600 ${s}px ${SANS}`;
const shade = (c: C, blur: number, y: number, alpha: number) => { c.shadowColor = `rgb(12 18 45 / ${alpha})`; c.shadowBlur = blur; c.shadowOffsetY = y; };
const box = (c: C, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

async function sealed(c: C, x: number, y: number, w: number, turn: number, words: string) {
  const h = w * .64, [front, flap, wax] = await Promise.all([drawing("front", 900, 600), drawing("flap", 900, 390), drawing("wax", 400, 400)]);
  c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(turn); c.translate(-w / 2, -h / 2);
  c.save(); shade(c, w * .07, w * .035, .5); c.fillStyle = "#e3bd80"; box(c, 0, 0, w, h, 6); c.restore();
  c.drawImage(front, 0, 0, w, h);
  c.save(); shade(c, 8, 4, .35); c.drawImage(flap, 0, 0, w, h * .65); c.restore();
  const s = h * .34; c.save(); shade(c, 8, 4, .5); c.drawImage(wax, w / 2 - s / 2, h * .58 - s / 2, s, s); c.restore();
  c.textAlign = "center"; c.fillStyle = "#e6eaff"; c.font = heavy(s * .3); c.fillText("T", w / 2, h * .58 + s * .1);
  c.fillStyle = "#3a2c12"; c.font = `400 ${w * .062}px ${HAND}`; c.fillText(words, w / 2, h * .9);
  c.restore();
}

/** The pocket of an open envelope, drawn over the bottom of the card. The card is drawn first, by the caller. */
async function behind(c: C, x: number, y: number, w: number) {
  const tint = await drawing("tint", 24, 16), cell = document.createElement("canvas"); cell.width = 24; cell.height = 16;
  cell.getContext("2d")!.drawImage(tint, 0, 0, 24, 16); // Safari won't save a canvas painted with a pattern made straight from an SVG
  const print = c.createPattern(cell, "repeat")!; print.setTransform(new DOMMatrix().scale(1.6));
  c.save(); shade(c, 50, 24, .35); c.fillStyle = "#c9d1ef"; c.fillRect(x, y, w, w * .3); c.restore();
  c.fillStyle = print; c.fillRect(x, y, w, w * .3);
}

function stamp(c: C, right: number, y: number, size: number) {
  c.save(); c.font = heavy(size); const w = c.measureText("Told you so").width + size * 1.1, h = size * 1.75;
  c.translate(right - w / 2, y + h / 2); c.rotate(-.1); c.fillStyle = "#fdfcf8"; box(c, -w / 2, -h / 2, w, h, 9);
  c.strokeStyle = c.fillStyle = "#2136c9"; c.lineWidth = size * .11; c.stroke(); c.textAlign = "center"; c.fillText("Told you so", 0, size * .34); c.restore();
}

export async function draw(scene: Scene, shape: Shape, code: HTMLCanvasElement | null): Promise<Blob> {
  await Promise.allSettled([document.fonts.load("700 40px Chubbo"), document.fonts.load("700 40px 'Besley Variable'"), document.fonts.load("400 40px Kalam"), document.fonts.load("600 40px 'Schibsted Grotesk Variable'")]);
  const [W, H] = SIZE[shape], tall = shape === "tall", canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!, edge = tall ? 90 : 64, host = location.host;
  // Instagram covers the top and bottom of a story, so everything stays between 230 and 1,600.
  if (scene.kind === "invite") {
    c.fillStyle = "#171e3b"; c.fillRect(0, 0, W, H);
    const [gx, gy, r] = tall ? [W / 2, 1010, 900] : [W * .76, H * .42, 560], glow = c.createRadialGradient(gx, gy, 0, gx, gy, r);
    glow.addColorStop(0, "rgb(250 214 150 / .6)"); glow.addColorStop(.45, "rgb(247 200 120 / .2)"); glow.addColorStop(1, "rgb(247 200 120 / 0)"); c.fillStyle = glow; c.fillRect(0, 0, W, H);
    c.fillStyle = "#f4f0e6"; c.font = heavy(tall ? 46 : 34); c.fillText("Told You So", edge, tall ? 268 : 88);
    const words = tall ? W - edge * 2 : W * .5 - edge;
    let y = write(c, scene.title, edge, tall ? 330 : 140, words, heavy, tall ? 112 : 68, tall ? 3 : 4, 1.02);
    c.fillStyle = "#c3cbe4"; write(c, scene.line, edge, y + (tall ? 26 : 16), words, plain, tall ? 42 : 27, 3, 1.35);
    await sealed(c, tall ? 150 : W * .54, tall ? 800 : 80, tall ? 780 : 460, tall ? -.05 : .05, "Your call");
    const q = tall ? 200 : 128, cx = tall ? edge : W * .54, cy = tall ? 1385 : H - 220, cw = tall ? W - edge * 2 : W * .46 - edge;
    c.save(); shade(c, 30, 14, .4); c.fillStyle = "#fdfcf8"; box(c, cx, cy, cw, q + 48, 8); c.restore();
    if (code) c.drawImage(code, cx + 24, cy + 24, q, q);
    const tx = cx + q + 56, room = cw - q - 80; c.fillStyle = "#1a2036"; y = write(c, "Scan it to take a seat", tx, cy + (tall ? 44 : 28), room, heavy, tall ? 46 : 28, 2);
    c.fillStyle = "#4a5270"; write(c, scene.link.replace(/^https?:\/\//, "").replace(/\/e\/.*/, ""), tx, y + 14, room, plain, tall ? 28 : 18, 1);
  } else {
    c.fillStyle = "#d3d9e6"; c.fillRect(0, 0, W, H);
    c.save(); c.shadowColor = "rgb(247 240 224 / .75)"; c.shadowBlur = 52; c.shadowOffsetX = W * 3; c.fillStyle = "#000"; // soft light, drawn as a shadow because Safari has no canvas blur
    for (const i of [0, 1, 2]) { const x = W * (.1 + i * .34 - 3); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + W * .28, 0); c.lineTo(x + W * .28 - H * .35, H * .8); c.lineTo(x - H * .35, H * .8); c.fill(); } c.restore();
    c.fillStyle = "#1a2036"; c.font = heavy(tall ? 46 : 34); c.fillText("Told You So", edge, tall ? 268 : 70);
    const most = tall ? 8 : 4, rows = scene.rows.slice(0, most), w = tall ? W - edge * 2 : W - edge * 2, inset = tall ? 28 : 28;
    const top = tall ? 340 : 104, pocket = tall ? 1320 : H - 150, x = edge;
    await behind(c, x, pocket - 6, w);
    c.save(); shade(c, 22, 4, .25); c.fillStyle = "#fdfcf8"; c.fillRect(x + inset, top, w - inset * 2, pocket - top + (tall ? 165 : 110)); c.restore();
    const l = x + inset + (tall ? 48 : 40), r = x + w - inset - (tall ? 48 : 40); c.fillStyle = "#1a2036";
    let y: number, from = l;
    if (tall) { y = write(c, scene.question, l, top + 84, r - l, heavy, 50, 3); y = write(c, scene.answer, l, y + 12, r - l, heavy, 150, 1) + 24; }
    else { write(c, scene.answer, l, write(c, scene.question, l, top + 40, (r - l) * .4, heavy, 34, 4) + 10, (r - l) * .4, heavy, 100, 2); from = l + (r - l) * .46; y = top + 30; }
    const step = Math.min(tall ? 128 : 78, (pocket - y - (tall ? 40 : 24)) / (rows.length + (scene.rows.length > most ? 1 : 0)));
    for (const row of rows) {
      c.fillStyle = "#cdd4e4"; if (tall || row !== rows[0]) c.fillRect(from, y, r - from, 2);
      const b = y + step * .5 + (tall ? 14 : 9), s = tall ? 38 : 26; c.textAlign = "right"; c.fillStyle = "#1a2036"; c.font = bold(s); c.fillText(String(row.points), r, b); c.textAlign = "left";
      const [name] = wrap(c, row.name, (r - from) * .4, 1); c.fillText(name, from, b); const after = from + c.measureText(name).width + s * .6;
      c.font = plain(s); c.fillStyle = row.stamp ? "#2136c9" : "#4a5270"; c.fillText(wrap(c, row.call, r - after - s * 2.6, 1)[0], after, b); y += step;
    }
    if (scene.rows.length > most) { c.fillStyle = "#4a5270"; c.font = plain(tall ? 32 : 22); c.fillText(`and ${scene.rows.length - most} more`, from, y + step * .6); }
    const front = await drawing("front", 900, 600), deep = tall ? 280 : 190; c.save(); shade(c, 10, -3, .2); c.drawImage(front, x, pocket, w, deep); c.restore();
    if (scene.rows.some((s) => s.stamp)) stamp(c, x + w + (tall ? 20 : 14), top - (tall ? 62 : 40), tall ? 56 : 36);
    if (tall) { c.textAlign = "center"; c.fillStyle = "#3a2c12"; c.font = `400 46px ${HAND}`; c.fillText(host, W / 2, pocket + deep - 36, w - 80); }
    else { c.font = heavy(34); const x2 = edge + c.measureText("Told You So").width + 24; c.fillStyle = "#4a5270"; c.font = plain(22); c.fillText(host, x2, 69); }
  }
  const failed = new Error("This browser could not make the picture. Take a screenshot, or copy the link.");
  return new Promise((ok, no) => { try { canvas.toBlob((b) => (b ? ok(b) : no(failed)), "image/png"); } catch { no(failed); } });
}
