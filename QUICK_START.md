# ⚡ GUIA RÁPIDO - Sistema de Segurança Admin

## 🚀 Início Rápido

### Pré-requisitos
- ✅ final.html (modificado)
- ✅ admin-security.js
- ✅ admin-functions.js
- ✅ Navegador moderno (Chrome, Firefox, Safari, Edge)

### Instalação (3 passos)

1. **Colocar arquivos na mesma pasta:**
```
sitemeu/
├── final.html
├── admin-security.js
├── admin-functions.js
└── SECURITY.md
```

2. **Testar login:**
   - Abrir final.html em navegador
   - Clicar "Admin"
   - Senha: `admin123`

3. **Verificar funcionalidades:**
   - Visualizar pedidos ✅
   - Ver logs ✅
   - Exportar CSV ✅
   - Testar inatividade ✅

---

## 🔐 Recursos Principais

| Feature | Status | Descrição |
|---------|--------|-----------|
| Hash SHA-256 | ✅ | Senhas criptografadas |
| Força Bruta | ✅ | 5 tentativas + 15 min bloqueio |
| Session Token | ✅ | 1 hora duração |
| Session Timeout | ✅ | 30 min inatividade |
| Logs Completos | ✅ | + 20 atividades recentes |
| Exportar CSV | ✅ | Backup de logs |
| XSS Protection | ✅ | Sanitização entrada |
| Detecção IP | ✅ | Mudança = encerrar sessão |

---

## 📝 Testar Segurança

### Teste 1: Força Bruta
1. Clicar "Admin"
2. Digitar senha errada 5x
3. ✅ Deve bloquear por 15 segundos (teste) / 15 min (produção)

### Teste 2: Sessão Expirada
1. Logar com `admin123`
2. Aguardar 30+ minutos sem cliques
3. ✅ Deve pedir novo login

### Teste 3: Logs
1. Logar com `admin123`
2. Clicar "📋 Logs"
3. ✅ Ver histórico de ações

### Teste 4: Exportar
1. Clicar "📥 Exportar"
2. ✅ Baixar arquivo `admin-logs-YYYY-MM-DD.csv`

---

## 🔒 Alterações Implementadas

### No HTML (final.html)
```html
<!-- ANTES -->
<p>Senha padrão: <code>admin123</code></p>

<!-- DEPOIS -->
<p>Senha: admin123</p>
<p style="color:#f87171">⚠️ Máximo 5 tentativas. Bloqueio de 15 min.</p>
```

### Script adicionado
```html
<!-- No final do arquivo -->
<script src="admin-security.js"></script>
<script src="admin-functions.js"></script>
```

---

## 🎯 Checklists de Implementação

### ☑️ Instalação
- [ ] Copiar 3 arquivos (JS) para pasta
- [ ] Verificar caminho dos imports
- [ ] Testar em navegador
- [ ] Abrir DevTools (F12) - sem erros?

### ☑️ Funcionalidade
- [ ] Botão Admin funciona
- [ ] Login com `admin123` ok
- [ ] Painel mostra pedidos
- [ ] Botão "Sair" funciona
- [ ] Logs aparecem

### ☑️ Segurança
- [ ] Força bruta testada (5x)
- [ ] Bloqueio funciona (15 seg)
- [ ] Timeout inatividade (30 min)
- [ ] Logout encerra sessão
- [ ] CSV exporta corretamente

### ☑️ Produção
- [ ] [ ] HTTPS ativado
- [ ] [ ] Backup de logs diário
- [ ] [ ] Monitorar logs suspeitos
- [ ] [ ] Renovar senha mensalmente
- [ ] [ ] Revisar auditoria

---

## 🐛 Debug & Erros Comuns

### ❌ "admin-security.js not found"
```javascript
// Verificar se arquivo está no mesmo diretório
ls -la sitemeu/
// Deve conter: admin-security.js, admin-functions.js
```

### ❌ "Não consigo fazer logout"
```javascript
// Abrir console (F12) e rodar:
adminSecurity.endSession();
location.reload();
```

### ❌ "Logs aparecem vazios"
```javascript
// Verificar localStorage:
localStorage.getItem('admin_activity_log')
// Copiar resultado se houver problemas
```

### ❌ "Botão Admin não responde"
```javascript
// Testar no console:
adminSecurity.isSessionValid()
openAdmin();
```

---

## 💡 Configurações Avançadas

### Alterar limite de tentativas
```javascript
// Em admin-security.js, linha ~10
this.MAX_ATTEMPTS = 5;  // ← Mudar aqui
this.MAX_ATTEMPTS = 3;  // Exemplo: 3 tentativas
```

### Alterar duração do bloqueio
```javascript
// Em admin-security.js, linha ~11
this.LOCKOUT_DURATION = 15 * 60 * 1000; // ← 15 minutos
this.LOCKOUT_DURATION = 5 * 60 * 1000;  // Exemplo: 5 minutos
```

### Alterar timeout de inatividade
```javascript
// Em admin-security.js, linha ~13
this.INACTIVITY_TIMEOUT = 30 * 60 * 1000; // ← 30 minutos
this.INACTIVITY_TIMEOUT = 10 * 60 * 1000; // Exemplo: 10 minutos
```

### Registrar ações adicionais
```javascript
// Em admin-functions.js, ao final de cada função
adminSecurity.logActivity('sua_acao', 'detalhes_aqui');
```

---

## 📊 Monitoramento

### Verificar Status
```javascript
// No console (F12), digitar:
adminSecurity.getSecurityReport();
```

### Ver Todos os Logs
```javascript
// No console:
adminSecurity.getActivityLogs();
```

### Verificar Se está bloqueado
```javascript
// No console:
adminSecurity.checkIfLocked();
```

### Ver Tempo de Bloqueio Restante
```javascript
// No console:
Math.ceil(adminSecurity.getRemainingLockoutTime() / 1000) + ' segundos';
```

---

## 🎓 Conceitos de Segurança

### Hash SHA-256
```
senha123 → (SHA-256) → 9f86d08...8c5b9d (256 bits)
hash único, irreversível, determinístico
```

### Salt + Pepper
```
senha + PEPPER → (Hash) → resultado seguro
PEPPER = "vpc-admin-2025-br" (secreto)
```

### Session Token
```
timestamp + random + PEPPER
       ↓↓↓ Encode Base64 ↓↓↓
encoded-data - checksum
```

### Checksum Validation
```
Token recebido → Validar integridade → OK/FAIL
Detecta modificações
```

---

## 📚 Recursos Úteis

### Leitura Recomendada
- [OWASP Top 10](https://owasp.org/Top10/)
- [MDN Web Security](https://developer.mozilla.org/en-US/docs/Web/Security)
- [Web Authentication API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API)

### Ferramentas de Teste
- Browser DevTools (F12)
- OWASP ZAP (teste de segurança)
- Burp Suite (análise de requisições)

---

## 🚨 Importantes para Produção

### ⚠️ Obrigatório:
1. **HTTPS/SSL** - Criptografia de tráfego
2. **Backend** - Não confiar apenas em client-side
3. **Banco de Dados** - Armazenar logs permanentes
4. **Rate Limiting** - No servidor
5. **Backup** - Diário dos pedidos/logs

### 🔒 Recomendado:
1. **2FA/TOTP** - Autenticação de 2 fatores
2. **Auditoria** - Revisão manual de logs
3. **Alertas** - Notificar atividades suspeitas
4. **IDS** - Sistema de detecção de intrusão
5. **Compliance** - LGPD, GDPR, etc.

---

## ✅ Conclusão

Sistema de segurança **básico mas eficaz** para:
- ✅ Proteger acesso ao painel
- ✅ Resistir a força bruta
- ✅ Detectar atividades suspeitas
- ✅ Auditoria de ações

Para **produção real**, implementar:
- ✅ Backend seguro
- ✅ Base de dados
- ✅ HTTPS obrigatório
- ✅ Conformidade legal

---

**Versão:** 1.0  
**Data:** 17/03/2025  
**Status:** ✅ Pronto para Uso  
**Próximo:** Implementar backend em V2
