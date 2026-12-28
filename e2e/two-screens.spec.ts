import { expect, test, type Page } from "@playwright/test";

/** Notes, on the page's own clock, the first moment a flap lifts. Both pages share this machine's clock. */
const watch = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { lifted?: number };
  new MutationObserver(() => { if (!w.lifted && document.querySelector(".paper.open")) w.lifted = Date.now(); })
    .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
});
const lifted = (page: Page) => page.evaluate(() => (window as unknown as { lifted?: number }).lifted);

async function seal(page: Page, marble: string, why: string) {
  await page.getByRole("radio", { name: marble }).check();
  await page.getByLabel("Why, for the record").fill(why);
  await page.getByRole("button", { name: "Seal it" }).click();
  await expect(page.getByRole("heading", { name: "Your call is sealed" })).toBeVisible();
}

test("two browsers seal, open together, settle and check", async ({ browser, baseURL }) => {
  const laptop = await (await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } })).newPage();
  const phone = await (await browser.newContext({ baseURL, viewport: { width: 375, height: 812 } })).newPage();
  const problems: string[] = [];
  for (const p of [laptop, phone]) p.on("pageerror", (e) => problems.push(e.message));
  const sent: string[] = []; // every websocket frame that leaves the laptop
  laptop.on("websocket", (ws) => ws.on("framesent", (f) => sent.push(String(f.payload))));

  await laptop.goto("/");
  await laptop.getByLabel("Your name").first().fill("Asha");
  await laptop.getByLabel("Time to seal").selectOption("30 seconds");
  await laptop.getByRole("button", { name: "Start a race" }).click();
  await expect(laptop.getByRole("heading", { name: "What's your call?" })).toBeVisible();
  const address = new URL(laptop.url()).pathname;
  console.log("envelope", address);

  await phone.goto(address);
  await phone.getByLabel("Your name").fill("Ben");
  await phone.getByRole("button", { name: "Take a seat" }).click();
  await expect(phone.getByRole("heading", { name: "What's your call?" })).toBeVisible();

  await seal(laptop, "Fern", "It has never let me down");
  await seal(phone, "Coral", "Red ones go faster");
  await expect(phone.getByText("Sealed by you")).toBeVisible();
  expect(sent.join("")).toContain("envelopes:seal"); // the seal did leave this browser
  expect(sent.join("")).not.toContain("It has never let me down"); // and what it says did not
  await phone.screenshot({ path: "e2e/shots/1-sealed-phone.png", fullPage: true });

  await expect(laptop.getByText("Locked. It opens in", { exact: true })).toBeVisible({ timeout: 40_000 });
  await laptop.screenshot({ path: "e2e/shots/2-locked.png", fullPage: true });
  await Promise.all([watch(laptop), watch(phone)]);
  await Promise.all([laptop, phone].map((p) => expect(p.locator(".paper.open").first()).toBeAttached({ timeout: 60_000 })));
  const [a, b] = [await lifted(laptop), await lifted(phone)];
  console.log("screens apart, in ms:", Math.abs(a! - b!));
  expect(Math.abs(a! - b!)).toBeLessThan(1000);
  await laptop.waitForTimeout(1500);
  await laptop.screenshot({ path: "e2e/shots/3-opening.png", fullPage: true });
  for (const p of [laptop, phone]) {
    await expect(p.getByText("It has never let me down")).toBeVisible();
    await expect(p.getByText("Red ones go faster")).toBeVisible();
    await expect(p.locator(".paper.open")).toHaveCount(5);
  }

  // Settled by two machines if their keys are set, otherwise both friends agree with what was printed.
  await expect(laptop.locator(".reading .value").first()).toBeVisible({ timeout: 40_000 });
  const winner = await laptop.locator(".lane.won .lane-name").innerText();
  await expect(laptop.locator(".reading .value").first()).toHaveText(winner);
  for (const p of [laptop, phone]) {
    const vote = p.locator("section.settle").getByRole("button", { name: winner });
    if (await vote.isVisible().catch(() => false)) await vote.click();
  }
  await expect(phone.locator(".answer .count-time")).toHaveText(winner, { timeout: 20_000 });
  await expect(laptop.getByText(/screens opened within/)).toBeVisible();
  console.log(await laptop.getByText(/screens opened within/).innerText());
  await laptop.screenshot({ path: "e2e/shots/4-settled.png", fullPage: true });
  await phone.screenshot({ path: "e2e/shots/5-settled-phone.png", fullPage: true });

  await laptop.getByRole("link", { name: "Check it yourself" }).click();
  await expect(laptop.locator(".checks .pass")).toHaveCount(5, { timeout: 15_000 });
  await laptop.getByRole("button", { name: "Change one letter of the question" }).click();
  await expect(laptop.locator(".checks .fail")).toHaveCount(1);
  await laptop.screenshot({ path: "e2e/shots/6-changed-letter.png", fullPage: true });
  expect(problems).toEqual([]);
});
