const http = require('http');
const https = require('https');

const PORT = 8001;

const SIGILOPAY_CONFIG = {
  MERCHANT_ID: 'tikt79299_oda87mx57ikd3ke5',
  API_KEY: 'douzluhyuz5thw6uwe2clmzcy9n3brjc6t7e5j9j43p0x4997e0a7wu7fqhekyyb',
  API_URL: 'https://app.sigilopay.com.br/api/v1'
};

const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url === '/api/payments' && req.method === 'POST') {
    console.log('📤 Proxy recebeu requisição de pagamento');
    
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', () => {
      try {
        const paymentData = JSON.parse(body);
        console.log('💰 Dados do pagamento:', JSON.stringify(paymentData, null, 2));

        const options = {
          hostname: 'app.sigilopay.com.br',
          port: 443,
          path: '/api/v1/payments',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SIGILOPAY_CONFIG.API_KEY}`,
            'Content-Length': Buffer.byteLength(body)
          }
        };

        console.log('🔗 Enviando para SigiloPay...');
        
        const proxyReq = https.request(options, (proxyRes) => {
          console.log(`📥 Resposta SigiloPay: ${proxyRes.statusCode}`);
          
          res.writeHead(proxyRes.statusCode, proxyRes.headers);
          proxyRes.pipe(res);
        });

        proxyReq.on('error', (error) => {
          console.error('❌ Erro ao conectar em SigiloPay:', error);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ 
            success: false, 
            message: 'Erro ao conectar com gateway',
            error: error.message 
          }));
        });

        proxyReq.write(body);
        proxyReq.end();

      } catch (error) {
        console.error('❌ Erro ao processar dados:', error);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
          success: false, 
          message: 'Dados inválidos',
          error: error.message 
        }));
      }
    });
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Rota não encontrada' }));
  }
});

server.listen(PORT, () => {
  console.log(`
✅ Proxy SigiloPay rodando!

🔄 Porta: ${PORT}
🌐 Requisições: http://localhost:${PORT}/api/payments

Para parar: pressione Ctrl+C
  `);
});
