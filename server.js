const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 8000;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const PAYMENT_CONFIGS_FILE = path.join(DATA_DIR, 'payment-configs.json');
const SIGILOPAY_CONFIG = {
  publicKey: 'tikt79299_xhxdpp00ak572244',
  secretKey: 'zbb8i9gfmo3k254qs9eu52dgqj4rzhi9bnhuxc0pn1vyps495x7pfthgpk7y46xk',
  hostname: 'app.sigilopay.com.br',
  pixPath: '/api/v1/gateway/pix/receive'
};

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function ensureDataFile(filePath, defaultValue = '{}') {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, defaultValue, 'utf8');
  }
}

function readJsonFile(filePath, fallback = {}) {
  try {
    ensureDataFile(filePath, JSON.stringify(fallback, null, 2));
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw || '{}');
  } catch (error) {
    return fallback;
  }
}

function writeJsonFile(filePath, payload) {
  ensureDataFile(filePath, JSON.stringify({}, null, 2));
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
}

function normalizePaymentConfigs(payload) {
  const source = payload && typeof payload === 'object' ? payload : {};
  const tiers = source.tiers && typeof source.tiers === 'object' ? source.tiers : source;

  return {
    version: source.version || 1,
    updatedAt: source.updatedAt || '',
    tiers: tiers && typeof tiers === 'object' ? tiers : {}
  };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function collectRequestBody(req, callback) {
  let body = '';

  req.on('data', (chunk) => {
    body += chunk.toString();
  });

  req.on('end', () => {
    try {
      callback(null, JSON.parse(body || '{}'));
    } catch (error) {
      callback(error);
    }
  });
}

function normalizeAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return Number(amount.toFixed(2));
}

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

function buildSigiloPayload(payload) {
  const amount = normalizeAmount(payload.amount);
  const customer = payload.customer || {};
  const document = digitsOnly(customer.document);
  const phone = digitsOnly(customer.phone);

  if (!payload.order_id || !amount) {
    return {
      error: {
        statusCode: 400,
        errorCode: 'INVALID_ORDER',
        message: 'order_id e amount sao obrigatorios.',
        details: {
          order_id: payload.order_id || null,
          amount: payload.amount || null
        }
      }
    };
  }

  if (!customer.name || !customer.email || !phone || document.length !== 11) {
    return {
      error: {
        statusCode: 400,
        errorCode: 'INVALID_CUSTOMER',
        message: 'Nome, email, telefone e CPF valido sao obrigatorios para gerar o PIX.',
        details: {
          name: Boolean(customer.name),
          email: Boolean(customer.email),
          phone,
          documentLength: document.length
        }
      }
    };
  }

  return {
    payload: {
      identifier: String(payload.order_id),
      amount,
      client: {
        name: String(customer.name).trim(),
        email: String(customer.email).trim().toLowerCase(),
        phone,
        document
      }
    }
  };
}

function parseGatewayBody(body) {
  try {
    return JSON.parse(body || '{}');
  } catch (error) {
    return {
      statusCode: 502,
      errorCode: 'INVALID_GATEWAY_RESPONSE',
      message: 'A SigiloPay respondeu em formato inesperado.',
      details: body
    };
  }
}

function normalizeGatewaySuccess(gatewayResponse, orderId, amount) {
  const pixCode =
    gatewayResponse.pixCode ||
    gatewayResponse.pix_code ||
    gatewayResponse.copyPaste ||
    gatewayResponse.copy_paste ||
    gatewayResponse.qrCodeText ||
    gatewayResponse.qr_code_text ||
    gatewayResponse.emv ||
    gatewayResponse.payload ||
    gatewayResponse.pix?.code ||
    gatewayResponse.pix?.copyPaste ||
    gatewayResponse.pix?.copy_paste ||
    '';

  const qrCode =
    gatewayResponse.qrCode ||
    gatewayResponse.qr_code ||
    gatewayResponse.qrCodeImage ||
    gatewayResponse.qr_code_image ||
    gatewayResponse.pix?.qrCode ||
    gatewayResponse.pix?.qr_code ||
    '';

  return {
    success: true,
    gateway: 'sigilopay',
    orderId,
    amount,
    status: gatewayResponse.status || 'pending',
    transactionId:
      gatewayResponse.id ||
      gatewayResponse.transactionId ||
      gatewayResponse.transaction_id ||
      gatewayResponse.identifier ||
      orderId,
    pixCode,
    qrCode,
    raw: gatewayResponse
  };
}

function createSigiloPayPix(req, res) {
  collectRequestBody(req, (error, payload) => {
    if (error) {
      sendJson(res, 400, {
        statusCode: 400,
        errorCode: 'INVALID_JSON',
        message: 'JSON invalido enviado para /api/payments.',
        details: error.message
      });
      return;
    }

    const { payload: gatewayPayload, error: payloadError } = buildSigiloPayload(payload);

    if (payloadError) {
      sendJson(res, payloadError.statusCode, payloadError);
      return;
    }

    const serializedPayload = JSON.stringify(gatewayPayload);
    const proxyReq = https.request(
      {
        hostname: SIGILOPAY_CONFIG.hostname,
        port: 443,
        path: SIGILOPAY_CONFIG.pixPath,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(serializedPayload),
          'x-public-key': SIGILOPAY_CONFIG.publicKey,
          'x-secret-key': SIGILOPAY_CONFIG.secretKey
        }
      },
      (proxyRes) => {
        let responseBody = '';

        proxyRes.on('data', (chunk) => {
          responseBody += chunk.toString();
        });

        proxyRes.on('end', () => {
          const parsed = parseGatewayBody(responseBody);

          if ((proxyRes.statusCode || 500) >= 400) {
            sendJson(res, proxyRes.statusCode || 500, {
              statusCode: parsed.statusCode || proxyRes.statusCode || 500,
              errorCode: parsed.errorCode || parsed.code || 'SIGILOPAY_ERROR',
              message: parsed.message || 'A SigiloPay recusou a cobranca PIX.',
              details: parsed.details || parsed
            });
            return;
          }

          sendJson(
            res,
            proxyRes.statusCode || 200,
            normalizeGatewaySuccess(parsed, gatewayPayload.identifier, gatewayPayload.amount)
          );
        });
      }
    );

    proxyReq.on('error', (proxyError) => {
      sendJson(res, 502, {
        statusCode: 502,
        errorCode: 'SIGILOPAY_CONNECTION_ERROR',
        message: 'Erro ao conectar com a API da SigiloPay.',
        details: proxyError.message
      });
    });

    proxyReq.write(serializedPayload);
    proxyReq.end();
  });
}

function handlePaymentConfigs(req, res) {
  if (req.method === 'GET') {
    const normalizedConfigs = normalizePaymentConfigs(readJsonFile(PAYMENT_CONFIGS_FILE, {}));
    writeJsonFile(PAYMENT_CONFIGS_FILE, normalizedConfigs);
    sendJson(res, 200, {
      success: true,
      configs: normalizedConfigs
    });
    return;
  }

  if (req.method === 'PUT') {
    collectRequestBody(req, (error, payload) => {
      if (error) {
        sendJson(res, 400, {
          statusCode: 400,
          errorCode: 'INVALID_JSON',
          message: 'JSON invalido enviado para /api/payment-configs.',
          details: error.message
        });
        return;
      }

      const configs = payload && typeof payload.configs === 'object' && payload.configs ? payload.configs : payload;
      writeJsonFile(PAYMENT_CONFIGS_FILE, normalizePaymentConfigs(configs));
      sendJson(res, 200, {
        success: true,
        configs: normalizePaymentConfigs(readJsonFile(PAYMENT_CONFIGS_FILE, {}))
      });
    });
  }
}

function serveStatic(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const requestPath = requestUrl.pathname === '/' ? '/final.html' : requestUrl.pathname;
  const safePath = path.normalize(decodeURIComponent(requestPath)).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(ROOT_DIR, safePath);

  if (!filePath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 - Acesso negado');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 - Arquivo nao encontrado');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentTypes = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'text/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.woff': 'font/woff',
      '.woff2': 'font/woff2'
    };

    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  setCorsHeaders(res);
  const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (requestUrl.pathname === '/api/payments' && req.method === 'POST') {
    createSigiloPayPix(req, res);
    return;
  }

  if (requestUrl.pathname === '/api/payment-configs' && (req.method === 'GET' || req.method === 'PUT')) {
    handlePaymentConfigs(req, res);
    return;
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`
Servidor rodando em http://localhost:${PORT}
Proxy SigiloPay PIX: http://localhost:${PORT}/api/payments
  `);
});
