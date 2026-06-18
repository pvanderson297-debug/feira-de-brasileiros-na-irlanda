# Feira Online de Brasileiros

App com:
- Administrador, vendedor e cliente
- Produtos com foto
- Plano grátis com 5 postagens
- Premium por 6,99 €/mês com aprovação por transferência
- Chat cliente-vendedor
- Pedido pelo WhatsApp com mensagem pronta
- Servidor local/API e banco em `db.json`

## Rodar localmente

```bash
npm start
```

Depois abra:

```text
http://127.0.0.1:4173/
```

## Publicar online agora

Use uma hospedagem Node.js como Render, Railway, Fly.io ou VPS.

Configuração:

```text
Build command: npm install
Start command: npm start
Porta: usar a variável PORT da hospedagem
```

Se a hospedagem permitir disco persistente, configure:

```text
DATA_DIR=/caminho/do/disco
```

Sem disco persistente, o app funciona, mas os dados podem sumir quando o servidor reiniciar.

## WhatsApp

Hoje o app usa botão "Pedir pelo WhatsApp", abrindo mensagem pronta.

Para WhatsApp automático depois:
- Criar Meta Business
- Ativar WhatsApp Business Platform
- Criar webhook apontando para:

```text
POST /api/whatsapp/webhook
```

## Login/API preparada

Rotas existentes:

```text
GET  /api/health
GET  /api/db
POST /api/db
POST /api/login
POST /api/whatsapp/webhook
```

O próximo passo técnico é trocar o seletor "Entrar como" por uma tela de login usando `/api/login`.
