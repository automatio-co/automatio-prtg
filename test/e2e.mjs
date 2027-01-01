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
const folder = `${process.env.ProgramData}\\Automatio\\PRTG`;
const comments = async (id) => JSON.parse((await api(`table.json?content=sensors&output=json&columns=objid,comments&filter_objid=${id}`)).text).sensors[0].comments_raw;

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

  // 1. The keys, stored by the setup of the script.
  const key = await form("/controls/addapikey.htm?id=100", { name_: "Automatio", accesslevel_: "write" });
  const token = key.names.match(/newapitoken=(\S+)/)[1];
  const setup = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Setup"],
    { encoding: "utf8", env: { ...process.env, PRTG_URL: base, PRTG_API_KEY: token, AUTOMATIO_API_KEY: "aut_test_1" } });
  ok("the setup stores the keys", setup.status === 0 && setup.stdout.includes("PRTG accepts the key"), setup.stdout + setup.stderr);
  ok("only administrators can read them", !/BUILTIN\\Users|Everyone|Authenticated Users/.test(spawnSync("icacls", [folder], { encoding: "utf8" }).stdout));
  const settings = JSON.parse(fs.readFileSync(`${folder}\\settings.json`, "utf8").replace(/^\uFEFF/, ""));
  fs.writeFileSync(`${folder}\\settings.json`, JSON.stringify({ ...settings, automatioUrl: "http://127.0.0.1:18090/agent", hiddenNames: ["acme"] }));

  // 2. The notification, and a trigger that waits no ten minutes.
  const edit = await form("/controls/editnotification.htm?id=300", { active_10: "10", address_10: "Automatio-Answer.ps1", message_10: "-SensorId %sensorid", active_1: "0", active_17: "0" });
  ok("the notification is saved", edit.status === 200, edit.text);
  await page.goto(`${base}/group.htm?id=0&tabid=9`);
  await page.locator("tr.statetrigger .edittriggerbutton").first().click({ force: true });
  await page.fill("#latency_1", "5");
  await page.locator("tr.statetrigger .savetriggerbutton").first().click({ force: true });
  await pause(3);
  await picture("trigger");

  if (process.env.VARIANTS) {
    const show = async (what) => console.log(what, JSON.stringify(await comments(1026)), (await page.evaluate(async () => (await (await fetch("/controls/comments.htm?id=1026")).text()).match(/<pre>[\s\S]*?<\/pre>/)?.[0])));
    for (const value of ["a\r\nb", "a\nb", "a<br>b", "a\u2028b", "a \"quoted\" 'x' <b> & c", "a\\nb", "a\tb", "a\u000bb"]) {
      await api(`setobjectproperty.htm?id=1026&name=comments&value=${encodeURIComponent(value)}`);
      await show(JSON.stringify(value));
    }
    for (const [what, url, options] of [
      ["post", `${base}/api/setobjectproperty.htm`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ id: "1026", name: "comments", value: "post\r\nsecond \"q\" <b>", apitoken: token }) }],
      ["editsettings get", `${base}/editsettings?id=1026&comments_=${encodeURIComponent('get\r\nsecond "q" <b>')}&apitoken=${token}`, { redirect: "manual" }],
      ["editsettings post", `${base}/editsettings?apitoken=${token}`, { redirect: "manual", method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Requested-With": "XMLHttpRequest" }, body: new URLSearchParams({ id: "1026", comments_: 'editpost\r\nsecond "q" <b>' }) }],
      ["editsettings post 2", `${base}/editsettings`, { redirect: "manual", method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ id: "1026", comments_: 'editpost2\r\nsecond "q" <b>', apitoken: token }) }],
    ]) {
      const got = await fetch(url, options);
      console.log(what, got.status, got.headers.get("location"), (await got.text()).slice(0, 200).replaceAll(token, "<key>"));
      await show(what);
    }
    throw new Error("variants only");
  }
  // 3. A sensor for a web server that does not run.
  await page.goto(`${base}/addsensor.htm?id=40`);
  await page.fill("#addsensor_searchinput", "HTTP");
  await pause(2);
  await page.locator(".addsensor_sensorcontainer", { has: page.locator(".addsensor_sensorname", { hasText: /^HTTP$/ }) }).first().click();
  await page.waitForSelector("[name^=httpurl]", { timeout: 60000 });
  await page.fill("[name^=name_]", "Shop of acme");
  await page.fill("[name^=httpurl]", "http://127.0.0.1:8081/health?token=abc123");
  await picture("sensor-settings");
  await page.locator("form:has([name^=httpurl]) [type=submit]").first().evaluate((button) => button.click());
  const id = await until("the sensor is there", 60, async () =>
    JSON.parse((await api("table.json?content=sensors&output=json&columns=objid,name")).text).sensors.find((one) => one.name === "Shop of acme")?.objid);
  await api(`setobjectproperty.htm?id=${id}&name=comments&value=${encodeURIComponent("Call Jane before a restart.")}`);

  // 4. PRTG starts the script, and the answer arrives.
  await until("the sensor is down", 240, async () =>
    JSON.parse((await api(`getsensordetails.json?id=${id}`)).text).sensordata.statusid === "5" || (await api(`scannow.htm?id=${id}`), false));
  const text = await until("the answer is in the comments", 120, async () => {
    const now = await comments(id);
    return now.includes("Start the web server") && now;
  });
  console.log(text);
  ok("special characters survive", text.includes("&lt;the port&gt; &amp; the firewall") || text.includes("<the port> & the firewall"), text);
  ok("the comment of a person stays", text.includes("Call Jane before a restart."));
  const calls = fs.readFileSync(sent, "utf8").trim().split("\n").map((line) => JSON.parse(line));
  const goal = calls[0].body.goal;
  fs.writeFileSync(`${pictures}/goal.txt`, goal);
  ok("the agent gets what PRTG knows", /Type of the sensor: HTTP/.test(goal) && /State: Down/.test(goal), goal);
  ok("names and values stay here", !/acme|abc123|Probe Device/i.test(goal), goal);
  ok("the key goes along", calls.every((call) => call.key === "Bearer aut_test_1"));
  ok("no key is in the log", !fs.readFileSync(`${folder}\\log.txt`, "utf8").includes("aut_test_1"));
  await page.goto(`${base}/sensor.htm?id=${id}&tabid=10`);
  await pause(3);
  await picture("sensor");

  // 5. The same problem again starts no second question.
  const again = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-SensorId", String(id)], { encoding: "utf8" });
  ok("the same problem is asked once", again.stdout.includes("nothing asked, it was asked before"), again.stdout + again.stderr);
  const healthy = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-SensorId", "1026"], { encoding: "utf8" });
  ok("a sensor that is up is not asked about", healthy.stdout.includes("it is not down any more"), healthy.stdout + healthy.stderr);
  const none = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-SensorId", "999999"], { encoding: "utf8" });
  ok("a wrong number of a sensor is an error", none.status === 2, none.stdout + none.stderr);
  ok("one question in all", fs.readFileSync(sent, "utf8").split('"method":"POST"').length === 2);
  console.log("PASS");
} catch (error) {
  for (const id of [1003, 2003]) console.log(id, (await api(`table.json?content=sensors&output=json&columns=objid,status,comments&filter_objid=${id}`)).text, (await api(`getsensordetails.json?id=${id}`)).text);
  await page.goto(`${base}/sensor.htm?id=1003&tabid=10`);
  await pause(3);
  await picture("failed");
  for (const file of [`${folder}\\log.txt`, sent]) if (fs.existsSync(file)) console.log(file, fs.readFileSync(file, "utf8").slice(-3000));
  throw error;
} finally {
  await browser.close();
}
