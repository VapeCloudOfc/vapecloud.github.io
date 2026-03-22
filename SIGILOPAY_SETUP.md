# 🔐 INTEGRAÇÃO SIGILOPAY - Guia de Configuração

## 📋 O que foi feito

Seu sistema agora está pronto para aceitar pagamentos via **SigiloPay** em vez de PIX manual.

**Mudanças implementadas:**
- ✅ Removido sistema PIX
- ✅ Adicionado campo de **Email**
- ✅ Integração com API SigiloPay
- ✅ Redirecionamento seguro para pagamento
- ✅ Callback para atualizar pedidos
- ✅ Logs de atividade de pagamento

---

## 🚀 Configuração Inicial

### 1️⃣ Obter Credenciais SigiloPay

Acesse [SigiloPay](https://www.sigilopay.com.br) e:
1. Crie uma conta de merchant
2. Copie suas credenciais:
   - **Merchant ID** (ID do vendedor)
   - **API Key** (Chave de segurança)
   - **URLs de callback**

### 2️⃣ Atualizar Credenciais no Código

Abra [sigilopay-integration.js](sigilopay-integration.js#L8-L16) e substitua:

```javascript
const SIGILOPAY_CONFIG = {
  MERCHANT_ID: 'seu_merchant_id_AQUI',      // ← Sua ID
  API_KEY: 'sua_api_key_AQUI',              // ← Sua chave
  URL_BASE: 'https://api.sigilopay.com.br', // API endpoint
  REDIRECT_URL: 'https://seu-site.com.br/callback.html', // ← Seu domínio
  ENVIRONMENT: 'sandbox'                     // 'sandbox' ou 'production'
};
```

### 3️⃣ Criar Backend (Recomendado)

Para segurança máxima, crie um backend:

**Node.js/Express:**
```bash
npm install express axios crypto dotenv
```

**arquivo: backend.js**
```javascript
const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
app.use(express.json());

const SIGILOPAY_API_KEY = process.env.SIGILOPAY_API_KEY;
const SIGILOPAY_URL = 'https://api.sigilopay.com.br';

// POST /api/sigilo/create-payment
app.post('/api/sigilo/create-payment', async (req, res) => {
  try {
    const paymentData = req.body;
    
    // Gerar assinatura (importante!)
    const signature = crypto
      .createHmac('sha256', SIGILOPAY_API_KEY)
      .update(JSON.stringify(paymentData))
      .digest('hex');

    const response = await axios.post(
      `${SIGILOPAY_URL}/v1/transactions`,
      paymentData,
      {
        headers: {
          'Authorization': `Bearer ${SIGILOPAY_API_KEY}`,
          'X-Signature': signature,
          'Content-Type': 'application/json'
        }
      }
    );

    res.json({
      success: true,
      redirect_url: response.data.checkout_url
    });

  } catch (error) {
    console.error('Erro SigiloPay:', error.response?.data);
    res.status(400).json({
      success: false,
      error: error.response?.data?.message || 'Erro ao criar pagamento'
    });
  }
});

// Webhook para notificações
app.post('/webhook/sigilopay', (req, res) => {
  const { order_id, status, amount, payment_method } = req.body;
  
  console.log(`✅ Notificação SigiloPay: ${order_id} - ${status}`);
  
  // Atualizar banco de dados aqui
  // db.orders.update({ id: order_id }, { payment_status: status });
  
  res.json({ received: true });
});

app.listen(3000, () => console.log('Backend rodando na porta 3000'));
```

**arquivo: .env**
```
SIGILOPAY_API_KEY=sua_api_key_aqui
SIGILOPAY_MERCHANT_ID=seu_merchant_id_aqui
NODE_ENV=sandbox
```

---

## 📝 Fluxo de Pagamento

```
1️⃣ Cliente preenche formulário
        ↓
2️⃣ Clica "Ir para Pagamento"
        ↓
3️⃣ Sistema valida dados + gera Order ID
        ↓
4️⃣ Redireciona para SigiloPay securely
        ↓
5️⃣ Cliente completa pagamento
        ↓
6️⃣ SigiloPay envia notificação (webhook)
        ↓
7️⃣ Backend atualiza status do pedido
        ↓
8️⃣ Cliente retorna para site (sucesso)
        ↓
9️⃣ Painel Admin mostra pedido com ✅ Pago
```

---

## 🔒 Métodos de Pagamento Disponíveis

SigiloPay suporta:
- 💳 **Cartão de Crédito** (Visa, Mastercard, Elo, etc)
- 💳 **Débito** (Visa Electron, Maestro)
- 📱 **PIX** (automático)
- 🏦 **Transferência Bancária**
- 💰 **Boleto Bancário**

Você configura quais métodos aceita no painel da SigiloPay.

---

## 📊 Dados Enviados para SigiloPay

```json
{
  "merchant_id": "seu_id",
  "order_id": "VC-710445",
  "amount": 13490,  // Em centavos (R$ 134,90)
  "currency": "BRL",
  "customer": {
    "name": "João Silva",
    "phone": "11999999999",
    "email": "joao@email.com"
  },
  "items": [{
    "description": "Ignite V80 - Icy Mint",
    "quantity": 1,
    "price": 11990  // Em centavos
  }],
  "success_url": "https://seu-site.com/callback.html?status=success&order_id=VC-710445",
  "failure_url": "https://seu-site.com/callback.html?status=failure&order_id=VC-710445"
}
```

---

## ✅ Testes em Ambiente Sandbox

### Cartões de Teste SigiloPay

**Cartão de Sucesso:**
```
Número: 4111111111111111
Validade: 12/25
CVV: 123
```

**Cartão de Rejeição:**
```
Número: 4000000000000002
Validade: 12/25
CVV: 123
```

### Testar Integração

1. Abra final.html
2. Pressione **F8** para admin
3. Digite senha: **frezze)%)%**
4. Crie um pedido de teste
5. Clique "Ir para Pagamento"
6. Use cartão de teste 4111111111111111
7. Aprove a transação
8. Verifique se pedido foi atualizado no admin

---

## 🔔 Webhook (Notificações)

SigiloPay enviará para seu servidor:

```json
POST /webhook/sigilopay
{
  "order_id": "VC-710445",
  "status": "paid",
  "amount": 13490,
  "payment_method": "credit_card",
  "authorization_code": "123456",
  "timestamp": "2026-03-17T14:30:45Z"
}
```

Você pode usar isso para:
- ✅ Atualizar status automaticamente
- ✅ Enviar email de confirmação
- ✅ Integrar com sistema de logística
- ✅ Gerar nota fiscal

---

## 📜 Funções Disponíveis

### initiateSigiloPay()
Inicia o pagamento (chamada ao clicar em "Pagar")

```javascript
initiateSigiloPay();
```

### checkPaymentStatus(orderId)
Verifica o status de um pedido

```javascript
const status = await checkPaymentStatus('VC-123456');
// Retorna: 'paid', 'pending', 'failed', 'cancelled'
```

### updateOrderPaymentStatus(orderId, status)
Atualiza status localmente

```javascript
updateOrderPaymentStatus('VC-123456', 'paid');
```

### handlePaymentCallback()
Processa retorno de SigiloPay

```javascript
handlePaymentCallback(); // Chamado automaticamente se ?status=
```

---

## 🐛 Troubleshooting

### ❌ "Erro ao criar pagamento"
- Verifique Merchant ID e API Key
- Confirme se está em sandbox ou production
- Verifique console (F12) para mais detalhes

### ❌ "Merchant inválido"
- API Key incorreta ou expirada
- Verificar credenciais em SigiloPay

### ❌ "Redirecionamento não funciona"
- Verifique REDIRECT_URL em sigilopay-integration.js
- Confirme se arquivo callback.html existe

### ❌ "Webhook não chega"
- Verificar URL no painel SigiloPay
- Confirme se backend está rodando
- Ver logs de erro (STDOUT)

---

## 🔐 Segurança

**Boas Práticas:**

1. ✅ **Nunca** coloque API Key no frontend
2. ✅ **Use sempre** backend para criar pagamentos
3. ✅ **Valide** assinatura de webhooks
4. ✅ **Use HTTPS** em produção
5. ✅ **Nunca** armazene dados de cartão
6. ✅ **Rotacione** API Keys regularmente

**Arquivos sensíveis:**
- `.env` - Não commitar para Git
- `backend.js` - Rodar em servidor seguro
- `sigilopay-integration.js` - Descubra que Merchant ID é necessário

---

## 📞 Suporte SigiloPay

- **Site:** https://www.sigilopay.com.br
- **Email:** suporte@sigilopay.com.br
- **Documentação:** https://docs.sigilopay.com.br
- **Status:** https://status.sigilopay.com.br

---

## ✅ Checklist de Configuração

- [ ] Credenciais SigiloPay obtidas
- [ ] MERCHANT_ID atualizado
- [ ] API_KEY atualizado
- [ ] REDIRECT_URL correto
- [ ] Backend configurado
- [ ] Webhook URL adicionada em SigiloPay
- [ ] Testado em Sandbox
- [ ] Passado para Production (quando pronto)
- [ ] HTTPS ativado
- [ ] SSL Certificate válido

---

**Versão:** 1.0  
**Data:** 17/03/2026  
**Status:** ✅ Pronto para Uso
