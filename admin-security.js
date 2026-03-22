/**
 * Sistema de seguranca do painel admin.
 */

class AdminSecuritySystem {
  constructor() {
    this.SESSION_KEY = 'admin_session_token';
    this.FAILED_ATTEMPTS_KEY = 'admin_failed_attempts';
    this.LOCKED_UNTIL_KEY = 'admin_locked_until';
    this.ACTIVITY_LOG_KEY = 'admin_activity_log';
    this.MAX_ATTEMPTS = 5;
    this.LOCKOUT_DURATION = 15 * 60 * 1000;
    this.SESSION_DURATION = 60 * 60 * 1000;
    this.INACTIVITY_TIMEOUT = 30 * 60 * 1000;
    this.PEPPER = 'vpc-admin-2025-br';

    this.initializeSecuritySystem();
  }

  initializeSecuritySystem() {
    this.cleanupExpiredData();
    this.validateCurrentSession();
    this.setupSecurityListeners();
    this.startInactivityMonitor();
  }

  async hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + this.PEPPER);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  generateSessionToken() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const sessionData = `${timestamp}-${random}-${this.PEPPER}`;
    return `${btoa(sessionData)}.${this.generateChecksum(sessionData)}`;
  }

  generateChecksum(data) {
    let hash = 0;
    for (let index = 0; index < data.length; index += 1) {
      const char = data.charCodeAt(index);
      hash = ((hash << 5) - hash) + char;
      hash &= hash;
    }
    return Math.abs(hash).toString(16);
  }

  validateSessionToken(token) {
    if (!token) return false;

    const separatorIndex = token.lastIndexOf('.');
    if (separatorIndex <= 0) return false;

    try {
      const encoded = token.slice(0, separatorIndex);
      const actualChecksum = token.slice(separatorIndex + 1);
      const decoded = atob(encoded);
      const expectedChecksum = this.generateChecksum(decoded);

      if (expectedChecksum !== actualChecksum) {
        return false;
      }

      const [timestamp] = decoded.split('-');
      const age = Date.now() - Number.parseInt(timestamp, 10);
      return Number.isFinite(age) && age >= 0 && age < this.SESSION_DURATION;
    } catch (error) {
      return false;
    }
  }

  async loginAdmin(enteredPassword) {
    if (this.checkIfLocked()) {
      const remaining = this.getRemainingLockoutTime();
      throw new Error(`Acesso bloqueado. Tente novamente em ${Math.ceil(remaining / 1000)} segundos.`);
    }

    const [correctHash, enteredHash] = await Promise.all([
      this.hashPassword('frezze)%)%'),
      this.hashPassword(enteredPassword)
    ]);

    if (enteredHash !== correctHash) {
      this.recordFailedAttempt();
      throw new Error('Senha incorreta.');
    }

    this.clearFailedAttempts();

    const token = this.generateSessionToken();
    const sessionData = {
      token,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      ipHash: this.hashIPAddress(),
      userAgent: navigator.userAgent
    };

    sessionStorage.setItem(this.SESSION_KEY, JSON.stringify(sessionData));
    this.logActivity('admin_login', 'Login bem-sucedido');
    return token;
  }

  isSessionValid() {
    try {
      const sessionData = sessionStorage.getItem(this.SESSION_KEY);
      if (!sessionData) return false;

      const session = JSON.parse(sessionData);

      if (!this.validateSessionToken(session.token)) {
        return false;
      }

      const inactiveTime = Date.now() - session.lastActivity;
      if (inactiveTime > this.INACTIVITY_TIMEOUT) {
        this.endSession();
        return false;
      }

      if (session.ipHash !== this.hashIPAddress()) {
        this.logActivity('suspicious_activity', 'Mudanca de identificacao do navegador detectada');
        this.endSession();
        return false;
      }

      session.lastActivity = Date.now();
      sessionStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
      return true;
    } catch (error) {
      console.warn('Sessao invalida:', error);
      return false;
    }
  }

  endSession() {
    sessionStorage.removeItem(this.SESSION_KEY);
  }

  hashIPAddress() {
    const source = `${navigator.userAgent}|${navigator.language || ''}|${window.screen.width}x${window.screen.height}`;
    let hash = 0;

    for (let index = 0; index < source.length; index += 1) {
      const char = source.charCodeAt(index);
      hash = ((hash << 5) - hash) + char;
      hash &= hash;
    }

    return Math.abs(hash).toString(16);
  }

  recordFailedAttempt() {
    let attempts = JSON.parse(localStorage.getItem(this.FAILED_ATTEMPTS_KEY) || '[]');
    attempts.push(Date.now());
    attempts = attempts.filter((time) => Date.now() - time < 30 * 60 * 1000);

    localStorage.setItem(this.FAILED_ATTEMPTS_KEY, JSON.stringify(attempts));
    this.logActivity('failed_login_attempt', `Tentativa ${attempts.length}/${this.MAX_ATTEMPTS}`);

    if (attempts.length >= this.MAX_ATTEMPTS) {
      localStorage.setItem(this.LOCKED_UNTIL_KEY, String(Date.now() + this.LOCKOUT_DURATION));
      this.logActivity('account_locked', `Conta bloqueada por ${this.LOCKOUT_DURATION / 1000}s`);
    }
  }

  checkIfLocked() {
    const lockedUntil = localStorage.getItem(this.LOCKED_UNTIL_KEY);
    if (!lockedUntil) return false;

    const remainingTime = Number.parseInt(lockedUntil, 10) - Date.now();
    if (remainingTime <= 0) {
      localStorage.removeItem(this.LOCKED_UNTIL_KEY);
      return false;
    }

    return true;
  }

  getRemainingLockoutTime() {
    const lockedUntil = localStorage.getItem(this.LOCKED_UNTIL_KEY);
    if (!lockedUntil) return 0;
    return Math.max(0, Number.parseInt(lockedUntil, 10) - Date.now());
  }

  clearFailedAttempts() {
    localStorage.removeItem(this.FAILED_ATTEMPTS_KEY);
    localStorage.removeItem(this.LOCKED_UNTIL_KEY);
  }

  logActivity(action, details = '') {
    let logs = JSON.parse(localStorage.getItem(this.ACTIVITY_LOG_KEY) || '[]');
    logs.push({
      timestamp: new Date().toLocaleString('pt-BR'),
      action,
      details,
      url: window.location.href
    });

    logs = logs.slice(-100);
    localStorage.setItem(this.ACTIVITY_LOG_KEY, JSON.stringify(logs));
  }

  getActivityLogs() {
    return JSON.parse(localStorage.getItem(this.ACTIVITY_LOG_KEY) || '[]');
  }

  sanitizeInput(input) {
    const div = document.createElement('div');
    div.textContent = input;
    return div.innerHTML;
  }

  validateOrderData(orderData) {
    const sanitized = {};
    const allowedFields = ['id', 'product', 'brand', 'category', 'flavor', 'qty', 'status', 'date', 'client', 'total', 'obs', 'img'];

    for (const field of allowedFields) {
      if (field === 'client' && typeof orderData[field] === 'object') {
        sanitized[field] = {
          name: this.sanitizeInput(orderData[field].name || ''),
          phone: this.sanitizePhone(orderData[field].phone || ''),
          addr: this.sanitizeInput(orderData[field].addr || '')
        };
      } else if (typeof orderData[field] === 'string') {
        sanitized[field] = this.sanitizeInput(orderData[field]);
      } else {
        sanitized[field] = orderData[field];
      }
    }

    return sanitized;
  }

  sanitizePhone(phone) {
    return phone.replace(/[^\d()\s\-+]/g, '').substring(0, 20);
  }

  setupSecurityListeners() {
    window.addEventListener('storage', (event) => {
      if (event.key && event.key.includes('admin')) {
        this.logActivity('storage_change_detected', `Alteracao detectada em ${event.key}`);
      }
    });
  }

  startInactivityMonitor() {
    const touchSession = () => {
      const sessionData = sessionStorage.getItem(this.SESSION_KEY);
      if (!sessionData) return;

      try {
        const session = JSON.parse(sessionData);
        session.lastActivity = Date.now();
        sessionStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
      } catch (error) {
        console.warn('Erro ao atualizar atividade da sessao:', error);
      }
    };

    ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach((eventName) => {
      document.addEventListener(eventName, touchSession, { passive: true });
    });
  }

  validateCurrentSession() {
    if (this.isSessionValid()) {
      console.log('Sessao valida');
    }
  }

  cleanupExpiredData() {
    let attempts = JSON.parse(localStorage.getItem(this.FAILED_ATTEMPTS_KEY) || '[]');
    attempts = attempts.filter((time) => Date.now() - time < 30 * 60 * 1000);
    localStorage.setItem(this.FAILED_ATTEMPTS_KEY, JSON.stringify(attempts));

    const lockedUntil = localStorage.getItem(this.LOCKED_UNTIL_KEY);
    if (lockedUntil && Date.now() > Number.parseInt(lockedUntil, 10)) {
      localStorage.removeItem(this.LOCKED_UNTIL_KEY);
    }
  }

  exportActivityLogs() {
    if (!this.isSessionValid()) {
      throw new Error('Sessao invalida');
    }

    const logs = this.getActivityLogs();
    return [
      'Timestamp,Acao,Detalhes,URL',
      ...logs.map((log) => `"${log.timestamp}","${log.action}","${log.details}","${log.url}"`)
    ].join('\n');
  }

  getSecurityReport() {
    if (!this.isSessionValid()) {
      throw new Error('Sessao invalida');
    }

    const logs = this.getActivityLogs();
    return {
      totalActivities: logs.length,
      failedAttempts: JSON.parse(localStorage.getItem(this.FAILED_ATTEMPTS_KEY) || '[]').length,
      isLocked: this.checkIfLocked(),
      remainingLockoutTime: this.getRemainingLockoutTime(),
      suspiciousActivities: logs.filter((log) => log.action.includes('suspicious')).length,
      lastLogin: [...logs].reverse().find((log) => log.action === 'admin_login')?.timestamp || 'Nunca',
      recentActivities: logs.slice(-20)
    };
  }
}

const adminSecurity = new AdminSecuritySystem();
