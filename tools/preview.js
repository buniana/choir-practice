import "./build.js";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const port = Number(process.env.PORT || 4183);
const routes = new Map([
  ["/index.html", "text/html; charset=utf-8"],
  ["/binders.html", "text/html; charset=utf-8"],
  ["/app.webmanifest", "application/manifest+json"],
  ["/choir.png", "image/png"],
]);
createServer((req, res) => {
  const path = req.url.split("?")[0].replace(/^\/$/, "/index.html");
  if (!routes.has(path)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": routes.get(path),
    "Cache-Control": "no-store",
  });
  res.end(readFileSync("dist" + path));
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
