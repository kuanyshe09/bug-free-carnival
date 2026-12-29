const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const root = path.join(__dirname, "public");
const types = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };

// Барлық файл іске қосылғанда бір рет оқылады, сондықтан public-тен тыс ештеңе берілмейді
const files = {};
for (const name of fs.readdirSync(root)) {
  const type = types[path.extname(name)];
  if (!type) continue;
  const body = fs.readFileSync(path.join(root, name));
  files["/" + name] = { type, body, gz: /html|svg/.test(type) ? zlib.gzipSync(body) : null };
}

http.createServer((req, res) => {
  const url = req.url.split("?")[0], host = (req.headers.host || "").replace(/[^\w.:-]/g, "");
  if (url === "/health") return res.end("ok");
  if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end();
  const file = files[url === "/" ? "/index.html" : url];
  if (!file) return res.writeHead(302, { Location: "/" }).end();
  const html = file.type.startsWith("text/html");
  let body = file.body, gz = file.gz;
  // Сілтеме алдын ала көрінісіне толық мекенжай керек
  if (html) { body = Buffer.from(body.toString().replace('content="/og.jpg"', `content="https://${host}/og.jpg"`)); gz = zlib.gzipSync(body); }
  const zip = gz && /\bgzip\b/.test(req.headers["accept-encoding"] || "");
  if (zip) body = gz;
  res.writeHead(200, {
    "Content-Type": file.type, "Content-Length": body.length, Vary: "Accept-Encoding",
    "Cache-Control": html ? "no-cache" : "public, max-age=86400",
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin",
    ...(zip && { "Content-Encoding": "gzip" })
  });
  res.end(req.method === "HEAD" ? undefined : body);
}).listen(process.env.PORT || 3000, "0.0.0.0");
