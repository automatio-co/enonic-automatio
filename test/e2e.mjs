// Asks in Content Studio of a real Enonic XP and waits for the answer.
// node e2e.mjs <folder for pictures> <file with the calls> <id of the article>
import fs from "node:fs";
import { chromium } from "playwright-core";

const [, , pictures, sent, article] = process.argv;
const base = "http://localhost:8080";
const ok = (what, isTrue, more = "") => {
  if (!isTrue) throw new Error(`Not true: ${what} ${more}`);
  console.log(`  ok: ${what}`);
};
const calls = () => fs.readFileSync(sent, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const page = await context.newPage();
page.setDefaultTimeout(60000);
page.on("console", (message) => message.type() === "error" && console.log(`  page: ${message.text().slice(0, 300)}`));
const picture = async (name) => {
  await page.screenshot({ path: `${pictures}/${name}.png` });
  fs.writeFileSync(`${pictures}/${name}.html`, await page.content());
};
try {
  await page.goto(`${base}/admin`);
  await page.locator("input[type=password]").waitFor();
  await picture("login");
  await page.locator("input:not([type=password]):not([type=hidden])").first().fill("su");
  await page.locator("input[type=password]").fill("password");
  await page.locator("input[type=password]").press("Enter");
  await page.waitForTimeout(5000);
  await picture("home");
  await page.goto(`${base}/admin/com.enonic.app.contentstudio/main#/magazine/browse`);
  await page.waitForTimeout(15000);
  await picture("studio");

  await page.getByText("Two bridges, one day").first().click();
  await page.waitForTimeout(3000);
  await page.mouse.click(1562, 90); // the sign for the context panel
  await page.waitForTimeout(4000);
  await picture("details");
  await page.locator("[id^=WidgetsSelector] [aria-label=Toggle], [id^=WidgetsSelector] ~ [aria-label=Toggle]").first().click();
  await page.waitForTimeout(1500);
  await picture("panels");
  await page.getByRole("option", { name: "Automatio" }).click();
  const widget = page.locator("#automatio");
  await widget.locator("form").waitFor();
  await picture("widget");
  ok("the panel shows the form", true);

  await widget.getByLabel("Check facts").check();
  await widget.getByLabel("Send the text of this content along").check();
  await widget.getByRole("button", { name: "Ask" }).click();
  await widget.getByRole("button", { name: "Copy" }).waitFor();
  await picture("answer");
  ok("the links of the answer are there", (await widget.locator(".automatio-answer a[href^=https]").count()) > 1);
  const asked = calls().filter((call) => call.method === "POST");
  ok("it was asked once", asked.length === 1, JSON.stringify(asked));
  ok("the text of the article went along", asked[0].body.goal.includes("opened in 1849") && !asked[0].body.goal.includes("<p>"), asked[0].body.goal);
  fs.writeFileSync(`${pictures}/goal.txt`, asked[0].body.goal);

  const url = await widget.evaluate((one) => ({ ask: one.dataset.ask, job: one.dataset.job }));
  const post = (data, headers = {}) => page.request.post(base + url.ask, { data, headers });
  ok("an empty question is refused", (await post({ id: "0123456789abcdef", text: " " })).status() === 400);
  ok("a form of another site is refused", (await page.request.post(base + url.ask, { form: { text: "x" } })).status() === 415);
  ok("a content that is not there is refused", (await post({ id: "0123456789abcdef", along: true, kind: "check", contentId: "nothing", repository: "com.enonic.cms.magazine" })).status() === 404);
  ok("the answer to a question of somebody else is not shown", (await page.request.get(`${base + url.job}?id=job-of-another`)).status() === 404);
  ok("without a login nothing is shown", ![200].includes((await (await browser.newContext()).request.get(`${base + url.job}?id=job-1`)).status()));
  console.log("PASS");
} catch (error) {
  await picture("failed");
  throw error;
} finally {
  await browser.close();
}
