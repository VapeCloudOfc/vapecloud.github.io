# Gateway PIX Local

Esta versao do site usa uma gateway `PIX-only` feita no proprio projeto.

## O que ela faz

- cria cobrancas PIX locais
- gera codigo copia e cola
- salva cobrancas em `data/pix-charges.json`
- consulta status da cobranca
- permite confirmacao manual do PIX no painel/admin

## Endpoints

- `POST /api/pix/charges`
- `GET /api/pix/charges`
- `GET /api/pix/charges/:orderId`
- `POST /api/pix/charges/:orderId/confirm`

## Arquivos principais

- `server.js`
- `server.py`
- `pix-gateway.js`
- `final.html`
- `data/pix-charges.json`

## Observacao importante

Esta e uma `gateway propria de cobranca PIX`, mas a confirmacao ainda esta em modo local/manual.
Para confirmacao automatica real, o proximo passo e integrar webhook/API do banco ou PSP que voce escolher.
