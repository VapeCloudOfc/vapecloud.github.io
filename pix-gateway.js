const PIX_GATEWAY_CONFIG = {
  API_URL: window.location.protocol === 'file:' ? 'http://localhost:8000/api' : '/api'
};

function getCurrentOrder() {
  const orders = JSON.parse(localStorage.getItem('vapeOrders') || '[]');
  const order = orders.find((item) => item.id === currentOrderId);
  return { orders, order };
}

function updateLocalOrder(orderId, updater) {
  const orders = JSON.parse(localStorage.getItem('vapeOrders') || '[]');
  const orderIdx = orders.findIndex((item) => item.id === orderId);

  if (orderIdx === -1) {
    return null;
  }

  orders[orderIdx] = {
    ...orders[orderIdx],
    ...updater(orders[orderIdx])
  };

  localStorage.setItem('vapeOrders', JSON.stringify(orders));
  return orders[orderIdx];
}

function getPixCustomer() {
  return {
    name: document.getElementById('clientName').value.trim(),
    phone: document.getElementById('clientPhone').value.trim(),
    email: document.getElementById('clientEmail').value.trim(),
    document: (document.getElementById('clientCPF') && document.getElementById('clientCPF').value.trim()) || ''
  };
}

function getFixedPaymentConfig(paymentTierId) {
  if (typeof getPaymentLinkConfigs !== 'function' || !paymentTierId) {
    return null;
  }

  const configs = getPaymentLinkConfigs();
  return configs[paymentTierId] || null;
}

function validatePixCustomer(customer) {
  const documentDigits = String(customer.document || '').replace(/\D/g, '');

  if (!customer.name || customer.name.split(/\s+/).length < 2) {
    return 'Informe o nome completo para gerar o PIX.';
  }

  if (!customer.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    return 'Informe um e-mail valido para gerar o PIX.';
  }

  if (!customer.phone || customer.phone.replace(/\D/g, '').length < 10) {
    return 'Informe um telefone valido para gerar o PIX.';
  }

  if (documentDigits.length !== 11) {
    return 'Informe um CPF valido com 11 digitos.';
  }

  return '';
}

function syncOrderFromCharge(charge) {
  if (!charge || !charge.orderId) {
    return null;
  }

  return updateLocalOrder(charge.orderId, () => ({
    paymentMethod: 'pix',
    paymentStatus: 'pending',
    pixTransactionId: charge.transactionId || '',
    pixCode: charge.pixCode || '',
    status: 'awaiting_payment'
  }));
}

function closePixStatusBox() {
  const box = document.getElementById('pixStatusBox');
  if (box) {
    box.remove();
  }
}

function copyCurrentPixCode() {
  const codeEl = document.getElementById('pixCopyPasteCode');
  if (!codeEl) {
    showToast('Nenhum codigo PIX disponivel.');
    return;
  }

  const pixCode = codeEl.textContent.trim();
  if (!pixCode) {
    showToast('Nenhum codigo PIX disponivel.');
    return;
  }

  if (navigator.clipboard) {
    navigator.clipboard.writeText(pixCode).then(() => {
      showToast('Codigo PIX copiado.');
    }).catch(() => {
      showToast('Nao foi possivel copiar o codigo PIX.');
    });
    return;
  }

  showToast('Copie o codigo PIX manualmente.');
}

function renderPixCharge(charge, order) {
  closePixStatusBox();
  syncOrderFromCharge(charge);

  const amountLabel = typeof formatMoney === 'function'
    ? formatMoney(order.total || 0)
    : `R$ ${Number(order.total || 0).toFixed(2).replace('.', ',')}`;
  const qrImageHtml = charge.qrCode
    ? `<img src="${charge.qrCode}" alt="QR Code do pagamento" style="width:240px;height:240px;object-fit:contain;border-radius:12px;border:1px solid var(--border);margin:0 auto 1rem;display:block;background:#fff;padding:0.5rem;">`
    : '';
  const fixedPayment = getFixedPaymentConfig(order.paymentTierId);
  const paymentLinkHtml = fixedPayment && fixedPayment.paymentLink
    ? `<a href="${fixedPayment.paymentLink}" target="_blank" rel="noopener noreferrer" class="copy-btn" style="display:inline-flex;align-items:center;justify-content:center;text-decoration:none;">Abrir link de pagamento</a>`
    : '';
  const container = document.createElement('div');
  container.id = 'pixStatusBox';
  container.innerHTML = `
    <div class="pix-box" style="margin-top:1.5rem;">
      <div class="pix-key-label">PIX criado via SigiloPay</div>
      <div class="pix-amount-label">Valor</div>
      <div class="pix-amount">${amountLabel}</div>
      ${qrImageHtml}
      <div class="pix-amount-label" style="margin-top:1rem;">Codigo copia e cola</div>
      <div class="pix-key" id="pixCopyPasteCode">${charge.pixCode || 'A SigiloPay nao retornou o codigo PIX.'}</div>
      <div class="pix-steps">
        <div class="pix-step"><div class="step-num">1</div><div class="step-text"><strong>Copie o codigo</strong> e cole no app do seu banco.</div></div>
        <div class="pix-step"><div class="step-num">2</div><div class="step-text"><strong>Pague o valor exato</strong> para vincular corretamente ao pedido.</div></div>
        <div class="pix-step"><div class="step-num">3</div><div class="step-text"><strong>Depois do pagamento</strong>, o vendedor confirma o recebimento no painel.</div></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr;gap:0.8rem;margin-top:1rem;">
        <button class="copy-btn" type="button" onclick="copyCurrentPixCode()">Copiar codigo PIX</button>
        ${paymentLinkHtml}
      </div>
      <div class="status-pending" style="margin-bottom:0;">
        <div class="status-dot"></div>
        <span>Pedido aguardando pagamento. Transacao: ${charge.transactionId || order.id}</span>
      </div>
    </div>
  `;

  document.getElementById('orderStep2').appendChild(container);
}

async function initiatePixPayment() {
  try {
    const { order } = getCurrentOrder();

    if (!order) {
      showToast('Pedido nao encontrado para gerar PIX.');
      return;
    }

    const customer = getPixCustomer();
    const validationMessage = validatePixCustomer(customer);
    if (validationMessage) {
      showToast(validationMessage);
      return;
    }

    const fixedPayment = getFixedPaymentConfig(order.paymentTierId);
    if (!fixedPayment || (!fixedPayment.paymentLink && !fixedPayment.qrCodeImage && !fixedPayment.pixCode)) {
      showToast('A faixa deste carrinho ainda nao foi configurada no painel.');
      return;
    }

    updateLocalOrder(order.id, () => ({
      client: {
        ...order.client,
        document: customer.document
      }
    }));

    renderPixCharge({
      orderId: order.id,
      transactionId: order.id,
      pixCode: fixedPayment.pixCode || '',
      qrCode: fixedPayment.qrCodeImage || ''
    }, order);

    if (typeof adminSecurity !== 'undefined') {
      adminSecurity.logActivity('fixed_pix_opened', `Pagamento da faixa ${order.paymentTierId || 'manual'} exibido para ${order.id}`);
    }

    if (fixedPayment.paymentLink) {
      window.open(fixedPayment.paymentLink, '_blank', 'noopener,noreferrer');
    }

    showToast('Pagamento da faixa exibido com link e QR atualizados.');
  } catch (error) {
    console.error('Erro ao gerar PIX:', error);
    showToast(error.message || 'Erro ao gerar PIX.');
  }
}

async function confirmPixPayment(orderId) {
  const updatedOrder = updateLocalOrder(orderId, (order) => ({
    paymentStatus: 'paid',
    status: 'pending_vendor_approval'
  }));

  if (!updatedOrder) {
    showToast('Pedido nao encontrado para confirmar.');
    return;
  }

  renderOrders();
  showToast(`Pagamento PIX do pedido ${orderId} confirmado.`);
}
