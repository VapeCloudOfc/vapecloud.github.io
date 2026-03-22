# 💳 PIX & CARTÃO - Métodos de Pagamento SigiloPay

## 🎯 O que foi implementado

A integração SigiloPay agora oferece **dois métodos de pagamento**:

### 1️⃣ **PIX** 📱
- Transferência instantânea
- Confirmação imediata
- Ideal para clientes com app de banco

### 2️⃣ **Cartão de Crédito** 💳
- Visa, Mastercard, Elo, etc
- Opção tradicional
- Parcelamento disponível

---

## 🚀 Como Funciona

### Fluxo de Escolha
```
Cliente clica "Ir para Pagamento"
         ↓
 Escolhe PIX ou Cartão
         ↓
 Redireciona para SigiloPay
         ↓
 Completa o pagamento
         ↓
 Retorna ao site
```

### Código JavaScript
```javascript
// Ao clicar no botão PIX
initiateSigiloPay('pix')

// Ao clicar no botão Cartão
initiateSigiloPay('credit_card')
```

### Dados Enviados
```json
{
  "payment_method": "pix",        // ← PIX ou credit_card
  "order_id": "VC-710445",
  "amount": 13490,
  "customer": {...}
}
```

---

## 🔄 Interface de Pagamento

A tela agora mostra:

```
╔════════════════════════════════════╗
║ ESCOLHA A FORMA DE PAGAMENTO      ║
│ Selecione o método que prefere     │
│                                    │
│     VALOR TOTAL                    │
│     R$ 134,90                      │
│                                    │
│  [📱 Pagar com PIX] [💳 Cartão]   │
│                                    │
│ Você será redirecionado para       │
│ completar o pagamento de forma     │
│ segura                             │
╚════════════════════════════════════╝
```

### Estilos dos Botões

**PIX:**
- Fundo semi-transparente (cyan)
- Borda colorida
- Ícone 📱

**Cartão:**
- Fundo sólido (accent color)
- Texto escuro
- Ícone 💳

---

## 📋 Configuração Backend

Se está usando backend Node.js/Express, ative:

```javascript
// Enviar payment_method para SigiloPay
const response = await axios.post(
  `${SIGILOPAY_URL}/v1/transactions`,
  {
    ...paymentData,
    payment_method: req.body.payment_method  // 'pix' ou 'credit_card'
  }
);
```

---

## 🔐 Métodos Suportados pela SigiloPay

Além de PIX e Cartão, SigiloPay também suporta:

| Método | Código | Status |
|--------|--------|--------|
| Cartão de Crédito | `credit_card` | ✅ Ativo |
| PIX | `pix` | ✅ Ativo |
| Boleto Bancário | `boleto` | ⏳ Futuro |
| Transferência | `transfer` | ⏳ Futuro |

---

## 📊 Logs de Atividade

Quando o cliente escolhe um método, é registrado:

```
admin_panel → Logs de Atividade

"Pagamento iniciado (PIX) - Ordem VC-710445"
"Pagamento iniciado (Cartão de Crédito) - Ordem VC-710445"
```

Você pode ver isso em **Painel Admin → 📋 Logs**

---

## 🧪 Testar Localmente

### PIX (Teste)
1. Pressione F8 (abrir admin)
2. Crie um pedido
3. Clique "Ir para Pagamento"
4. Escolha **📱 Pagar com PIX**
5. Complete o fluxo no sandbox

### Cartão (Teste)
1. Pressione F8
2. Crie um pedido
3. Clique "Ir para Pagamento"
4. Escolha **💳 Cartão de Crédito**
5. Use: `4111111111111111`

---

## 💡 Dicas

### Para PIX:
- ✅ Melhor conversão (instantâneo)
- ✅ Sem custos extras
- ✅ Ideal para clientes impaciosos

### Para Cartão:
- ✅ Parcelamento possível
- ✅ Maior cobertura (mais clientes)
- ✅ Chargeback risco

---

## 🎨 Personalização

Você pode alterar os nomes/ícones dos botões em `final.html`:

```html
<!-- Antes -->
<button onclick="initiateSigiloPay('pix')">📱 Pagar com PIX</button>
<button onclick="initiateSigiloPay('credit_card')">💳 Cartão de Crédito</button>

<!-- Depois (exemplo) -->
<button onclick="initiateSigiloPay('pix')">💰 PIX Instantâneo</button>
<button onclick="initiateSigiloPay('credit_card')">🏦 Cartão Parcelado</button>
```

---

## 🔗 Próximos Passos Opcionais

1. **Adicionar Boleto:**
   ```javascript
   <button onclick="initiateSigiloPay('boleto')">📄 Boleto</button>
   ```

2. **Adicionar Transferência Bancária:**
   ```javascript
   <button onclick="initiateSigiloPay('transfer')">🏧 Transferência</button>
   ```

3. **Limitar Métodos por Valor:**
   ```javascript
   // Mostrar PIX apenas para valores < R$ 500
   if (totalAmount < 50000) {
     // Mostrar botão PIX
   }
   ```

---

## ⚙️ Configurações da SigiloPay

No **dashboard SigiloPay**, você pode:

1. ✅ Ativar/desativar métodos
2. ✅ Definir taxas por método
3. ✅ Limitar valores (ex: PIX mínimo R$ 1)
4. ✅ Configurar parcelamento para cartão
5. ✅ Definir webhooks

---

## 📞 Suporte

**SigiloPay Docs:**
- https://docs.sigilopay.com.br/payment-methods

**Métodos Aceitos:**
- https://docs.sigilopay.com.br/payment-gateways

---

**Versão:** 1.1 (Adicionado suporte a PIX)  
**Data:** 17/03/2026  
**Status:** ✅ Ativo
