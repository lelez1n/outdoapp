# Outdo — acesso por compra da LastLink

## Objetivo

O aplicativo só deve aceitar contas cujo e-mail tenha uma compra válida do produto principal. O módulo `finance_ai` deve ser liberado apenas quando o comprador também tiver adquirido o produto usado como order bump de Controle Financeiro + IA Financeira.

## Fonte de verdade

A fonte de verdade deve ser um banco no servidor. Nunca usar `localStorage`, parâmetros de URL ou uma flag enviada pelo navegador para decidir acesso pago.

Fluxo recomendado:

1. LastLink confirma a compra.
2. LastLink envia `Purchase_Order_Confirmed` via webhook HTTP POST.
3. O endpoint normaliza `Data.Buyer.Email` e percorre `Data.Products`.
4. Se o array contiver o ID do produto principal, cria/atualiza o comprador com entitlement `app = active`.
5. Se o array também contiver o ID do produto do order bump, cria/atualiza `finance_ai = active`.
6. No primeiro acesso, o usuário informa exatamente o mesmo e-mail e cria a própria senha.
7. A autenticação só é concluída quando o e-mail possui `app = active`.
8. `Payment_Refund`, `Payment_Chargeback` e eventos de término de acesso revogam os entitlements correspondentes.

## Por que identificar o order bump pelo produto

A documentação atual da LastLink envia os produtos adquiridos em `Data.Products` com `Id`, `Name` e, quando aplicável, `Price`. Não existe um campo público documentado `IsOrderBump`. Portanto, o acesso premium deve ser decidido pelo ID do produto que representa o order bump, e não por nome, preço ou posição no array.

## Tabelas sugeridas

### purchasers

- `id`
- `email_normalized` unique
- `buyer_name`
- `lastlink_buyer_id`
- `created_at`
- `updated_at`

### purchases

- `id`
- `lastlink_event_id` unique
- `payment_id`
- `email_normalized`
- `event`
- `payload` jsonb
- `created_at`

### entitlements

- `id`
- `email_normalized`
- `feature` (`app`, `finance_ai`)
- `status` (`active`, `revoked`)
- `source_product_id`
- `source_payment_id`
- `updated_at`

## Segurança obrigatória

- Endpoint do webhook idempotente usando o `Id` único do evento.
- Nunca confiar em entitlement vindo do cliente.
- Senha armazenada apenas pelo provedor de autenticação, nunca em tabela própria em texto puro.
- E-mail sempre normalizado com `trim().toLowerCase()`.
- Reembolso e chargeback precisam remover acesso.
- O módulo financeiro deve consultar entitlement no servidor antes de carregar dados/IA.
- O checkout avulso do módulo financeiro pode reutilizar o mesmo produto do order bump ou uma oferta específica, desde que ambos concedam `finance_ai`.

## IDs pendentes

Preencher antes de ativar o bloqueio real:

- `LASTLINK_MAIN_PRODUCT_ID=`
- `LASTLINK_FINANCE_AI_PRODUCT_ID=`
- `FINANCE_AI_STANDALONE_CHECKOUT_URL=`

## Estado atual do front-end

A rota `/acesso` já representa a experiência de login/primeiro acesso, mas não bloqueia o aplicativo enquanto o backend e os IDs acima não estiverem configurados. Isso é proposital para não criar uma falsa camada de segurança no navegador.
