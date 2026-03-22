/**
 * Funcoes do painel admin com seguranca.
 */

let currentAdminSession = null;
let sessionCheckInterval = null;
const ADMIN_ALLOWED_EMAIL = 'paulinholoko@gmail.com';

function getAdminLoginButton() {
  return document.querySelector('#adminLogin .btn-primary');
}

function getAuthorizedAdminUser() {
  if (typeof getCurrentUser !== 'function') {
    return null;
  }

  const user = getCurrentUser();
  if (!user || !user.email) {
    return null;
  }

  const normalizedEmail = user.email.trim().toLowerCase();
  const allowedEmail = ADMIN_ALLOWED_EMAIL.trim().toLowerCase();

  return normalizedEmail === allowedEmail ? user : null;
}

function setAdminView(view) {
  const login = document.getElementById('adminLogin');
  const orders = document.getElementById('adminOrders');
  const clients = document.getElementById('adminClients');
  const payments = document.getElementById('adminPayments');

  if (!login || !orders || !clients || !payments) {
    return;
  }

  login.style.display = view === 'login' ? 'block' : 'none';
  orders.style.display = view === 'orders' ? 'block' : 'none';
  clients.style.display = view === 'clients' ? 'block' : 'none';
  payments.style.display = view === 'payments' ? 'block' : 'none';
}

function showAdminSection(section) {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao expirada.');
    logoutAdmin();
    closeAdmin();
    return;
  }

  setAdminView(section);

  if (section === 'orders') {
    renderOrders();
    return;
  }

  if (section === 'clients') {
    renderClientsList(clientManager.getClientsByRecent());
    return;
  }

  if (section === 'payments') {
    renderPaymentLinksAdmin();
  }
}

function openAdmin() {
  if (!getAuthorizedAdminUser()) {
    if (typeof openAuthOverlay === 'function') {
      openAuthOverlay('login');
    }
    showToast('Acesso ao painel indisponivel.');
    return;
  }

  document.getElementById('adminOverlay').classList.add('open');

  if (adminSecurity.isSessionValid()) {
    showAdminSection('orders');
    renderSecurityStatus();
    startSessionMonitor();
    adminSecurity.logActivity('admin_panel_opened', 'Painel acessado');
    return;
  }

  setAdminView('login');
  document.getElementById('adminPass').value = '';
  document.getElementById('adminPass').focus();
  adminSecurity.logActivity('admin_login_page_opened', 'Tela de login exibida');
}

function closeAdmin() {
  document.getElementById('adminOverlay').classList.remove('open');
  adminSecurity.logActivity('admin_panel_closed', 'Painel fechado');
}

async function loginAdmin() {
  if (!getAuthorizedAdminUser()) {
    showToast('Acesso ao painel indisponivel.');
    return;
  }

  const passwordInput = document.getElementById('adminPass');
  const password = passwordInput.value.trim();
  const loginBtn = getAdminLoginButton();

  if (!password) {
    showToast('Digite a senha.');
    return;
  }

  if (loginBtn) {
    loginBtn.disabled = true;
    loginBtn.style.opacity = '0.6';
    loginBtn.textContent = 'Verificando...';
  }

  try {
    currentAdminSession = await adminSecurity.loginAdmin(password);
    showAdminSection('orders');
    renderSecurityStatus();
    startSessionMonitor();
    showToast('Bem-vindo ao painel.');
  } catch (error) {
    showToast(error.message || 'Erro ao fazer login.');

    if (adminSecurity.checkIfLocked() && loginBtn) {
      const countdown = setInterval(() => {
        const remaining = Math.ceil(adminSecurity.getRemainingLockoutTime() / 1000);

        if (remaining <= 0) {
          clearInterval(countdown);
          loginBtn.textContent = 'Entrar';
          loginBtn.disabled = false;
          loginBtn.style.opacity = '1';
          return;
        }

        loginBtn.textContent = `Bloqueado por ${remaining}s`;
      }, 1000);
    }
  } finally {
    passwordInput.value = '';
    passwordInput.focus();

    if (loginBtn && !adminSecurity.checkIfLocked()) {
      loginBtn.disabled = false;
      loginBtn.style.opacity = '1';
      loginBtn.textContent = 'Entrar';
    }
  }
}

function logoutAdmin() {
  adminSecurity.endSession();
  currentAdminSession = null;

  if (sessionCheckInterval) {
    clearInterval(sessionCheckInterval);
    sessionCheckInterval = null;
  }

  setAdminView('login');
  document.getElementById('adminPass').value = '';
  showToast('Logout realizado com sucesso.');
  adminSecurity.logActivity('admin_logout', 'Admin desconectou');
}

function startSessionMonitor() {
  if (sessionCheckInterval) {
    clearInterval(sessionCheckInterval);
  }

  sessionCheckInterval = setInterval(() => {
    if (!adminSecurity.isSessionValid()) {
      showToast('Sessao expirada. Faca login novamente.');
      logoutAdmin();
      closeAdmin();
    }
  }, 15000);
}

function renderSecurityStatus() {
  try {
    const report = adminSecurity.getSecurityReport();
    let statusEl = document.getElementById('securityStatus');

    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.id = 'securityStatus';
      statusEl.style.cssText = [
        'background: rgba(22, 163, 74, 0.1);',
        'border: 1px solid rgba(22, 163, 74, 0.3);',
        'color: #4ade80;',
        'padding: 1rem;',
        'border-radius: 8px;',
        'margin-bottom: 1.5rem;',
        'font-size: 0.82rem;',
        "font-family: 'Space Mono', monospace;"
      ].join('');

      const adminPanel = document.querySelector('.admin-panel');
      adminPanel.insertBefore(statusEl, adminPanel.querySelector('#adminOrders'));
    }

    statusEl.innerHTML = `
      <div style="margin-bottom:0.5rem;"><strong>Status de seguranca</strong></div>
      <div>Sessao ativa</div>
      <div>Tentativas falhas: ${report.failedAttempts}</div>
      <div>Atividades suspeitas: ${report.suspiciousActivities}</div>
      <div style="font-size:0.75rem;color:var(--muted);margin-top:0.5rem;">Ultimo login: ${report.lastLogin}</div>
    `;
  } catch (error) {
    console.warn('Erro ao renderizar status:', error);
  }
}

function renderActivityLogs() {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao expirada.');
    return;
  }

  const logs = adminSecurity.getActivityLogs();
  let logsEl = document.getElementById('activityLogs');

  if (!logsEl) {
    logsEl = document.createElement('div');
    logsEl.id = 'activityLogs';
    logsEl.style.cssText = [
      'background: var(--surface);',
      'border: 1px solid var(--border);',
      'border-radius: 10px;',
      'padding: 1rem;',
      'margin-top: 2rem;',
      'max-height: 300px;',
      'overflow-y: auto;',
      'font-size: 0.75rem;',
      "font-family: 'Space Mono', monospace;"
    ].join('');

    document.getElementById('adminOrders').appendChild(logsEl);
  }

  if (!logs.length) {
    logsEl.innerHTML = '<div style="color:var(--muted);">Nenhuma atividade registrada.</div>';
    return;
  }

  logsEl.innerHTML = `
    <div style="color:var(--muted);margin-bottom:0.8rem;font-weight:700;">Logs de atividade</div>
    ${logs.slice(-20).reverse().map((log) => `
      <div style="border-bottom:1px solid var(--border);padding:0.5rem 0;color:#a0aec0;">
        <div style="color:var(--accent);">${log.timestamp}</div>
        <div>${log.action.replace(/_/g, ' ').toUpperCase()}</div>
        ${log.details ? `<div style="color:var(--muted);">${log.details}</div>` : ''}
      </div>
    `).join('')}
  `;
}

function renderOrdersSecure() {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao expirada. Faca login novamente.');
    logoutAdmin();
    closeAdmin();
    return;
  }

  renderOrders();
}

function exportLogs() {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao invalida.');
    return;
  }

  try {
    const csv = adminSecurity.exportActivityLogs();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-logs-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);

    showToast('Logs exportados.');
    adminSecurity.logActivity('logs_exported', 'Logs exportados em CSV');
  } catch (error) {
    showToast('Erro ao exportar logs.');
  }
}

function resetSecurityAttempts() {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao invalida.');
    return;
  }

  if (confirm('Resetar todas as tentativas falhas de login?')) {
    adminSecurity.clearFailedAttempts();
    showToast('Tentativas zeradas.');
    adminSecurity.logActivity('security_reset', 'Contador de tentativas resetado');
    renderSecurityStatus();
  }
}

function changeAdminPassword() {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao invalida.');
    return;
  }

  const currentPass = prompt('Digite a senha atual:');
  if (!currentPass) return;

  const newPass = prompt('Digite a nova senha (minimo 8 caracteres):');
  if (!newPass || newPass.length < 8) {
    showToast('A senha deve ter pelo menos 8 caracteres.');
    return;
  }

  const confirmPass = prompt('Confirme a nova senha:');
  if (newPass !== confirmPass) {
    showToast('As senhas nao correspondem.');
    return;
  }

  adminSecurity.logActivity('password_change_requested', 'Mudanca de senha solicitada');
  showToast('Solicitacao registrada. Falta integrar o backend.');
}

function renderPaymentLinksAdmin() {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao invalida.');
    return;
  }

  const container = document.getElementById('paymentLinksAdminList');
  if (!container || typeof PAYMENT_TIERS === 'undefined' || typeof getPaymentLinkConfigs !== 'function') {
    return;
  }

  const configs = getPaymentLinkConfigs();
  container.innerHTML = PAYMENT_TIERS.map((tier) => {
    const config = configs[tier.id] || {};
    return `
      <div class="order-card" style="margin-bottom:1rem;">
        <div class="order-header">
          <div>
            <div style="font-weight:700;color:var(--accent);margin-bottom:0.25rem;">${tier.label}</div>
            <div class="order-id">Atualizado: ${config.updatedAt || 'Ainda nao configurado'}</div>
          </div>
          <div style="font-family:'Space Mono',monospace;color:var(--accent2);font-weight:700;">${formatMoney(tier.payAmount)}</div>
        </div>
        <div class="form-group">
          <label class="form-label">Link de Pagamento</label>
          <input class="form-input" type="text" id="payment-link-${tier.id}" value="${config.paymentLink || ''}" placeholder="https://...">
        </div>
        <div class="form-group">
          <label class="form-label">QR Code (URL da imagem)</label>
          <input class="form-input" type="text" id="payment-qr-${tier.id}" value="${config.qrCodeImage || ''}" placeholder="https://...png">
        </div>
        <div class="form-group">
          <label class="form-label">Codigo PIX Copia e Cola</label>
          <textarea class="form-textarea" id="payment-code-${tier.id}" placeholder="Cole aqui o codigo PIX">${config.pixCode || ''}</textarea>
        </div>
        <button class="btn-primary" type="button" onclick="savePaymentTierConfig('${tier.id}')" style="margin-top:0;">Salvar esta faixa</button>
      </div>
    `;
  }).join('');
}

async function savePaymentTierConfig(tierId) {
  if (!adminSecurity.isSessionValid()) {
    showToast('Sessao invalida.');
    return;
  }

  const paymentLinkInput = document.getElementById(`payment-link-${tierId}`);
  const qrCodeInput = document.getElementById(`payment-qr-${tierId}`);
  const pixCodeInput = document.getElementById(`payment-code-${tierId}`);
  const paymentLink = paymentLinkInput ? paymentLinkInput.value.trim() : '';
  const qrCodeImage = qrCodeInput ? qrCodeInput.value.trim() : '';
  const pixCode = pixCodeInput ? pixCodeInput.value.trim() : '';
  const configs = getPaymentLinkConfigs();

  configs[tierId] = {
    paymentLink,
    qrCodeImage,
    pixCode,
    updatedAt: new Date().toLocaleString('pt-BR')
  };

  try {
    await savePaymentLinkConfigs(configs);
    adminSecurity.logActivity('payment_link_updated', `Faixa ${tierId} atualizada`);
    showToast('Faixa de pagamento salva.');
    renderPaymentLinksAdmin();
  } catch (error) {
    showToast(error.message || 'Erro ao salvar a faixa de pagamento.');
  }
}
