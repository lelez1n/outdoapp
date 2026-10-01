# Lastlink: Desafio e Combo — 01/10/2026

Correção aplicada no Supabase de produção. Não depende de publicação do frontend.
Nenhuma alteração no pixel, API de Conversões, checkout, preços ou fluxo de login.

## Payload observado

Compra aprovada real recebida em 01/10/2026. Não foi efetuada uma nova compra pelo agente.
Campos confirmados diretamente nos logs, sem armazenar dados pessoais neste relatório:

- evento: `Event = Purchase_Order_Confirmed`, `IsTest = false`;
- e-mail: `Data.Buyer.Email`, normalizado com `lower(trim(...))`;
- transação: `Data.Purchase.PaymentId`;
- itens comprados: `Data.Products[].Id`;
- oferta: `Data.Offer.Id`, independente dos IDs dos produtos;
- pagamento: `Data.Purchase.Payment.PaymentMethod` e `Data.Purchase.PaymentDate`.

| Produto | ID observado | Permissões |
| --- | --- | --- |
| Outdo App | 736c7b94-2715-46c5-84d0-2f712af9d206 | app |
| Controle + IA Financeira | e0d01a18-4c93-47a3-a299-d0459e46a600 | finance_ai |
| Desafio Outdo | f2cc9b33-7b46-4925-a89d-583067db8c91 | challenge |
| Combo | a12b77c3-b335-4613-a407-a8b409db1894 | finance_ai + challenge |

## Implementação

Mantido o pipeline `/api/webhooks/lastlink` → `process_lastlink_webhook` →
`purchase_entitlements` → `recompute_customer_access` → `customer_access` →
`current_entitlements()` → `useAccessState()`.

`lastlink_products.additional_entitlements` permite ao Combo conceder o segundo módulo.
Produtos individuais mantêm seu mapeamento. Ofertas diferentes funcionam quando
enviam os mesmos IDs de produtos, inclusive no back redirect.

A chave de `purchase_entitlements` agora inclui `product_id`, além de e-mail,
módulo e transação. Portanto, Combo + bump individual guardam fontes de acesso
independentes e o reembolso de um não apaga a permissão válida concedida pelo outro.

A revogação exige referência de transação. Quando o evento informa produtos,
remove apenas suas permissões naquela transação; sem produtos, remove apenas
as permissões da transação identificada. Sem referência de transação, nenhuma
permissão é removida: o evento registra `purchase_reference_missing` para análise.
Nunca revoga indiscriminadamente todas as compras daquele e-mail.

Somente `Purchase_Order_Confirmed` e `Recurrent_Payment` concedem acesso.
Outros tipos de evento não concedem; `IsTest=true` nunca concede.
Reembolso/chargeback deixam uma permissão revogada como registro, impedindo
que uma confirmação atrasada da mesma transação reative o acesso.
Eventos do mesmo cliente são serializados para proteger o cálculo consolidado.

Idempotência: ID do evento + produtos ordenados + tipo do evento. Reenvios
idênticos ou com produtos reordenados são ignorados; eventos separados por
produto com o mesmo ID são aceitos. Retries das chaves da migration anterior
também são reconhecidos.

A migration recupera as duas permissões do Combo de compras aprovadas já
recebidas, sem sobrescrever registros revogados e sem repetir compras.

## Verificação

18 testes SQL passaram antes e depois da aplicação em produção, usando o arquivo
`supabase/tests/lastlink_combo.sql` dentro de `BEGIN ... ROLLBACK`.
O hash de autenticação usado pelo teste só existiu naquela transação isolada;
o segredo de produção não foi lido, exposto ou alterado persistentemente.
Nenhuma conta de teste foi criada. Nenhuma permissão ou log de teste permaneceu.

Passaram: segredo inválido, principal + Desafio, principal + Combo, Combo +
individual, repetição/reordenação, reembolso parcial, normalização de e-mail,
oferta diferente, Pix pendente/expirado, Pix aprovado, chargeback, aprovação
atrasada, reembolso antes da aprovação, eventos separados com mesmo ID,
compra antes de conta, consulta de permissões por e-mail autenticado, reembolso
sem transação e logs processados.

Os casos pendente/expirado e oferta diferente foram simulados no processador.
Isso não equivale a uma compra real efetuada em cada checkout. Os nomes dos
eventos pendente/expirado do teste são fixtures: a segurança depende da lista
explícita dos eventos aprovados, e não desses nomes simulados.

O bloqueio do Desafio, CTA de R$9,90, RLS e revalidação de acesso ao recuperar
foco/visibilidade foram conferidos no código existente e nas políticas de produção;
não foi realizado um novo teste visual com uma conta logada.

## Checklist de compra ponta a ponta

Use e-mails próprios de teste. Não teste reembolso em compras de clientes.

| Cenário | Procedimento | Resultado esperado |
| --- | --- | --- |
| Principal + Desafio | Comprar e aguardar aprovação | app e challenge ativos; Financeiro não é liberado sem compra |
| Principal + Combo | Comprar e aguardar aprovação | app, finance_ai e challenge ativos |
| Combo + individual | Comprar ambos; reembolsar só o Combo | módulo comprado individualmente permanece; demais fontes válidas permanecem |
| Back redirect | Comprar pela oferta de retorno com os bumps | mesmos acessos, desde que Products contenha os mesmos IDs acima |
| Pix aprovado | Gerar Pix, conferir bloqueio antes de pagar, pagar | bloqueado enquanto pendente; libera ao evento aprovado |
| Pix expirado | Gerar Pix sem pagar e aguardar expiração | nenhum novo acesso |
| Reembolso/chargeback | Reembolsar só o Desafio ou Combo | remove apenas fontes daquele produto/transação; Outdo principal permanece quando não reembolsado |
| Antes do cadastro | Comprar sem conta, depois usar o mesmo e-mail no fluxo atual | permissões já existem e são consultadas no primeiro login |
| Webhook repetido | Reenviar a mesma notificação | duplicate=true, sem novas permissões |

Ainda falta confirmar no painel os IDs das ofertas de back redirect e realizar
uma compra real por cada caminho. Login no painel não foi concluído nesta sessão;
nenhuma configuração de oferta ou webhook da Lastlink foi modificada.

## Arquivos

- `supabase/migrations/20261001144949_lastlink_combo_transaction_entitlements.sql`
- `supabase/tests/lastlink_combo.sql`
- `docs/LASTLINK_COMBO_TESTS.md`
