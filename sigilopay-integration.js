/**
 * INTEGRACAO SIGILOPAY
 * Frontend chama a API local e o servidor faz o proxy seguro.
 */

const SIGILOPAY_CONFIG = {
  MERCHANT_ID: 'tikt79299_oda87mx57ikd3ke5',
  API_URL: window.location.protocol === 'file:' ? 'http://localhost:8000/api' : '/api',
  ENVIRONMENT: 'sandbox'
};

function getOrderReturnUrl(status, orderId) {
  const url = new URL(window.location.href);
  url.searchParams.set('order_status', status);
  url.searchParams.set('order_id', orderId);
  return url.toString();
}

function processSigiloPayReturn() {
  const params = new URLSearchParams(window.location.search);
  const orderStatus = params.get('order_status');
  const orderId = params.get('order_id');

  if (!orderStatus || !orderId) {
    return;
  }

  if (orderStatus === 'success') {
    updateOrderPaymentStatus(orderId, 'paid');
    showToast('Pagamento confirmado com sucesso!');
  } else if (orderStatus === 'failure') {
    updateOrderPaymentStatus(orderId, 'failed');
    showToast('Pagamento nao foi aprovado. Tente novamente.');
  } else if (orderStatus === 'pending') {
    updateOrderPaymentStatus(orderId, 'pending');
    showToast('Pagamento pendente de confirmacao.');
  }

  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete('order_status');
  cleanUrl.searchParams.delete('order_id');
  window.history.replaceState({}, document.title, cleanUrl.toString());
}

processSigiloPayReturn();

async function initiateSigiloPay(paymentMethod = 'credit_card') {
  try {
    console.log('Iniciando pagamento com metodo:', paymentMethod);

    if (window.location.protocol === 'file:') {
      showToast('Abra o site por http://localhost:8000 para testar pagamentos.');
      setTimeout(() => {
        window.location.href = 'http://localhost:8000/final.html';
      }, 1200);
      return;
    }

    const clientName = document.getElementById('clientName').value.trim();
    const clientPhone = document.getElementById('clientPhone').value.trim();
    const clientEmail = document.getElementById('clientEmail')?.value.trim() || '';

    if (!clientName || !clientPhone) {
      showToast('Nome e telefone sao obrigatorios.');
      return;
    }

    if (!SIGILOPAY_CONFIG.MERCHANT_ID || SIGILOPAY_CONFIG.MERCHANT_ID.includes('seu_merchant_id')) {
      showToast('Configure o Merchant ID da SigiloPay antes de testar.');
      return;
    }

    showToast('Processando pagamento...');

    const qty = parseInt(document.getElementById('qtySelect').value, 10) || 1;
    const subtotal = currentProduct.price * qty;
    const shippingFee = typeof currentShippingFee !== 'undefined' ? currentShippingFee : 15;

    let discount = 0;
    let actualShipping = shippingFee;

    if (appliedCoupon && COUPONS[appliedCoupon]) {
      const coup = COUPONS[appliedCoupon];
      if (coup.freteFree) {
        actualShipping = 0;
      } else {
        discount = subtotal * coup.discount;
      }
    }

    const totalAmount = subtotal - discount + actualShipping;
    const totalAmountCents = Math.round(totalAmount * 100);
    const customer = {
      name: clientName,
      email: clientEmail || 'noreply@vapecloud.com.br',
      phone: clientPhone.replace(/\D/g, '')
    };
    const methodLabel = paymentMethod === 'pix' ? 'PIX' : 'Cartao de Credito';

    if (typeof adminSecurity !== 'undefined') {
      adminSecurity.logActivity(
        'payment_initiated',
        `Pagamento iniciado (${methodLabel}) - Ordem ${currentOrderId} - R$ ${totalAmount.toFixed(2)}`
      );
    }

    const orders = JSON.parse(localStorage.getItem('vapeOrders') || '[]');
    const orderIdx = orders.findIndex((order) => order.id === currentOrderId);

    if (orderIdx > -1) {
      orders[orderIdx].paymentMethod = paymentMethod;
      orders[orderIdx].paymentStatus = 'pending';
      orders[orderIdx].status = 'awaiting_payment';
      orders[orderIdx].totalAmount = totalAmount;
      orders[orderIdx].shippingFee = actualShipping;
      orders[orderIdx].discount = discount;
      orders[orderIdx].customer = customer;
    }

    localStorage.setItem('vapeOrders', JSON.stringify(orders));

    const paymentData = {
      merchant_id: SIGILOPAY_CONFIG.MERCHANT_ID,
      order_id: currentOrderId,
      amount: totalAmountCents,
      currency: 'BRL',
      payment_method: paymentMethod,
      items: [
        {
          description: `${currentProduct?.name || 'Pedido'} x${qty}`,
          quantity: qty,
          price: Math.round(currentProduct.price * 100)
        }
      ],
      customer,
      success_url: getOrderReturnUrl('success', currentOrderId),
      failure_url: getOrderReturnUrl('failure', currentOrderId),
      pending_url: getOrderReturnUrl('pending', currentOrderId)
    };

    console.log('Enviando para API local:', paymentData);

    const response = await fetch(`${SIGILOPAY_CONFIG.API_URL}/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(paymentData)
    });

    const result = await response.json().catch(() => ({}));
    console.log('Resposta da API:', response.status, result);

    if (!response.ok) {
      throw new Error(result.message || result.error || 'Erro ao criar pagamento.');
    }

    if (result.checkout_url) {
      window.location.href = result.checkout_url;
      return;
    }

    if (result.redirect_url) {
      window.location.href = result.redirect_url;
      return;
    }

    if (result.pix_qr_code && paymentMethod === 'pix') {
      showPixQRCode(result.pix_qr_code, totalAmount);
      return;
    }

    if (result.pix && result.pix.code && paymentMethod === 'pix') {
      showPixCode(result.pix.code, totalAmount);
      return;
    }

    if (result.payment_url) {
      window.location.href = result.payment_url;
      return;
    }

    showToast('Pagamento criado, mas a resposta nao trouxe URL de checkout.');
  } catch (error) {
    console.error('Erro ao iniciar pagamento:', error);
    showToast(error.message || 'Nao foi possivel iniciar o pagamento.');
  }
}

function showPixQRCode(qrCode, amount) {
  const modal = document.createElement('div');
  modal.innerHTML = `
    <div style="position:fixed;inset:0;background:rgba(0,0,0,0.8);display:flex;align-items:center;justify-content:center;z-index:9999;">
      <div style="background:var(--card);border-radius:16px;padding:2rem;max-width:400px;text-align:center;">
        <h2 style="font-family:'Bebas Neue',sans-serif;font-size:1.8rem;color:var(--accent);margin-bottom:1rem;">Escanear QR Code</h2>
        <img src="${qrCode}" alt="QR Code PIX" style="width:250px;height:250px;margin:1rem auto;border-radius:8px;border:2px solid var(--border);">
        <div style="font-size:1.2rem;color:var(--accent);margin:1rem 0;font-weight:700;">R$ ${amount.toFixed(2).replace('.', ',')}</div>
        <p style="color:var(--muted);margin-bottom:1.5rem;">Abra seu app bancario e escaneie o QR code acima</p>
        <button onclick="this.parentElement.parentElement.remove()" style="background:var(--accent);color:var(--bg);border:none;padding:0.7rem 1.5rem;border-radius:8px;cursor:pointer;font-weight:700;">Fechar</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function showPixCode(pixCode, amount) {
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(pixCode)}`;
  showPixQRCode(qrCodeUrl, amount);

  const copyBox = document.createElement('div');
  copyBox.innerHTML = `
    <div style="position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:10000;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:1rem;max-width:90vw;width:420px;box-shadow:0 12px 30px rgba(0,0,0,0.35);">
      <div style="font-weight:700;color:var(--accent);margin-bottom:0.5rem;">Codigo PIX</div>
      <div style="font-size:0.8rem;color:var(--muted);word-break:break-all;margin-bottom:0.75rem;">${pixCode}</div>
      <button style="background:var(--accent);color:var(--bg);border:none;padding:0.65rem 1rem;border-radius:8px;cursor:pointer;font-weight:700;width:100%;" onclick="navigator.clipboard.writeText('${pixCode.replace(/'/g, "\\'")}'); showToast('Codigo PIX copiado!'); this.parentElement.remove();">Copiar codigo</button>
    </div>
  `;
  document.body.appendChild(copyBox);
}

async function checkPaymentStatus(orderId) {
  try {
    const orders = JSON.parse(localStorage.getItem('vapeOrders') || '[]');
    const order = orders.find((item) => item.id === orderId);
    return order?.paymentStatus || 'pending';
  } catch (error) {
    console.error('Erro ao verificar status:', error);
    return 'pending';
  }
}

function updateOrderPaymentStatus(orderId, status) {
  const orders = JSON.parse(localStorage.getItem('vapeOrders') || '[]');
  const orderIdx = orders.findIndex((order) => order.id === orderId);

  if (orderIdx === -1) {
    return false;
  }

  orders[orderIdx].paymentStatus = status;
  orders[orderIdx].status = status === 'paid' ? 'pending_vendor_approval' : 'payment_failed';
  localStorage.setItem('vapeOrders', JSON.stringify(orders));

  if (typeof adminSecurity !== 'undefined') {
    adminSecurity.logActivity('payment_status_updated', `Pedido ${orderId} - Status: ${status}`);
  }

  return true;
}
