const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const dataDir = process.env.DATA_DIR || root;
const dbPath = path.join(dataDir, "db.json");
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "0.0.0.0";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png"
};

function readDb() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify({ createdAt: new Date().toISOString(), state: null }, null, 2));
  }
  return JSON.parse(fs.readFileSync(dbPath, "utf8"));
}

function writeDb(data) {
  fs.writeFileSync(dbPath, JSON.stringify({ ...data, updatedAt: new Date().toISOString() }, null, 2));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 15_000_000) {
        req.destroy();
        reject(new Error("Payload muito grande"));
      }
    });
    req.on("end", () => resolve(body ? JSON.parse(body) : {}));
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function safeFilePath(urlPath) {
  const requested = urlPath === "/" ? "/index.html" : decodeURIComponent(urlPath);
  const filePath = path.resolve(root, `.${requested}`);
  return filePath.startsWith(root) ? filePath : null;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, app: "Feira Online de brasileiros" });
    }

    if (req.method === "GET" && url.pathname === "/api/db") {
      return sendJson(res, 200, readDb());
    }

    if (req.method === "POST" && url.pathname === "/api/db") {
      const data = await readBody(req);
      writeDb(data);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === "POST" && url.pathname === "/api/login") {
      const { email, password, role } = await readBody(req);
      const db = readDb();
      const state = db.state || {};
      const collection = role === "customer" ? state.customers || [] : state.sellers || [];
      const user = collection.find((entry) => entry.email === email && (entry.password === password || entry.pin === password));
      return user ? sendJson(res, 200, { ok: true, role, user }) : sendJson(res, 401, { ok: false, error: "Login invalido" });
    }

    if (req.method === "POST" && url.pathname === "/api/whatsapp/webhook") {
      const payload = await readBody(req);
      const db = readDb();
      const state = db.state;
      if (!state) return sendJson(res, 400, { ok: false, error: "Banco ainda nao inicializado" });
      state.whatsappRequests ||= [];
      state.whatsappRequests.push({
        id: crypto.randomUUID(),
        customerId: payload.customerId,
        menuItemId: payload.menuItemId,
        sellerId: payload.sellerId,
        quantity: Number(payload.quantity || 1),
        deliveryFee: Number(payload.deliveryFee || 0),
        payment: payload.payment || "Transferencia bancaria",
        message: payload.message || "Pedido recebido via WhatsApp",
        status: "Aguardando aprovacao",
        createdAt: new Date().toISOString()
      });
      writeDb({ ...db, state });
      return sendJson(res, 200, { ok: true });
    }

    const filePath = safeFilePath(url.pathname);
    if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Nao encontrado");
    }

    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error.message });
  }
});

server.listen(port, host, () => {
  console.log(`Feira Online de brasileiros rodando em http://${host}:${port}/`);
});
