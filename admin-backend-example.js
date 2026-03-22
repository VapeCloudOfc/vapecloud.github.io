/**
 * EXEMPLO DE BACKEND SEGURO - Node.js + Express
 * Para implementação em produção (V2.0)
 * 
 * ⚠️ IMPORTANTE: Este é um exemplo educacional
 * Necessário implementação de HTTPS, CORS, Rate Limiting no servidor
 */

// ============================================
// INSTALAÇÃO DE DEPENDÊNCIAS
// ============================================
/*
npm install express bcryptjs jsonwebtoken dotenv cors helmet rate-limit sqlite3

# Criar arquivo .env
cat > .env << EOF
PORT=3000
SECRET_KEY=sua_chave_secreta_muito_longa_aqui
ADMIN_PASSWORD_HASH=$(bcrypt_hash_da_senha_admin)
NODE_ENV=production
EOF

# Rodar servidor:
node admin-backend.js
*/

// ============================================
// EXEMPLO DE IMPLEMENTAÇÃO
// ============================================

require('dotenv').config();
const express = require('express');
const bcryptjs = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const sqlite3 = require('sqlite3').verbose();

const app = express();

// ============================================
// MIDDLEWARE DE SEGURANÇA
// ============================================

// Helmet: Headers de segurança
app.use(helmet());

// CORS: Restrição de origem
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
  maxAge: 3600
}));

// Middleware de parsing JSON
app.use(express.json({ limit: '10mb' }));

// Rate Limiting: Proteção contra força bruta
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // Máximo 5 requisições
  message: 'Muitas tentativas de login. Tente novamente em 15 minutos.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req, res) => {
    // Não limitar para IPs administradores
    return process.env.ADMIN_IPS?.includes(req.ip);
  },
  handler: (req, res) => {
    res.status(429).json({
      error: 'Muitas tentativas',
      retryAfter: req.rateLimit.resetTime
    });
  }
});

// Rate Limiting geral
const generalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 100
});

app.use(generalLimiter);

// ============================================
// DATABASE SETUP
// ============================================

const db = new sqlite3.Database(':memory:', (err) => {
  if (err) console.error('DB Error:', err);
});

// Criar tabelas
db.serialize(() => {
  // Logs de atividade
  db.run(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id TEXT,
      action TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      user_agent TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tentativas de login
  db.run(`
    CREATE TABLE IF NOT EXISTS login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL,
      attempt_count INTEGER DEFAULT 1,
      locked_until DATETIME,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Sessões
  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME
    )
  `);

  // Pedidos (auditoria)
  db.run(`
    CREATE TABLE IF NOT EXISTS orders_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      action TEXT,
      old_status TEXT,
      new_status TEXT,
      admin_id TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

// ============================================
// FUNÇÕES AUXILIARES DE SEGURANÇA
// ============================================

/**
 * Faz hash da senha com bcrypt (10 rounds)
 */
async function hashPassword(password) {
  return await bcryptjs.hash(password, 10);
}

/**
 * Compara senha com hash
 */
async function verifyPassword(password, hash) {
  return await bcryptjs.compare(password, hash);
}

/**
 * Gera JWT token
 */
function generateToken(adminId, expiresIn = '1h') {
  return jwt.sign(
    { 
      id: adminId,
      iat: Math.floor(Date.now() / 1000)
    },
    process.env.SECRET_KEY,
    { expiresIn }
  );
}

/**
 * Verifica JWT token
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, process.env.SECRET_KEY);
  } catch (err) {
    return null;
  }
}

/**
 * Registra atividade no log
 */
function logActivity(adminId, action, details, req) {
  db.run(
    `INSERT INTO activity_logs (admin_id, action, details, ip_address, user_agent) 
     VALUES (?, ?, ?, ?, ?)`,
    [adminId, action, details, req.ip, req.get('user-agent')]
  );
}

/**
 * Verifica se IP está bloqueado
 */
async function checkIfBlocked(ip) {
  return new Promise((resolve) => {
    db.get(
      `SELECT * FROM login_attempts WHERE ip_address = ? AND locked_until > datetime('now')`,
      [ip],
      (err, row) => resolve(!!row)
    );
  });
}

/**
 * Registra tentativa de login
 */
async function recordLoginAttempt(ip) {
  return new Promise((resolve) => {
    db.run(
      `INSERT INTO login_attempts (ip_address) VALUES (?)`,
      [ip],
      () => resolve()
    );
  });
}

/**
 * Bloqueia IP após 5 tentativas
 */
async function blockIP(ip) {
  const lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos
  db.run(
    `UPDATE login_attempts SET locked_until = ? WHERE ip_address = ?`,
    [lockedUntil.toISOString(), ip]
  );
}

// ============================================
// VALIDATOR MIDDLEWARE
// ============================================

/**
 * Middleware de autenticação JWT
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token não fornecido' });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(403).json({ error: 'Token inválido ou expirado' });
  }

  req.admin = decoded;
  next();
}

/**
 * Middleware de validação de entrada
 */
function validateInput(req, res, next) {
  const { password } = req.body;

  // Validar tipo
  if (typeof password !== 'string') {
    return res.status(400).json({ error: 'Entrada inválida' });
  }

  // Validar tamanho
  if (password.length < 1 || password.length > 256) {
    return res.status(400).json({ error: 'Senha inválida' });
  }

  next();
}

// ============================================
// ROTAS
// ============================================

/**
 * POST /api/admin/login
 * Fazer login com senha
 */
app.post('/api/admin/login', loginLimiter, validateInput, async (req, res) => {
  try {
    const { password } = req.body;
    const clientIp = req.ip || req.connection.remoteAddress;

    // Verificar se IP está bloqueado
    const isBlocked = await checkIfBlocked(clientIp);
    if (isBlocked) {
      return res.status(429).json({
        error: 'IP bloqueado. Tente novamente em 15 minutos.'
      });
    }

    // Obter hash armazenado (em produção, vir do banco)
    const storedHash = process.env.ADMIN_PASSWORD_HASH;
    const isValid = await verifyPassword(password, storedHash);

    if (!isValid) {
      // Registrar tentativa falha
      await recordLoginAttempt(clientIp);

      // Contar tentativas
      db.get(
        `SELECT COUNT(*) as count FROM login_attempts 
         WHERE ip_address = ? AND created_at > datetime('now', '-30 minutes')`,
        [clientIp],
        async (err, row) => {
          if (row.count >= 5) {
            await blockIP(clientIp);
          }
        }
      );

      logActivity('unknown', 'failed_login', 'Tentativa falha de login', req);

      return res.status(401).json({
        error: 'Senha incorreta'
      });
    }

    // Login bem-sucedido
    const token = generateToken('admin001', '1h');
    const refreshToken = generateToken('admin001', '7d');

    // Armazenar sessão
    db.run(
      `INSERT INTO sessions (id, admin_id, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, datetime('now', '+1 hour'))`,
      [token, 'admin001', clientIp, req.get('user-agent')]
    );

    logActivity('admin001', 'login_success', 'Login bem-sucedido', req);

    res.json({
      token,
      refreshToken,
      expiresIn: 3600,
      user: {
        id: 'admin001',
        role: 'admin'
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Erro no servidor' });
  }
});

/**
 * POST /api/admin/logout
 * Fazer logout
 */
app.post('/api/admin/logout', authenticateToken, (req, res) => {
  try {
    logActivity(req.admin.id, 'logout', 'Logout realizado', req);

    res.json({
      message: 'Logout bem-sucedido'
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao fazer logout' });
  }
});

/**
 * POST /api/admin/refresh
 * Renovar token JWT
 */
app.post('/api/admin/refresh', (req, res) => {
  const { refreshToken } = req.body;

  const decoded = verifyToken(refreshToken);
  if (!decoded) {
    return res.status(403).json({ error: 'Refresh token inválido' });
  }

  const newToken = generateToken(decoded.id, '1h');

  res.json({
    token: newToken,
    expiresIn: 3600
  });
});

/**
 * GET /api/admin/activity-logs
 * Obter logs de atividade
 */
app.get('/api/admin/activity-logs', authenticateToken, (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  const offset = parseInt(req.query.offset) || 0;

  db.all(
    `SELECT * FROM activity_logs 
     ORDER BY timestamp DESC 
     LIMIT ? OFFSET ?`,
    [limit, offset],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Erro ao buscar logs' });
      }
      res.json(rows);
    }
  );
});

/**
 * POST /api/admin/orders/:id/approve
 * Aprovar pedido
 */
app.post('/api/admin/orders/:id/approve', authenticateToken, (req, res) => {
  try {
    const orderId = req.params.id;

    // Registrar mudança
    db.run(
      `INSERT INTO orders_audit (order_id, action, old_status, new_status, admin_id)
       VALUES (?, ?, ?, ?, ?)`,
      ['update_order', 'status_change', 'pending', 'approved', req.admin.id]
    );

    logActivity(req.admin.id, 'order_approved', `Pedido ${orderId} aprovado`, req);

    res.json({
      message: 'Pedido aprovado com sucesso'
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao aprovar pedido' });
  }
});

/**
 * GET /api/admin/security-report
 * Obter relatório de segurança
 */
app.get('/api/admin/security-report', authenticateToken, (req, res) => {
  db.all(
    `SELECT action, COUNT(*) as count FROM activity_logs 
     WHERE timestamp > datetime('now', '-24 hours')
     GROUP BY action`,
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Erro ao gerar relatório' });
      }

      const report = {
        timestamp: new Date().toISOString(),
        totalActivities: rows.reduce((sum, row) => sum + row.count, 0),
        activitiesByType: rows.reduce((acc, row) => {
          acc[row.action] = row.count;
          return acc;
        }, {})
      };

      res.json(report);
    }
  );
});

// ============================================
// ERROR HANDLING
// ============================================

app.use((err, req, res, next) => {
  console.error('Erro:', err);
  res.status(500).json({
    error: 'Erro interno do servidor',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// ============================================
// INICIAR SERVIDOR
// ============================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Servidor admin seguro iniciado em porta ${PORT}`);
  console.log(`📊 Ambiente: ${process.env.NODE_ENV}`);
  console.log('');
  console.log('✅ Recursos de segurança ativados:');
  console.log('  • Helmet (headers de segurança)');
  console.log('  • CORS (restrição de origem)');
  console.log('  • Rate limiting (força bruta)');
  console.log('  • JWT (autenticação)');
  console.log('  • Bcrypt (hash de senha)');
  console.log('  • Logs de auditoria');
  console.log('  • Session management');
  console.log('');
});

// ============================================
// GRACEFUL SHUTDOWN
// ============================================

process.on('SIGINT', () => {
  console.log('\n🛑 Encerrando servidor...');
  db.close();
  process.exit(0);
});

// ============================================
// EXEMPLO DE USO (Cliente)
// ============================================

/*

// 1. LOGIN
const loginResponse = await fetch('http://localhost:3000/api/admin/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: 'admin123' })
});

const { token, refreshToken } = await loginResponse.json();
localStorage.setItem('adminToken', token);

// 2. USAR TOKEN EM REQUISIÇÕES
const logsResponse = await fetch('http://localhost:3000/api/admin/activity-logs', {
  headers: { 'Authorization': `Bearer ${token}` }
});

// 3. RENOVAR TOKEN
const refreshResponse = await fetch('http://localhost:3000/api/admin/refresh', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ refreshToken })
});

*/

module.exports = app;
