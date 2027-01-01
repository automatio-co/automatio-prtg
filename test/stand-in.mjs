// Answers instead of automatio.ai, and keeps what was sent in a file.
import fs from "node:fs";
import http from "node:http";

const file = process.argv[2];
http.createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    fs.appendFileSync(file, `${JSON.stringify({ method: request.method, url: request.url, key: request.headers.authorization, body: body && JSON.parse(body) })}\n`);
    response.setHeader("Content-Type", "application/json");
    const answer = request.method === "POST" ? { jobId: "job-1", status: "running" }
      : { status: "completed", result: "1. Start the web server.\n2. Look at <the port> & the firewall, \"8081\" and äöü.", creditsSpent: 31 };
    response.end(JSON.stringify(answer));
  });
}).listen(18090, "127.0.0.1");
