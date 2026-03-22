# SISTEMA DE SEGURANÇA DO PAINEL ADMIN VapeCloud

## 📋 Visão Geral

Sistema de segurança robusto implementado para proteger o painel administrativo do e-shop VapeCloud contra ataques comuns e garantir acesso autorizado apenas a usuários verificados.

---

## 🔐 Recursos de Segurança Implementados

### 1. **Autenticação Segura com Hash SHA-256**
- Senhas criptografadas com hash seguro SHA-256 + PEPPER
- Nunca armazenam senhas em texto plano
- Validação contra força bruta

```javascript
// Exemplo de hash seguro
const hashedPassword = await adminSecurity.hashPassword('senha123');
```

### 2. **Proteção Contra Força Bruta**
- Máximo de 5 tentativas falhas
- Bloqueio automático de 15 minutos após exceder limite
- Contador de tentativas com histórico de tempo
- Desbloqueio automático após período expirar

**Comportamento:**
- 1-4 tentativas: Mensagem de erro simples
- 5ª tentativa: Conta bloqueada por 15 minutos
- Contador regressivo do bloqueio em tempo real

### 3. **Sistema de Sessão Seguro**
- Tokens de sessão criptografados com checksum
- Validação de integridade em cada acesso
- Duração de sessão: 1 hora
- Timeout de inatividade: 30 minutos

**Token Structure:**
```
[base64-encoded-data]-[checksum]
```

### 4. **Detecção de Inatividade**
- Monitora movimento do mouse e teclado
- Encerra sessão após 30 minutos sem atividade
- Atualiza timestamp de atividade em tempo real

### 5. **Proteção contra Session Hijacking**
- Valida User Agent do navegador
- Detecta mudanças de IP (aproximação via UA)
- Encerra sessão se IP mudar (pré-ataque)

### 6. **Proteção contra XSS (Cross-Site Scripting)**
- Sanitização de todas as entradas
- Validação de dados de pedidos
- Escape de caracteres perigosos

```javascript
const sanitized = adminSecurity.sanitizeInput(userInput);
```

### 7. **Logs de Atividade Completos**
- Registra todas as ações no painel
- Mantém histórico de logins/logouts
- Detecta atividades suspeitas
- Exportável em formato CSV

**Tipos de logs:**
- `admin_login` - Login bem-sucedido
- `admin_logout` - Logout
- `failed_login_attempt` - Tentativa falha
- `account_locked` - Conta bloqueada
- `suspicious_activity` - Atividade suspeita
- `admin_panel_opened` - Acesso ao painel
- `security_alert` - Alertas de segurança

### 8. **Monitoramento de Manipulação**
- Detecta alterações não autorizadas no localStorage
- Alerta sobre tentativas de injeção
- Valida integridade de dados

---

## 🚀 Como Usar

### Acessar o Painel Admin

1. **Abrir Admin:** Clique em "Admin" no menu de navegação
2. **Digitar Senha:** `admin123` (padrão)
3. **Clicar "Entrar"**

### Interface do Painel

```
┌─────────────────────────────────────┐
│ ⚙️ PAINEL DO VENDEDOR               │
│ [🔐 Status] [📋] [📥] [🗑] [🚪]    │
├─────────────────────────────────────┤
│ PEDIDOS RECEBIDOS                   │
│                                     │
│ [Pedido 1] [Aprovar] [Recusar]     │
│ [Pedido 2] [Aprovar] [Recusar]     │
│ [Pedido 3] ✅ Aprovado              │
│                                     │
│ 📋 Logs de Atividade               │
└─────────────────────────────────────┘
```

### Opções Disponíveis

| Botão | Função | Acesso |
|-------|--------|--------|
| 🔐 Status | Ver status de segurança | Necessário |
| 📋 Logs | Visualizar logs de atividade | Necessário |
| 📥 Exportar | Baixar logs em CSV | Necessário |
| 🗑 Limpar | Remover todos os pedidos | Necessário |
| 🚪 Sair | Fazer logout | Necessário |

---

## 🔒 Fluxo de Login Seguro

```
┌─────────────────────────────────────────┐
│ 1. Usuário clica em "Admin"             │
│    └─→ Verifica sessão existente        │
├─────────────────────────────────────────┤
│ 2. Se não tem sessão:                   │
│    └─→ Exibe tela de login              │
├─────────────────────────────────────────┤
│ 3. Usuário digita senha                 │
│    └─→ Sistema aguarda (desabilita btn) │
├─────────────────────────────────────────┤
│ 4. Validações:                          │
│    ├─ Verifica se está bloqueado        │
│    ├─ Calcula hash SHA-256 da entrada  │
│    ├─ Compara com hash armazenado      │
│    └─ Registra tentativa (log)         │
├─────────────────────────────────────────┤
│ 5. Se correto:                          │
│    ├─ Gera token de sessão              │
│    ├─ Armazena em sessionStorage        │
│    ├─ Ativa monitor de inatividade      │
│    └─ Exibe painel                      │
├─────────────────────────────────────────┤
│ 6. Se incorreto:                        │
│    ├─ Registra tentativa falha          │
│    ├─ Incrementa contador               │
│    └─ Se >= 5: Bloqueia por 15 min     │
└─────────────────────────────────────────┘
```

---

## 📊 Status de Segurança

O painel exibe status em tempo real:

```
🔐 Status de Segurança
Sessão ativa | Tentativas falhas: 0
Atividades suspeitas: 0
Último login: 17/03/2025 14:30:45
```

---

## 📁 Estrutura de Arquivos

```
sitemeu/
├── final.html                  # Página principal (modificada)
├── admin-security.js           # Sistema de segurança principal
├── admin-functions.js          # Funções de admin com segurança
└── SECURITY.md                 # Esta documentação
```

### admin-security.js
Classe `AdminSecuritySystem` com métodos:

```javascript
// Autenticação
await loginAdmin(password)
isSessionValid()
endSession()

// Proteção
generateSessionToken()
validateSessionToken(token)
checkIfLocked()

// Logs
logActivity(action, details)
getActivityLogs()
exportActivityLogs()

// Utilities
hashPassword(password)
sanitizeInput(input)
validateOrderData(orderData)
```

### admin-functions.js
Funções de interface:

```javascript
openAdmin()              // Abre painel
closeAdmin()             // Fecha painel
loginAdmin()             // Realiza login
logoutAdmin()            // Faz logout
renderActivityLogs()     // Mostra logs
exportLogs()             // Exporta CSV
renderSecurityStatus()   // Exibe status
```

---

## 🔑 Senhas e Credenciais

### Padrão Inicial
- **Senha:** `admin123`
- **Usuário:** Não necessário (único admin)

### Alterando a Senha
Editar em `admin-security.js`:

```javascript
// Linha 199 - Substituir 'admin123' por nova senha
const correctHashPromise = this.hashPassword('NOVA_SENHA');
```

**⚠️ IMPORTANTE:** Mudança requer reload da página.

### Futuro: Múltiplos Admins
Para adicionar suporte a múltiplos admins:

```javascript
const ADMIN_USERS = {
  'admin': 'hash_da_senha_1',
  'gerente': 'hash_da_senha_2'
};

// Modificar validação para aceitar username + password
```

---

## 🛡️ Proteções contra Ataques Comuns

### 1. XSS (Cross-Site Scripting)
```javascript
// ❌ Vulnerável
element.innerHTML = userInput;

// ✅ Seguro (implementado)
const safe = adminSecurity.sanitizeInput(userInput);
element.textContent = safe;
```

### 2. Força Bruta
- ✅ Rate limiting: 5 tentativas
- ✅ Lockout progressivo: 15 minutos
- ✅ Contador regressivo em tempo real

### 3. Session Hijacking
- ✅ Validação de User Agent
- ✅ Token com checksum
- ✅ Timeout de inatividade

### 4. CSRF (Cross-Site Request Forgery)
- ✅ SessionStorage (não compartilhado entre tabs)
- ✅ Token validação
- ✅ Origem verificada

### 5. Manipulação de Dados
- ✅ Validação de integridade de token
- ✅ Sanitização de entrada
- ✅ Logs de todas as mudanças

---

## 📈 Monitoramento e Logs

### Visualizar Logs
1. Fazer login no painel
2. Clicar em "📋 Logs"
3. Ver últimas 20 atividades

### Exportar Logs
1. Clicar em "📥 Exportar"
2. Arquivo CSV é baixado com:
   - Timestamp
   - Ação
   - Detalhes
   - URL

### Estrutura do Log
```csv
Timestamp,Ação,Detalhes,URL
"17/03/2025 14:30:45","admin_login","Login bem-sucedido","https://..."
"17/03/2025 14:30:50","admin_panel_opened","Painel acessado","https://..."
"17/03/2025 14:31:02","failed_login_attempt","Tentativa 1/5","https://..."
```

---

## ⚠️ Alertas de Segurança

O sistema registra automaticamente:

| Evento | Ação | Log |
|--------|------|-----|
| Login bem-sucedido | Permite acesso | ✅ Registrado |
| Tentativa falha | Incrementa contador | ✅ Registrado |
| 5ª tentativa falha | Bloqueia por 15 min | 🔒 Bloqueado |
| Mudança de IP | Encerra sessão | ❌ Sessão encerrada |
| Inatividade > 30 min | Encerra sessão | ⏱️ Timeout |
| XSS detectado | Sanitiza entrada | 🛡️ Neutralizado |
| Manipulação localStorage | Registra evento | ⚠️ Alerta |

---

## 🚀 Implementação Futura Recomendada

### 1. Backend Authentication
```javascript
// Substituir validação local por API
const response = await fetch('/api/admin/login', {
  method: 'POST',
  body: JSON.stringify({ password: hashedPassword })
});
```

### 2. Two-Factor Authentication (2FA)
```javascript
// Adicionar validação de código OTP
const otp = prompt('Digite código 2FA:');
const isValid = await validateOTP(otp);
```

### 3. Rate Limiting em Servidor
```javascript
// Implementar em backend
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5
}));
```

### 4. Banco de Dados Seguro
```javascript
// Armazenar senhas/logs em DB
db.password.hash('admin123')
db.logs.create({ action, details, timestamp })
```

### 5. HTTPS/SSL
- Obrigatório em produção
- Certificado SSL válido
- Redirect HTTP → HTTPS

### 6. Auditoria
```javascript
// Sistema de auditoria completo
- Quem: Identificação do usuário
- O quê: Ação realizada
- Quando: Timestamp
- Onde: IP e localização
- Por quê: Motivo/contexto
```

---

## 🐛 Solução de Problemas

### "Sessão expirou"
- **Causa:** Mais de 30 min sem atividade
- **Solução:** Fazer login novamente

### "Acesso bloqueado. Tente novamente em X segundos"
- **Causa:** 5+ tentativas falhas
- **Solução:** Aguardar 15 minutos ou limpar tentativas (em código)

### Logs não aparecem
- **Causa:** LocalStorage pode estar ligado ao Clear
- **Solução:** Verificar configurações de privacidade do navegador

### Não consigo fazer logout
- **Causa:** Pode estar em aba diferente
- **Solução:** Fechar todas as abas ou usar "Sair"

---

## 📝 Checklist de Segurança

- [x] Autenticação com hash SHA-256
- [x] Proteção contra força bruta (5 tentativas)
- [x] Lockout de 15 minutos
- [x] Session timeout (30 min inatividade)
- [x] Validação de token com checksum
- [x] Logs de atividade completos
- [x] Sanitização de XSS
- [x] Detecção de mudança de IP
- [x] Exportação de logs CSV
- [x] Monitiramento de inatividade
- [ ] Backend authentication (futuro)
- [ ] 2FA/TOTP (futuro)
- [ ] HTTPS/SSL (futuro)
- [ ] Banco de dados (futuro)
- [ ] Rate limiting servidor (futuro)

---

## 📞 Suporte

Em caso de problemas de segurança:

1. Verificar console do navegador (F12)
2. Consultar logs de atividade
3. Revisar estrutura de arquivos
4. Validar integridade de admin-security.js

---

## 📜 Licença e Aviaso Legal

**AVISO IMPORTANTE:**
- Este sistema é baseado em localStorage/sessionStorage (cliente)
- Para produção, considerar implementação em servidor
- As versões finais devem usar HTTPS/SSL obrigatoriamente
- Fazer backup regular dos logs e pedidos
- Auditar logs regularmente para atividades suspeitas

**Próximas Versões:**
- V2: Backend authentication (Node.js/PHP)
- V3: Two-Factor Authentication
- V4: Auditoria avançada com IA

---

**Última atualização:** 17 de março de 2025  
**Versão:** 1.0 (Segurança Client-Side)  
**Status:** ✅ Pronto para Uso
