// Sets up the notification in the web interface of a real PRTG, lets a sensor fail and waits for the answer in its comments.
// node e2e.mjs <folder for pictures> <script of this repository> <lines the stand-in got>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { chromium } from "playwright-core";

const [, , pictures, script, sent] = process.argv;
const base = "http://127.0.0.1";
const login = "username=prtgadmin&password=prtgadmin";
const pause = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const api = async (path) => {
  const response = await fetch(`${base}/api/${path}&${login}`);
  return { status: response.status, text: await response.text() };
};
const ok = (what, isTrue, more = "") => {
  if (!isTrue) throw new Error(`Not true: ${what} ${more}`);
  console.log(`  ok: ${what}`);
};
const until = async (what, seconds, check) => {
  let last;
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await pause(3)) {
    last = await check();
    if (last) return ok(what, true) ?? last;
  }
  throw new Error(`Waited in vain: ${what}`);
};
const comments = async (id) => (await api(`getobjectproperty.htm?id=${id}&name=comments&show=nohtmlencode`)).text;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const picture = async (name) => {
  await page.screenshot({ path: `${pictures}/${name}.png` });
  fs.writeFileSync(`${pictures}/${name}.html`, await page.content());
};
// The same forms a person fills in, sent the way their page sends them.
const form = (address, fields) =>
  page.evaluate(async ([url, values]) => {
    const text = await (await fetch(url)).text();
    const element = new DOMParser().parseFromString(text, "text/html").querySelector("form[action='/editsettings']");
    const data = new FormData(element);
    for (const [name, value] of Object.entries(values)) {
      const real = [...data.keys(), ...[...element.elements].map((one) => one.name)].find((one) => one === name || one.replace(/\d+$/, "") === name);
      data.delete(real ?? name);
      data.append(real ?? name, value);
    }
    const token = document.querySelector("[name=csrf-token], #csrf-token")?.content ?? document.querySelector(".csrf-token, [data-csrf-token]")?.dataset.csrfToken;
    const answer = await fetch("/editsettings", { method: "POST", body: data, headers: { "X-Requested-With": "XMLHttpRequest", ...(token && { "anti-csrf-token": token }) } });
    return { status: answer.status, text: (await answer.text()).slice(0, 4000), names: [...data.entries()].map(([key, value]) => `${key}=${value}`).join("\n").slice(0, 6000) };
  }, [address, fields]);

try {
  await until("PRTG answers", 300, async () => (await api("getstatus.htm?id=0").catch(() => ({}))).status === 200);
  await page.goto(`${base}/index.htm`);
  await page.fill("input[name=username]", "prtgadmin");
  await page.fill("input[name=password]", "prtgadmin");
  await page.click("[type=submit]");
  await page.waitForURL(/welcome|home/);

  const key = await form("/controls/addapikey.htm?id=100", { name_: "Automatio", access_: "2" });
  fs.writeFileSync(`${pictures}/key.txt`, `${key.status}\n${key.names}`);
  console.log("key form", key.status, key.text.replace(/[A-Z0-9]{20,}=*/g, "<key>").slice(0, 1500));
  const sensor = await api("table.json?content=sensors&output=json&columns=objid,name,type,status,message");
  console.log(sensor.text.slice(0, 2500));
  await page.goto(`${base}/addsensor.htm?id=40`);
  await page.fill("input[placeholder*='search'], .sensorlookup input[type=text]", "HTTP").catch((e) => console.log(e.message.slice(0, 200)));
  await pause(3);
  await picture("search");
  const links = await page.$$eval("[data-sensortype], .sensorkind, a[href*=addsensor]", (all) => all.slice(0, 400).map((one) => one.outerHTML.slice(0, 200)).filter((one) => /http/i.test(one)).slice(0, 10));
  console.log(links.join("\n"));
  const edit = await form("/controls/editnotification.htm?id=300", { active_10: "10", address_10: "Automatio-Answer.ps1", message_10: "-SensorId %sensorid", active_17: "0" });
  fs.writeFileSync(`${pictures}/edit.txt`, `${edit.status}\n${edit.names}\n\n${edit.text}`);
  console.log("notification", edit.status, edit.text.slice(0, 600));
} catch (error) {
  await picture("failed");
  throw error;
} finally {
  await browser.close();
}
