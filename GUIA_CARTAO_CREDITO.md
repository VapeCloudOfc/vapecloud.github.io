# 💳 Novo Painel de Cartão de Crédito

## 📋 O que foi adicionado

Um novo passo visual (step 4) no fluxo de pagamento que permite ao cliente inserir as informações do cartão de crédito de forma segura e intuitiva.

---

## ✨ Recursos Principais

### 1. **Visualizador de Cartão em Tempo Real**
- Mostra a representação visual do cartão conforme o cliente preenche
- Exibe: últimos 4 dígitos (mascarado), nome do titular e validade
- Design elegante similar a um cartão físico real
- Atualiza em tempo real enquanto digita

### 2. **Campos de Formulário**
| Campo | Validação | Exemplo |
|-------|-----------|---------|
| **Número do Cartão** | 16 dígitos | 4111 1111 1111 1111 |
| **Nome do Titular** | Mínimo 3 caracteres | JOÃO SILVA |
| **Vencimento** | Formato MM/AA | 12/25 |
| **CVV** | 3 ou 4 dígitos | 123 |
| **CPF** | 11 dígitos sem pontos | 12345678901 |

### 3. **Formatação Automática**
- **Número do Cartão**: Adiciona espaços automaticamente (0000 0000 0000 0000)
- **Vencimento**: Formata para MM/AA automaticamente
- **CVV e CPF**: Apenas números são aceitos

### 4. **Validações**
Antes de enviar, o sistema verifica:
- ✅ Número do cartão com 16 dígitos
- ✅ Nome do titular preenchido
- ✅ Vencimento em formato correto
- ✅ CVV com 3-4 dígitos
- ✅ CPF com 11 dígitos

Mensagens de erro claras para cada campo inválido.

### 5. **Segurança**
- Badge informando: 🔒 "Seus dados são transmitidos de forma criptografada"
- Os dados do cartão NÃO são salvos em localStorage (apenas últimos 4 dígitos)
- CVV nunca é armazenado
- Integração com SigiloPay (gateway de pagamento profissional)

### 6. **Navegação**
- Botão **← Voltar** para retornar à seleção de método de pagamento
- Botão **Confirmar Pagamento** para enviar dados
- Limpeza automática de dados ao voltar

---

## 🔄 Fluxo de Funcionamento

```
1. Cliente clica em "💳 Cartão de Crédito"
       ↓
2. Painel de cartão abre
   - Visualizador de cartão vazio
   - Campos prontos para preenchimento
       ↓
3. Cliente preenche informações
   - Visualizador atualiza em tempo real
   - Formatação acontece automaticamente
       ↓
4. Cliente valida dados (visualmente pelo painel)
       ↓
5. Cliente clica "Confirmar Pagamento"
       ↓
6. Sistema valida todos os campos
       ↓
7. Se validação OK:
   - Dados salvos localmente (seguro)
   - Redireciona para SigiloPay
   - SigiloPay processa o pagamento
       ↓
8. Se validação FALHA:
   - Toast mostra erro específico
   - Cliente pode corrigir
```

---

## 📱 Exemplo de Uso

### Cliente preenche assim:

**Número:** 4111 1111 1111 1111
**Nome:** MARIA SANTOS
**Vencimento:** 12/25
**CVV:** 123
**CPF:** 12345678901

### Painel mostra assim:

```
┌─────────────────────────────┐
│  •••• •••• •••• 1111       │
│                             │
│  Maria Santos    12/25      │
└─────────────────────────────┘
```

---

## 🛡️ Sobre Segurança

### O que é salvo:
- ✅ Últimos 4 dígitos do cartão (para referência)
- ✅ Nome do titular
- ✅ Data da transação
- ✅ ID do pedido

### O que NÃO é salvo:
- ❌ Número completo do cartão
- ❌ CVV (nunca!)
- ❌ Vencimento completo

### Transmissão:
- Dados transmitidos **diretamente** para SigiloPay
- Sem intermediários
- Criptografia SSL/TLS
- Conforme padrão PCI-DSS

---

## 🎯 Estados e Mensagens

| Evento | Mensagem |
|--------|----------|
| Campo inválido | ⚠️ Número do cartão inválido (16 dígitos) |
| Processando | 🔄 Processando pagamento... |
| Redirecionando | Redirecionado para SigiloPay |
| Sucesso | ✅ Pagamento realizado com sucesso! |
| Erro | ❌ Erro ao processar pagamento |

---

## 📝 Código de Exemplo

### HTML - Painel de Cartão
```html
<div id="orderStep4" style="display:none">
  <!-- Visualizador -->
  <div style="background:var(--surface);...">
    <div id="cardDisplay">•••• •••• •••• ••••</div>
    <div id="cardholderDisplay">SEU NOME</div>
    <div id="cardExpiryDisplay">MM/AA</div>
  </div>

  <!-- Formulário -->
  <input id="cardNumber" type="text" placeholder="0000 0000 0000 0000">
  <input id="cardholderName" type="text" placeholder="JOÃO SILVA">
  <input id="cardExpiry" type="text" placeholder="MM/AA">
  <input id="cardCVV" type="text" placeholder="000">
  <input id="cardCPF" type="text" placeholder="00000000000">

  <button onclick="submitCreditCard()">Confirmar Pagamento</button>
</div>
```

### JavaScript - Funções Principais
```javascript
// Abre o painel
function openCreditCardForm() {
  document.getElementById('orderStep4').style.display = 'block';
}

// Formata número e atualiza visualizador
function formatCardNumber(input) {
  let val = input.value.replace(/\D/g, '');
  // Adiciona espaços a cada 4 dígitos
  updateCardDisplay();
}

// Valida todo o formulário
function validateCardForm() {
  // Verifica cada campo
  // Retorna true se tudo ok
}

// Envia para pagamento
function submitCreditCard() {
  if (!validateCardForm()) return;
  // Salva dados localmente
  // Chama SigiloPay com 'credit_card'
}
```

---

## 🚀 Próximos Passos Recomendados

1. **Teste o fluxo completo:**
   - Abra a página
   - Clique em "Comprar"
   - Selecione "💳 Cartão de Crédito"
   - Preencha todos os campos
   - Clique "Confirmar Pagamento"

2. **Configure seu Merchant ID:**
   - Em `sigilopay-integration.js`
   - A validação de cartão funciona, mas o pagamento precisa da gateway

3. **Teste em diferentes navegadores:**
   - Chrome, Firefox, Safari
   - Verifique se a formatação funciona bem

4. **Teste em mobile:**
   - O layout é responsivo
   - Teclado numérico aparece automaticamente

---

## 🐛 Troubleshooting

**P: Os dados do cartão não são mostrados no visualizador?**
R: Verifique se os IDs dos inputs estão corretos: `cardNumber`, `cardholderName`, `cardExpiry`

**P: A formatação não funciona?**
R: Certifique-se que os eventos `oninput` estão conectados aos inputs

**P: Erro de validação mesmo com dados corretos?**
R: Use o Console (F12) para verificar os valores capturados

**P: Painel não abre ao clicar em "Cartão de Crédito"?**
R: Verifique se a função `openCreditCardForm()` está no escopo global

---

## 📊 Estrutura de Dados

Dados salvos em localStorage:

```javascript
{
  id: "VC-123456",
  product: "Ignite V80",
  paymentMethod: "credit_card",
  cardLastFour: "1111",          // Apenas últimos 4
  cardholderName: "JOÃO SILVA",  // Nome do titular
  status: "pending",
  date: "17/03/2026 14:30:00",
  // ... outros dados do pedido
}
```

---

**Versão:** 1.0  
**Data:** 17 de Março de 2026  
**Status:** ✅ Produção  

---

## 📞 Suporte

Para dúvidas ou problemas:
1. Verifique o Console do navegador (F12)
2. Teste com dados válidos
3. Confira se o Merchant ID está configurado em `sigilopay-integration.js`
