/**
 * GERENCIADOR DE CLIENTES
 * Sistema de organização de dados de clientes
 * Acesso apenas para admin
 */

// ============================================
// ARMAZENAMENTO DE CLIENTES
// ============================================

class ClientManager {
  constructor() {
    this.storageKey = 'vapeClients';
    this.loadClients();
  }

  // Carregar clientes do localStorage
  loadClients() {
    try {
      const data = localStorage.getItem(this.storageKey);
      this.clients = data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Erro ao carregar clientes:', e);
      this.clients = [];
    }
  }

  // Salvar clientes no localStorage
  saveClients() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.clients));
  }

  // Adicionar novo cliente (chamado automaticamente quando faz pedido)
  addClient(clientData) {
    const existingClient = this.clients.find(c => c.phone === clientData.phone);
    
    if (!existingClient) {
      const newClient = {
        id: 'CLI-' + Date.now().toString().slice(-6),
        name: clientData.name,
        phone: clientData.phone,
        email: clientData.email,
        address: clientData.addr,
        city: clientData.city,
        state: clientData.state,
        cep: clientData.cep,
        orders: 1,
        totalSpent: clientData.totalAmount || 0,
        joinDate: new Date().toLocaleString('pt-BR'),
        lastOrder: new Date().toLocaleString('pt-BR'),
        notes: ''
      };
      
      this.clients.push(newClient);
      this.saveClients();
      return newClient;
    } else {
      // Atualizar cliente existente
      existingClient.orders += 1;
      existingClient.totalSpent += clientData.totalAmount || 0;
      existingClient.lastOrder = new Date().toLocaleString('pt-BR');
      this.saveClients();
      return existingClient;
    }
  }

  // Buscar cliente por telefone
  getClientByPhone(phone) {
    return this.clients.find(c => c.phone === phone);
  }

  // Buscar cliente por ID
  getClientById(id) {
    return this.clients.find(c => c.id === id);
  }

  // Buscar clientes por termo (nome, telefone, email)
  searchClients(term) {
    const lowerTerm = term.toLowerCase();
    return this.clients.filter(c => 
      c.name.toLowerCase().includes(lowerTerm) ||
      c.phone.includes(term) ||
      c.email.toLowerCase().includes(lowerTerm)
    );
  }

  // Obter clientes ordenados por último pedido
  getClientsByRecent() {
    return [...this.clients].sort((a, b) => 
      new Date(b.lastOrder) - new Date(a.lastOrder)
    );
  }

  // Obter clientes ordenados por total gasto
  getClientsBySpending() {
    return [...this.clients].sort((a, b) => b.totalSpent - a.totalSpent);
  }

  // Obter clientes ordenados por quantidade de pedidos
  getClientsByOrders() {
    return [...this.clients].sort((a, b) => b.orders - a.orders);
  }

  // Editar notas do cliente
  updateClientNotes(clientId, notes) {
    const client = this.getClientById(clientId);
    if (client) {
      client.notes = notes;
      this.saveClients();
      return true;
    }
    return false;
  }

  // Deletar cliente
  deleteClient(clientId) {
    const index = this.clients.findIndex(c => c.id === clientId);
    if (index > -1) {
      this.clients.splice(index, 1);
      this.saveClients();
      return true;
    }
    return false;
  }

  // Obter estatísticas
  getStats() {
    return {
      totalClients: this.clients.length,
      totalRevenue: this.clients.reduce((sum, c) => sum + c.totalSpent, 0),
      avgOrderValue: this.clients.length > 0 
        ? this.clients.reduce((sum, c) => sum + c.totalSpent, 0) / this.clients.length 
        : 0,
      totalOrders: this.clients.reduce((sum, c) => sum + c.orders, 0),
      topClient: this.getClientsBySpending()[0] || null
    };
  }

  // Exportar dados de clientes (CSV)
  exportToCSV() {
    if (this.clients.length === 0) {
      alert('Nenhum cliente para exportar');
      return;
    }

    let csv = 'ID,Nome,Telefone,Email,Cidade,Estado,CEP,Pedidos,Total Gasto,Data Cadastro,Último Pedido,Notas\n';
    
    this.clients.forEach(client => {
      csv += `"${client.id}","${client.name}","${client.phone}","${client.email}","${client.city}","${client.state}","${client.cep}",${client.orders},"R$ ${client.totalSpent.toFixed(2)}","${client.joinDate}","${client.lastOrder}","${client.notes}"\n`;
    });

    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv));
    element.setAttribute('download', `clientes_${new Date().toISOString().slice(0,10)}.csv`);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  }
}

// Instância global do gerenciador
const clientManager = new ClientManager();
