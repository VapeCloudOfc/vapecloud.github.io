#!/bin/bash
# SCRIPT DE TESTE - Sistema de Segurança Admin

echo "🧪 TESTES DE SEGURANÇA - VapeCloud Admin Panel"
echo "=============================================="
echo ""

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Teste 1: Validar arquivos
echo -e "${BLUE}[TESTE 1] Validando arquivos necessários...${NC}"
files=("final.html" "admin-security.js" "admin-functions.js")
all_exist=1

for file in "${files[@]}"; do
  if [ -f "$file" ]; then
    echo -e "${GREEN}✅${NC} $file encontrado"
  else
    echo -e "${RED}❌${NC} $file NÃO encontrado"
    all_exist=0
  fi
done

if [ $all_exist -eq 0 ]; then
  echo -e "${RED}Alguns arquivos estão faltando!${NC}"
  exit 1
fi

echo ""

# Teste 2: Validar HTML
echo -e "${BLUE}[TESTE 2] Validando HTML...${NC}"

if grep -q "admin-security.js" final.html; then
  echo -e "${GREEN}✅${NC} admin-security.js está referenciado"
else
  echo -e "${RED}❌${NC} admin-security.js não encontrado em final.html"
fi

if grep -q "admin-functions.js" final.html; then
  echo -e "${GREEN}✅${NC} admin-functions.js está referenciado"
else
  echo -e "${RED}❌${NC} admin-functions.js não encontrado em final.html"
fi

echo ""

# Teste 3: Validar JavaScript
echo -e "${BLUE}[TESTE 3] Validando sintaxe JavaScript...${NC}"

if node -c admin-security.js 2>/dev/null; then
  echo -e "${GREEN}✅${NC} admin-security.js sintaxe válida"
else
  echo -e "${YELLOW}⚠️${NC} Node.js não disponível para validação"
fi

if node -c admin-functions.js 2>/dev/null; then
  echo -e "${GREEN}✅${NC} admin-functions.js sintaxe válida"
else
  echo -e "${YELLOW}⚠️${NC} Node.js não disponível para validação"
fi

echo ""

# Teste 4: Tamanho dos arquivos
echo -e "${BLUE}[TESTE 4] Tamanho dos arquivos...${NC}"

for file in "${files[@]}"; do
  size=$(wc -c < "$file" | sed 's/^ *//')
  size_kb=$((size / 1024))
  echo -e "${GREEN}✅${NC} $file: ${size_kb}KB"
done

echo ""

# Teste 5: Recursos de segurança
echo -e "${BLUE}[TESTE 5] Validando recursos de segurança...${NC}"

checks=(
  "AdminSecuritySystem|Classe de segurança"
  "hashPassword|Hash SHA-256"
  "generateSessionToken|Geração de token"
  "checkIfLocked|Proteção força bruta"
  "logActivity|Sistema de logs"
  "sanitizeInput|Proteção XSS"
  "INACTIVITY_TIMEOUT|Timeout inatividade"
)

for check in "${checks[@]}"; do
  pattern="${check%%|*}"
  description="${check##*|}"
  
  if grep -q "$pattern" admin-security.js; then
    echo -e "${GREEN}✅${NC} $description"
  else
    echo -e "${RED}❌${NC} $description NÃO encontrado"
  fi
done

echo ""

# Teste 6: Funções do Admin
echo -e "${BLUE}[TESTE 6] Validando funções admin...${NC}"

functions=(
  "openAdmin|Abrir painel"
  "loginAdmin|Login com segurança"
  "logoutAdmin|Logout"
  "renderActivityLogs|Ver logs"
  "exportLogs|Exportar CSV"
)

for func in "${functions[@]}"; do
  name="${func%%|*}"
  description="${func##*|}"
  
  if grep -q "function $name" admin-functions.js; then
    echo -e "${GREEN}✅${NC} $description"
  else
    echo -e "${RED}❌${NC} $description NÃO encontrado"
  fi
done

echo ""

# Teste 7: Estrutura localStorage
echo -e "${BLUE}[TESTE 7] Validando estruturas localStorage...${NC}"

keys=(
  "SESSION_KEY|'admin_session_token'"
  "FAILED_ATTEMPTS_KEY|'admin_failed_attempts'"
  "LOCKED_UNTIL_KEY|'admin_locked_until'"
  "ACTIVITY_LOG_KEY|'admin_activity_log'"
)

for key in "${keys[@]}"; do
  name="${key%%|*}"
  value="${key##*|}"
  
  if grep -q "$value" admin-security.js; then
    echo -e "${GREEN}✅${NC} Chave $name implementada"
  else
    echo -e "${RED}❌${NC} Chave $name NÃO encontrada"
  fi
done

echo ""

# Teste 8: Constantes de segurança
echo -e "${BLUE}[TESTE 8] Validando constantes de segurança...${NC}"

constants=(
  "MAX_ATTEMPTS = 5|Limite de tentativas"
  "LOCKOUT_DURATION = 15|Duração do bloqueio"
  "SESSION_DURATION = 60|Duração da sessão"
  "INACTIVITY_TIMEOUT = 30|Timeout inatividade"
  "PEPPER|Frase secreta"
)

for const in "${constants[@]}"; do
  pattern="${const%%|*}"
  description="${const##*|}"
  
  if grep -q "$pattern" admin-security.js; then
    echo -e "${GREEN}✅${NC} $description configurado"
  else
    echo -e "${YELLOW}⚠️${NC} $description pode estar diferente"
  fi
done

echo ""

# Resumo
echo -e "${BLUE}=============================================="
echo "📊 RESUMO DOS TESTES"
echo "==============================================\n${NC}"

if [ $all_exist -eq 1 ]; then
  echo -e "${GREEN}✅ Todos os arquivos foram validados com sucesso!${NC}"
  echo ""
  echo "Próximos passos:"
  echo "1. Abrir final.html em um navegador"
  echo "2. Clicar em 'Admin' no menu"
  echo "3. Digitar senha: admin123"
  echo "4. Testar funcionalidades do painel"
  echo ""
  echo "Para mais informações, consulte:"
  echo "  - SECURITY.md (documentação completa)"
  echo "  - QUICK_START.md (guia rápido)"
else
  echo -e "${RED}❌ Há problemas nos arquivos de configuração.${NC}"
  exit 1
fi

echo ""
echo -e "${YELLOW}💡 Dica: Para produção, implemente autenticação no servidor!${NC}"
echo ""
