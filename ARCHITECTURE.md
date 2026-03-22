# DIAGRAMA DE ARQUITETURA - Sistema de Segurança Admin

## 📐 Arquitetura Geral

```
┌─────────────────────────────────────────────────────────────────┐
│                       NAVEGADOR DO USUÁRIO                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                     final.html                           │   │
│  │  ┌─────────────────────────────────────────────────────┐ │   │
│  │  │ Header + Hero + Produtos + Footer                  │ │   │
│  │  │ ┌─────────────────────────────────────────────────┐ │ │   │
│  │  │ │ <a>Admin</a> → openAdmin()                      │ │ │   │
│  │  │ └─────────────────────────────────────────────────┘ │ │   │
│  │  └─────────────────────────────────────────────────────┘ │   │
│  └──────────────────────────────────────────────────────────┘   │
│                           │                                      │
│                           │ Carrega scripts                      │
│                           ↓                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │          admin-security.js (AdminSecuritySystem)        │   │
│  │  ┌─────────────────────────────────────────────────────┐ │   │
│  │  │ Autenticação + Proteção + Logs + Utilities         │ │   │
│  │  │                                                      │ │   │
│  │  │ • hashPassword(pwd)                                 │ │   │
│  │  │ • loginAdmin(pwd)                                   │ │   │
│  │  │ • generateSessionToken()                            │ │   │
│  │  │ • checkIfLocked()                                   │ │   │
│  │  │ • logActivity(action)                               │ │   │
│  │  │ • sanitizeInput(input)                              │ │   │
│  │  └─────────────────────────────────────────────────────┘ │   │
│  └──────────────────────────────────────────────────────────┘   │
│                           │                                      │
│                           │ Fornece funções                      │
│                           ↓                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │          admin-functions.js (Interface)                 │   │
│  │  ┌─────────────────────────────────────────────────────┐ │   │
│  │  │ • openAdmin()                                        │ │   │
│  │  │ • loginAdmin()                                       │ │   │
│  │  │ • logoutAdmin()                                      │ │   │
│  │  │ • renderActivityLogs()                               │ │   │
│  │  │ • exportLogs()                                       │ │   │
│  │  │ • startSessionMonitor()                              │ │   │
│  │  └─────────────────────────────────────────────────────┘ │   │
│  └──────────────────────────────────────────────────────────┘   │
│                           │                                      │
│                           ↓                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │      ARMAZENAMENTO LOCAL (Browser Storage)              │   │
│  │  ┌─────────────────────────────────────────────────────┐ │   │
│  │  │ sessionStorage:                                      │ │   │
│  │  │ • admin_session_token (token de sessão)             │ │   │
│  │  │                                                      │ │   │
│  │  │ localStorage:                                        │ │   │
│  │  │ • admin_failed_attempts (contador)                  │ │   │
│  │  │ • admin_locked_until (bloqueio)                     │ │   │
│  │  │ • admin_activity_log (histórico)                    │ │   │
│  │  └─────────────────────────────────────────────────────┘ │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Fluxo de Autenticação

```
START (Usuário clica Admin)
  │
  ├─→ Verifica sessionStorage
  │   ├─ Session válida? → PAINEL (skip login)
  │   └─ Session expirada? → LOGIN
  │
  ├─→ TELA DE LOGIN
  │   │ Usuário digita: admin123
  │   │
  │   ├─→ Verifica se IP está bloqueado
  │   │   └─ Bloqueado? → ERRO + COUNTDOWN
  │   │
  │   ├─→ Calcula SHA-256
  │   │   └─ admin123 + PEPPER → hash
  │   │
  │   ├─→ Compara com hash esperado
  │   │   │
  │   │   ├─ ❌ INCORRETO
  │   │   │   ├─→ Incrementa contador
  │   │   │   ├─→ Registra log (failed_login_attempt)
  │   │   │   ├─→ Se >= 5 tentativas:
  │   │   │   │   ├─ Bloqueia IP por 15 min
  │   │   │   │   ├─ Registra log (account_locked)
  │   │   │   │   └─ Mostra countdown
  │   │   │   └─→ ERRO
  │   │   │
  │   │   └─ ✅ CORRETO
  │   │       ├─→ Gera Session Token
  │   │       │   └─ [base64(data-random)]-[checksum]
  │   │       │
  │   │       ├─→ Armazena em sessionStorage
  │   │       ├─→ Limpa contador de tentativas
  │   │       ├─→ Registra log (admin_login)
  │   │       ├─→ Inicia monitor de inatividade
  │   │       └─→ PAINEL
  │
  └─→ FIM (Exibir painel ou erro)
```

---

## ⏰ Fluxo de Sessão & Timeout

```
├─ LOGIN (t=0)
│  └─ Cria session com timestamp
│
├─ ATIVO (0 < t < 30min)
│  └─ Monitora mouse/teclado
│     └─ Atualiza lastActivity
│
├─ INATIVO (t ≥ 30min)
│  ├─ Sem eventos do usuário
│  └─ Timeout disparado
│     ├─ Encerra session
│     ├─ Show toast: "Sessão expirou"
│     └─ Redireciona para LOGIN
│
└─ LOGOUT (botão)
   ├─ Remove session
   ├─ Registra log
   └─ Volta para LOGIN
```

---

## 🛡️ Proteções Implementadas

```
┌─────────────────────────────────────────────┐
│     PROTEÇÃO CONTRA FORÇA BRUTA             │
├─────────────────────────────────────────────┤
│                                             │
│  Tentativa 1 ──→ Contador = 1               │
│  Tentativa 2 ──→ Contador = 2               │
│  Tentativa 3 ──→ Contador = 3               │
│  Tentativa 4 ──→ Contador = 4               │
│  Tentativa 5 ──→ BLOQUEADO + 15 MIN         │
│                 ├─ localStorage:            │
│                 │  admin_locked_until=...   │
│                 │                           │
│                 └─ Countdown visual:        │
│                    [Bloqueado por 15s]       │
│                    [Bloqueado por 14s]       │
│                    ... (atualiza a cada 1s)  │
│                    [Tente novamente]         │
│                                             │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│    PROTEÇÃO CONTRA SESSION HIJACKING        │
├─────────────────────────────────────────────┤
│                                             │
│  Session criada:                            │
│  • IP Hash calculado                        │
│  • User Agent armazenado                    │
│                                             │
│  A cada acesso:                             │
│  • Verifica IP Hash                         │
│  • Se mudou →  🚨 ENCERRA SESSION           │
│  • Registra: suspicious_activity            │
│  • Redireciona: LOGIN                       │
│                                             │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│      PROTEÇÃO CONTRA XSS                    │
├─────────────────────────────────────────────┤
│                                             │
│  Entrada do usuário: "<script>alert(1)</script>"
│              │
│              ↓ sanitizeInput()
│              │
│  Saída: "&lt;script&gt;alert(1)&lt;/script&gt;"
│  (Renderizado como texto seguro)            │
│                                             │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│    PROTEÇÃO DE INTEGRIDADE (CHECKSUM)       │
├─────────────────────────────────────────────┤
│                                             │
│  Token original:                            │
│  eNRvbWRhdGEtcmFuZG9t-12345f               │
│  └─ [base64]-[checksum]                     │
│                                             │
│  Validação:                                 │
│  1. Decodificar base64                      │
│  2. Calcular checksum esperado              │
│  3. Comparar com checksum do token          │
│  4. Se diferente → Token inválido!          │
│                                             │
└─────────────────────────────────────────────┘
```

---

## 📊 Estrutura de Dados

### SessionStorage (HTTP + HTTPS, não compartilhado)

```javascript
{
  "admin_session_token": {
    "token": "base64-checksum",
    "createdAt": 1710710445000,
    "lastActivity": 1710710500000,
    "ipHash": "a1b2c3d4",
    "userAgent": "Mozilla/5.0..."
  }
}
```

### localStorage (HTTP + HTTPS, persistente)

```javascript
// Tentativas falhas
{
  "admin_failed_attempts": [
    1710710400000,  // timestamp attempt 1
    1710710410000,  // timestamp attempt 2
    ...
  ]
}

// Bloqueio
{
  "admin_locked_until": "1710711100000"  // timestamp futuro
}

// Logs de atividade
{
  "admin_activity_log": [
    {
      "timestamp": "17/03/2025 14:30:45",
      "action": "admin_login",
      "details": "Login bem-sucedido",
      "url": "https://..."
    },
    ...
  ]
}
```

---

## 🔄 Ciclo de Vida da Sessão

```
┌─────────────────┐
│   NOVO LOGIN    │ (t=0min)
└────────┬────────┘
         │
         ├─→ Gera token
         ├─→ Armazena session
         ├─→ Inicia monitor
         ↓
┌─────────────────┐
│  SESSION ATIVA  │ (0 < t < 30min)
├─────────────────┤
│ • Usuário ativo │
│ • Atualizando   │
│   lastActivity  │
│ • Painel acessível
└────────┬────────┘
         │
         ├─ Caso 1: Usuário clica "Sair"
         │  └─→ logout() → Encerra
         │
         ├─ Caso 2: 30+ min inativo
         │  └─→ setTimeout() → Encerra
         │
         ├─ Caso 3: Muda IP
         │  └─→ detectChange() → Encerra
         │
         └─ Caso 4: Token expirado
            └─→ checkToken() → Encerra
         ↓
┌─────────────────────────┐
│  SESSION EXPIRADA       │
├─────────────────────────┤
│ • Remove sessionStorage │
│ • Limpa dados           │
│ • Registra log          │
│ • Redireciona LOGIN     │
└─────────────────────────┘
```

---

## 🗂️ Fluxo de Logs

```
AÇÃO DO USUÁRIO
      │
      ├─ admin_login
      ├─ admin_logout
      ├─ admin_panel_opened
      ├─ admin_panel_closed
      ├─ failed_login_attempt (tentativa X/5)
      ├─ account_locked (Conta bloqueada por 15min)
      ├─ order_approved (Pedido #ID aprovado)
      ├─ order_rejected (Pedido #ID recusado)
      ├─ suspicious_activity (Mudança de IP)
      ├─ security_alert (XSS detectado)
      ├─ logs_exported (Logs exportados em CSV)
      └─ security_reset (Contador zerado)
      │
      ↓
   logActivity(action, details)
      │
      └─→ { timestamp, action, details, url }
          │
          ↓
      localStorage['admin_activity_log'].push(...)
          │
          ├─ Manter últimos 100 registros
          └─ Disponível em: exportActivityLogs()
```

---

## 🔑 Algoritmo de Hash

```
INPUT: "admin123"
  │
  ├─→ Adicionar PEPPER
  │   "admin123" + "vpc-admin-2025-br"
  │   = "admin123vpc-admin-2025-br"
  │
  ├─→ Converter para bytes
  │   TextEncoder → [uint8array]
  │
  ├─→ Aplicar SHA-256
  │   crypto.subtle.digest('SHA-256', bytes)
  │   = [243, 45, 123, 74, ..., 201]
  │
  ├─→ Converter para hex
  │   [243, 45, 123, ...] → "f32d7b4a...c9"
  │
  └─→ OUTPUT: "f32d7b4a8...c9" (64 caracteres)

CARACTERÍSTICAS:
• Determinístico: mesma entrada = mesmo hash
• Irreversível: não dá para voltar do hash
• Sensível: muda 1 bit = hash totalmente diferente
• Rápido: ~4ms por hash
```

---

## 📈 Monitoramento em Tempo Real

```
┌────────────────────────────────────────┐
│  PAINEL ADMIN EM EXECUÇÃO              │
├────────────────────────────────────────┤
│                                        │
│  🔐 Status de Segurança                │
│  ├─ Sessão ativa                       │
│  ├─ Tentativas falhas: 0               │
│  ├─ Atividades suspeitas: 0            │
│  └─ Último login: 17/03 14:30:45       │
│                                        │
│  PEDIDOS (5 total)                     │
│  ├─ #VC-123 [⏳ Pendente]              │
│  ├─ #VC-124 [✅ Aprovado]              │
│  ├─ #VC-125 [❌ Recusado]              │
│  ├─ #VC-126 [⏳ Pendente]              │
│  └─ #VC-127 [✅ Aprovado]              │
│                                        │
│  📋 LOGS (últimos 5)                   │
│  ├─ 14:32:10 admin_panel_opened       │
│  ├─ 14:31:50 order_approved            │
│  ├─ 14:30:45 admin_login               │
│  ├─ 14:25:30 logs_exported             │
│  └─ 14:20:15 admin_panel_closed        │
│                                        │
│  [📋 Logs] [📥 Exportar] [🗑 Limpar]   │
│  [🚪 Sair]                             │
│                                        │
└────────────────────────────────────────┘

MONITOR EM BACKGROUND (a cada 5 seg)
├─ Verifica sessionStorage
├─ Valida token
├─ Verifica timeout
├─ Atualiza lastActivity
└─ Se inválido → Logout automático
```

---

## 🎯 Fluxo de Exportação de Logs

```
CLIQUE EM EXPORTAR
       │
       ├─→ Verifica sessão
       │   └─ Válida?
       │
       ├─→ Obtém logs do localStorage
       │   {
       │     "admin_activity_log": [...]
       │   }
       │
       ├─→ Formata como CSV
       │   "Timestamp,Ação,Detalhes,URL"
       │   "17/03/2025 14:30:45,admin_login,..."
       │   ...
       │
       ├─→ Cria Blob
       │   new Blob([csv], { type: 'text/csv' })
       │
       ├─→ Gera URL de download
       │   URL.createObjectURL(blob)
       │   → "blob:http://..."
       │
       ├─→ Cria link invisível
       │   <a href="blob:..." download="...">
       │
       ├─→ Clica no link
       │   → Browser baixa arquivo
       │
       ├─→ Limpa recursos
       │   revokeObjectURL()
       │
       └─→ Registra log
           "logs_exported"
           ↓
           Download: admin-logs-2025-03-17.csv
```

---

## 📞 Ciclo de Suporte

```
PROBLEMA
  │
  ├─→ Abrir DevTools (F12)
  │   └─ Console
  │      └─ Executar testes
  │
  ├─→ Verificar logs
  │   └─ localStorage['admin_activity_log']
  │
  ├─→ Validar sessão
  │   └─ sessionStorage['admin_session_token']
  │
  ├─→ Testar funções
  │   ├─ adminSecurity.isSessionValid()
  │   ├─ adminSecurity.getSecurityReport()
  │   └─ adminSecurity.getActivityLogs()
  │
  ├─→ Limpar dados
  │   └─ localStorage.clear()
  │      → Reload
  │
  └─→ RESOLVIDO? ✅
     Se não, consultar SECURITY.md
```

---

Este diagrama foi criado em **17/03/2025** para demonstrar a arquitetura completa do sistema de segurança implementado.
