/**
 * CALCULADORA DE FRETE DINÂMICO
 * Calcula o frete baseado no CEP do cliente
 * Ponto de partida: Zona Sul de São Paulo (CEP 01310-100)
 */

// Configuração de frete por estado/região
const SHIPPING_COSTS = {
  // Mesmo estado (SP) - Zona Sul de SP como origem
  'SP': 15.00,
  
  // Estados vizinhos
  'RJ': 25.00,
  'MG': 35.00,
  'ES': 40.00,
  
  // Região Sudeste
  'RJ': 25.00,
  'ES': 40.00,
  
  // Região Sul
  'PR': 28.00,
  'SC': 32.00,
  'RS': 38.00,
  
  // Região Centro-Oeste
  'GO': 38.00,
  'DF': 40.00,
  'MS': 42.00,
  'MT': 45.00,
  
  // Região Nordeste
  'BA': 32.00,
  'CE': 42.00,
  'PE': 40.00,
  'RN': 42.00,
  'PB': 42.00,
  'AL': 40.00,
  'SE': 38.00,
  'MA': 45.00,
  'PI': 45.00,
  
  // Região Norte
  'AM': 55.00,
  'PA': 50.00,
  'RO': 52.00,
  'AC': 58.00,
  'RR': 60.00,
  'AP': 55.00,
  'TO': 48.00
};

/**
 * Valida CEP usando API ViaCEP
 * @param {string} cep - CEP sem formatação
 * @returns {Promise<{valid: boolean, state: string, message: string}>}
 */
async function validateCEP(cep) {
  try {
    // Remover formatação
    const cleanCep = cep.replace(/\D/g, '');
    
    if (cleanCep.length !== 8) {
      return { valid: false, state: null, message: '❌ CEP deve ter 8 dígitos' };
    }
    
    // Validar com ViaCEP
    const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
    const data = await response.json();
    
    if (data.erro) {
      return { valid: false, state: null, message: '❌ CEP não encontrado' };
    }
    
    // Extrair estado
    const state = data.uf;
    
    return { 
      valid: true, 
      state: state,
      city: data.localidade,
      address: data.logradouro,
      message: `✅ CEP validado - ${state}` 
    };
  } catch (error) {
    console.error('Erro ao validar CEP:', error);
    return { 
      valid: false, 
      state: null, 
      message: '⚠️ Erro ao validar CEP. Tente novamente.' 
    };
  }
}

/**
 * Calcula custo de frete baseado no estado
 * @param {string} state - Estado (UF) - ex: "SP", "RJ"
 * @param {number} weight - Peso em kg (opcional, padrão 0.5kg para pods)
 * @returns {number} Valor do frete em reais
 */
function calculateShippingFee(state, weight = 0.5) {
  // Se for SP, verificar se é zona sul de SP (frete reduzido)
  if (state === 'SP') {
    // Se houver CEP validado e for zona sul, retorna valor menor
    return SHIPPING_COSTS['SP'] || 15.00;
  }
  
  // Retornar custo do estado, ou custo padrão se não existir
  return SHIPPING_COSTS[state] || 50.00; // Padrão 50 reais para estados não configurados
}

/**
 * Calcula frete com base em CEP
 * @param {string} cep - CEP do cliente
 * @returns {Promise<{fee: number, state: string, valid: boolean, message: string}>}
 */
async function getShippingFeeByCEP(cep) {
  const validation = await validateCEP(cep);
  
  if (!validation.valid) {
    return {
      fee: 0,
      state: null,
      valid: false,
      message: validation.message
    };
  }
  
  const fee = calculateShippingFee(validation.state);
  
  return {
    fee: fee,
    state: validation.state,
    valid: true,
    message: `✅ Frete para ${validation.state}: R$ ${fee.toFixed(2).replace('.', ',')}`
  };
}

/**
 * Calcula frete local (São Paulo - Zona Sul)
 * Para uso offline ou quando CEP não pode ser validado
 * @returns {number} Valor fixo para zona sul de SP
 */
function getDefaultShippingFee() {
  return 15.00;
}

/**
 * Formata CEP durante digitação
 * @param {HTMLInputElement} input - Campo de input
 */
function formatCEP(input) {
  let value = input.value.replace(/\D/g, '');
  
  if (value.length > 5) {
    value = value.slice(0, 5) + '-' + value.slice(5, 8);
  }
  
  input.value = value;
}

/**
 * Atualiza o resumo de frete na tela
 * @param {number} fee - Valor do frete
 */
function updateShippingDisplay(fee) {
  const shippingElement = document.getElementById('shippingFee');
  if (shippingElement) {
    shippingElement.textContent = `R$ ${fee.toFixed(2).replace('.', ',')}`;
  }
  
  // Atualizar total também
  updateSummary();
}
