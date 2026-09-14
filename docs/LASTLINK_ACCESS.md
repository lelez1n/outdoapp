# Outdo — acesso por compra da LastLink

## Regra de acesso

O aplicativo só aceita conta cujo e-mail tenha uma compra válida do produto principal. O módulo `finance_ai` só é liberado quando esse mesmo comprador também tiver adquirido o produto usado como order bump de Controle Financeiro + IA Financeira, ou quando comprar esse módulo posteriormente dentro do app.

A fonte de verdade é sempre o servidor. Nunca usar `localStorage`, parâmetros de URL, esconder botão no front-end ou uma flag enviada pelo navegador para decidir acesso pago.

## Fluxo da compra

1. O cliente compra na LastLink e informa e-mail e telefone.
2. A LastLink envia `Purchase_Order_Confirmed` por webhook.
3. O servidor normaliza `Data.Buyer.Email` com `trim().toLowerCase()`.
4. O servidor salva o evento de forma idempotente usando o `Id` único do webhook.
5. O servidor percorre `Data.Products`.
6. Se houver `LASTLINK_MAIN_PRODUCT_ID`, libera `app = active`.
7. Se houver `LASTLINK_FINANCE_AI_PRODUCT_ID`, libera também `finance_ai = active`.
8. O usuário nunca escolhe esses acessos no navegador. Eles vêm apenas do banco.

## Fluxo do login

A experiência visual de `/acesso` é simples e inspirada no fluxo de login por e-mail usado como referência, mas com identidade Outdo.

### Primeiro acesso

1. Usuário informa o mesmo e-mail usado no checkout.
2. Servidor verifica se existe `app = active` para o e-mail.
3. Se não existir, a criação da conta é recusada.
4. Se existir e ainda não houver conta de autenticação, o usuário pode definir sua senha.
5. A senha é armazenada somente pelo provedor de autenticação.
6. Depois da sessão criada, o servidor devolve os entitlements atuais do usuário.

### Acessos seguintes

1. E-mail + senha autenticam a conta.
2. Após autenticar, o app consulta os entitlements no servidor.
3. Sem `app = active`, nenhuma rota privada deve carregar.
4. Com `app = active` e sem `finance_ai`, o usuário entra no restante do Outdo, mas Finanças permanece bloqueado.
5. Com `finance_ai = active`, o módulo de Controle Financeiro + IA Financeira é liberado integralmente.

## Finanças como order bump e compra avulsa

O order bump e a compra avulsa dentro do aplicativo devem conceder o mesmo entitlement: `finance_ai`.

Para quem não comprou o order bump:

- o menu pode mostrar Finanças como módulo bloqueado;
- ao tocar, abre uma tela de apresentação/upgrade com preço e CTA para o checkout avulso;
- o usuário nunca recebe os componentes, dados ou endpoints premium apenas porque a interface está escondida;
- depois da compra, o webhook libera `finance_ai` automaticamente para o mesmo e-mail.

Para quem já comprou o order bump, o módulo abre normalmente sem CTA de compra.

## Identificação do order bump

A documentação pública atual da LastLink envia os produtos adquiridos em `Data.Products` com `Id`, `Name` e, quando aplicável, `Price`. Não há um campo público documentado `IsOrderBump`. Por isso, a decisão deve ser feita pelo ID do produto que representa o order bump, nunca pelo nome, preço ou posição no array.

## Revogação

Eventos que removem ou invalidam acesso precisam atualizar os entitlements no servidor. Em especial:

- `Payment_Refund`
- `Payment_Chargeback`
- `Product_access_ended` / `Product_Access_Ended`
- eventos de cancelamento/expiração quando aplicáveis ao modelo de cobrança

A revogação precisa impedir novas sessões e também ser verificada nas sessões já existentes quando o app consultar os entitlements.

## Segurança do webhook

A documentação pública da LastLink consultada não documenta uma assinatura criptográfica obrigatória para o webhook genérico. Portanto, o endpoint não deve ficar em uma URL previsível sem proteção adicional.

Regras mínimas:

- usar uma URL de webhook com segredo aleatório de alta entropia no caminho ou token de integração armazenado apenas no servidor;
- rejeitar chamadas que não apresentem esse segredo;
- nunca expor esse segredo no bundle do front-end;
- tratar `IsTest = true` separadamente e jamais conceder acesso de produção por evento de teste;
- usar `Id` do evento como chave única para evitar duplicidade/replay;
- armazenar o payload bruto para auditoria;
- aplicar rate limit no endpoint;
- registrar falhas e alterações de entitlement;
- retornar resposta rápida ao webhook e fazer operações pesadas de forma segura/idempotente.

## Tabelas sugeridas

### purchasers

- `id`
- `email_normalized` unique
- `buyer_name`
- `phone`
- `lastlink_buyer_id`
- `created_at`
- `updated_at`

### purchases

- `id`
- `lastlink_event_id` unique
- `payment_id`
- `email_normalized`
- `event`
- `is_test`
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

## RLS / autorização

- usuário autenticado pode ler somente o próprio perfil e seus próprios dados;
- cliente nunca pode inserir ou alterar `entitlements`;
- somente backend/service role processa compras e permissões;
- módulo financeiro exige `finance_ai = active` também no servidor, não só no componente visual;
- qualquer endpoint de IA financeira deve validar sessão + entitlement antes de consumir IA/créditos.

## Variáveis pendentes

Preencher antes de ativar o bloqueio real:

- `LASTLINK_MAIN_PRODUCT_ID=`
- `LASTLINK_FINANCE_AI_PRODUCT_ID=`
- `FINANCE_AI_STANDALONE_CHECKOUT_URL=`
- `LASTLINK_WEBHOOK_SECRET=`

## Estado atual

A rota `/acesso` já possui a experiência visual de primeiro acesso/login e deixa explícito que o e-mail precisa ser o mesmo da compra. O bloqueio real do aplicativo e do módulo financeiro ainda não deve ser considerado ativo enquanto banco, autenticação, webhook e IDs dos produtos não estiverem configurados. Isso é intencional: uma proteção só no navegador daria falsa sensação de segurança.
