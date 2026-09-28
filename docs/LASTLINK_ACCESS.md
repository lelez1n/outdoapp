# Outdo — acesso por compra da LastLink

## Regra de acesso

O aplicativo só aceita conta cujo e-mail tenha uma compra válida do produto principal. Os módulos `finance_ai` e `challenge` são liberados separadamente quando o comprador adquire o respectivo order bump ou checkout avulso.

A fonte de verdade para autorização dentro do Outdo é sempre o servidor. Nunca usar `localStorage`, parâmetros de URL, esconder botão no front-end ou uma flag enviada pelo navegador para decidir acesso pago.

## LastLink: como manter o acesso atualizado

A LastLink deve alimentar o nosso banco por webhook. A documentação pública atual lista `Purchase_Order_Confirmed` como **Compra Completa** e envia `Products`, `Buyer`, `Purchase` e outros objetos. `Products[].Id` é o campo que deve decidir quais entitlements foram comprados.

A LastLink também informa publicamente que sua API própria ainda está "em breve". Portanto, não é correto prometer hoje uma consulta direta à API da LastLink em todo login.

O desenho seguro é:

1. LastLink envia os eventos para nosso webhook privado.
2. Nosso servidor valida, normaliza e persiste o estado da compra.
3. Todo login e toda rota premium consultam o nosso banco no servidor.
4. Reembolso, chargeback, expiração e remoção de acesso atualizam o banco imediatamente por webhook.
5. Quando uma API oficial de consulta da LastLink estiver disponível, ela pode ser usada como reconciliação adicional periódica ou em casos de dúvida, sem substituir o webhook.

O navegador nunca consulta LastLink diretamente e nunca recebe segredos da integração.

## Fluxo da compra

1. O cliente compra na LastLink e informa e-mail e telefone.
2. A LastLink envia `Purchase_Order_Confirmed` por webhook quando a compra estiver completa.
3. O servidor normaliza `Data.Buyer.Email` com `trim().toLowerCase()`.
4. O servidor salva o evento de forma idempotente usando o `Id` único do webhook.
5. O servidor percorre `Data.Products`.
6. Se houver `LASTLINK_MAIN_PRODUCT_ID`, libera `app = active`.
7. Se houver o produto `Controle + IA Financeira`, libera também `finance_ai = active`.
8. Se houver o produto `Desafio Outdo` (produto Lastlink reaproveitado de “Raízes da Fé”), libera `challenge = active`.
8. O usuário nunca escolhe esses acessos no navegador. Eles vêm apenas do banco.

## Fluxo do login

### Primeiro acesso

1. Usuário informa o mesmo e-mail usado no checkout.
2. Servidor verifica se existe `app = active` para o e-mail.
3. Se não existir, a criação da conta é recusada.
4. Se existir e ainda não houver conta de autenticação, o usuário pode definir sua senha.
5. A senha é armazenada somente pelo provedor de autenticação, nunca pelo Outdo em texto puro.
6. O usuário autenticado é vinculado ao registro de compra correspondente.
7. Depois da sessão criada, o servidor devolve apenas os entitlements daquele usuário.

### Acessos seguintes

1. E-mail + senha autenticam a conta.
2. Após autenticar, o app consulta os entitlements no servidor.
3. Sem `app = active`, nenhuma rota privada deve carregar.
4. Com `app = active` e sem `finance_ai`, o usuário entra no restante do Outdo, mas Finanças permanece bloqueado.
5. Com `finance_ai = active`, o módulo de Controle Financeiro + IA Financeira é liberado integralmente.
6. A autorização deve ser revalidada em rotas e APIs sensíveis. Não basta validar uma vez no login.

## Produtos pagos separados

O order bump e a compra avulsa dentro do aplicativo devem conceder o mesmo entitlement: `finance_ai`.

Para quem não comprou o order bump:

- o menu pode mostrar Finanças como módulo bloqueado;
- ao tocar, abre uma tela de apresentação/upgrade com preço e CTA para o checkout avulso;
- o usuário nunca recebe dados ou endpoints premium apenas porque a interface está escondida;
- depois da compra, o webhook libera `finance_ai` automaticamente para o mesmo e-mail.

Para quem já comprou o order bump, o módulo abre normalmente sem CTA de compra.

O Desafio usa exatamente o mesmo fluxo com o entitlement `challenge`:

- produto Lastlink: `f2cc9b33-7b46-4925-a89d-583067db8c91`;
- checkout avulso: `https://lastlink.com/p/C5BC54C29/checkout-payment/`;
- o app revalida a compra ao abrir, recuperar foco, voltar à aba visível e entrar em `/desafio`;
- dados do desafio usam chaves `challenge*` em `user_kv` e têm uma política RLS restritiva que exige o entitlement.

## Identificação do order bump

A documentação pública atual da LastLink envia os produtos adquiridos em `Data.Products` com `Id`, `Name` e, quando aplicável, `Price`. Não há um campo público documentado `IsOrderBump`. Por isso, a decisão deve ser feita pelo ID do produto que representa o order bump, nunca pelo nome, preço ou posição no array.

## Revogação

Eventos que removem ou invalidam acesso precisam atualizar os entitlements no servidor. Em especial:

- `Payment_Refund`
- `Payment_Chargeback`
- `Product_access_ended` / `Product_Access_Ended`
- `Subscription_Canceled` e `Subscription_Expired` quando aplicáveis ao produto

A revogação precisa impedir novas sessões e também ser verificada nas sessões já existentes quando o app consultar os entitlements.

## Segurança do webhook

A documentação pública da LastLink consultada não documenta uma assinatura criptográfica obrigatória para o webhook genérico. Portanto, o endpoint precisa de proteção própria.

Regras mínimas:

- usar token/segredo de integração armazenado apenas no servidor;
- nunca expor esse segredo no bundle do front-end;
- tratar `IsTest = true` separadamente e jamais conceder acesso de produção por evento de teste;
- usar `Id` do evento como chave única para evitar duplicidade/replay;
- armazenar o payload bruto para auditoria;
- aplicar rate limit no endpoint;
- registrar falhas e alterações de entitlement;
- rejeitar payloads inválidos e produtos desconhecidos;
- retornar resposta rápida e processar tudo de forma idempotente.

## Isolamento dos dados de cada cliente

Cada tabela com dados pessoais do app deve ter `user_id` ligado ao usuário autenticado. Isso vale para hábitos, tarefas, metas, foco, sono, treinos, refeições, finanças, sugestões privadas e configurações.

Com Supabase/Postgres, ativar RLS em todas as tabelas do usuário com políticas equivalentes a:

- `SELECT`: `auth.uid() = user_id`
- `INSERT`: `auth.uid() = user_id`
- `UPDATE`: `auth.uid() = user_id`
- `DELETE`: `auth.uid() = user_id`

Regras adicionais:

- cliente nunca pode inserir ou alterar `entitlements`;
- compras e entitlements ficam acessíveis apenas ao backend/service role;
- fotos e arquivos pessoais ficam em bucket privado com caminho por `user_id` e URLs assinadas de curta duração;
- nenhuma consulta deve aceitar `user_id` arbitrário vindo do navegador como prova de identidade;
- logs não devem gravar senha, token de sessão, chave da OpenAI ou segredo da LastLink;
- APIs de IA devem exigir sessão válida e, quando premium, o entitlement correto antes de consumir créditos.

Com RLS correta, Leandro não consegue consultar registros de Lucas nem mesmo alterando manualmente uma requisição no navegador.

## Sessão e autenticação

- senha gerenciada pelo provedor de autenticação;
- cookies/tokens seguros e renovação de sessão pelo provedor;
- rate limit para tentativas de login e criação de conta;
- recuperação de senha por e-mail;
- sessão revogada quando o acesso principal for revogado;
- rotas privadas validadas no servidor, não apenas com redirect em React.

## IDs e checkouts configurados

- Outdo principal: `736c7b94-2715-46c5-84d0-2f712af9d206`
- Controle + IA Financeira: `e0d01a18-4c93-47a3-a299-d0459e46a600`
- Desafio Outdo (“Raízes da Fé”): `f2cc9b33-7b46-4925-a89d-583067db8c91`
- checkout avulso do Desafio: `https://lastlink.com/p/C5BC54C29/checkout-payment/`

O segredo do webhook continua armazenado apenas no servidor/banco e não deve ser documentado no repositório.

## Estado atual

O bloqueio real do aplicativo e dos módulos `finance_ai` e `challenge` está ativo. A fonte de verdade é `purchase_entitlements`, consolidada em `customer_access` pela função `recompute_customer_access`. O webhook aceita eventos com `Data.Products[]` e com `Data.Product`, é idempotente pela chave `Id` do evento + IDs dos produtos (um reenvio idêntico é ignorado; eventos separados por produto que reaproveitem o mesmo `Id` são processados) e limita revogações ao produto informado para proteger pedidos com order bump.
