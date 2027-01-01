// Answers instead of automatio.ai, and keeps what was sent in a file. answer.txt is what the agent answered to this
// question on 1 January 2027.
import fs from "node:fs";
import http from "node:http";

const file = process.argv[2];
const result = fs.readFileSync(new URL("answer.txt", import.meta.url), "utf8").trim();
http.createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    fs.appendFileSync(file, `${JSON.stringify({ method: request.method, url: request.url, key: request.headers.authorization, body: body && JSON.parse(body) })}\n`);
    response.setHeader("Content-Type", "application/json");
    const answer = request.method === "POST" ? { jobId: "job-1", status: "running" }
      : { status: "completed", result, creditsSpent: 71 };
    response.end(JSON.stringify(answer));
  });
}).listen(18090, "127.0.0.1");
