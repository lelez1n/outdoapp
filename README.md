# Outdo App

IMAGENS DO APP REFERÊCIA ENVIADAS! PODE FAZER IGUAL, PRESTANDO ATENÇÃO NAS ABAS.

Este é um projeto separado do quiz/VSL (Projeto 1). Não depende dele tecnicamente, mas precisa manter a mesma identidade visual e o mesmo tom de marca.

Contexto do projeto

Outdo é um PWA (progressive web app, instalado via "adicionar à tela inicial", sem loja de app) de disciplina/desenvolvimento pessoal. Tese central: "Disciplina não é motivação. É sistema." O app cobre múltiplas áreas da vida (hábitos, tarefas, metas, finanças, treino/dieta) com um tom direto, sem enfeite, quase provocador — o app cobra o usuário, não é fofo nem condescendente.

Visual: mobile-first, fundo preto/escuro por padrão (com opção de outros temas de cor selecionáveis no perfil), tipografia bold, minimalista, sem excesso de elementos decorativos. Navegação por barra inferior fixa com ícones.

Estrutura de navegação (barra inferior fixa)

7 abas: Hábitos · Tarefas · Metas · Mapa · Finanças · Treinos · Perfil

1. Hábitos (tela inicial)

Círculo grande centralizado mostrando streak atual em dias ("X DIAS")

Frase do dia em tom provocador/irônico abaixo do círculo (rotativa, tom "sem desculpa")

Toggle "Hoje" / "Semana"

Visão semanal: dias da semana em tira horizontal, navegável (setas laterais), mostrando data e status de hábitos por dia

Lista de hábitos do dia com checkbox, ícone/emoji e nome (ex: Treinar, Estudar, Beber água, Ler, Arrumar o quarto)

Bloco "Desempenho": gráfico de linha simples mostrando performance na semana (seg a dom)

Regra visível: se faltar 1 hábito no dia, a sequência não avança (zera) — deixar essa regra clara na UI

2. Tarefas

Tarefas com prazo, não contam para o streak (deixar essa distinção explícita na UI)

Toggle "Hoje" / "Semana"

Estado vazio: mensagem curta + botão "+ Adicionar tarefa"

Botão de arquivar tarefas concluídas

3. Metas

Abas "Ativas" / "Arquivadas"

Cada meta tem alvo, prazo e progresso visual

Estado vazio: frase motivacional curta (tom "cada avanço é prova de compromisso") + botão "+ Criar primeira meta"

Metas podem ser de qualquer natureza (financeira, física, material, emocional) — não restringir o tipo

4. Mapa

Fluxo de configuração inicial: "O que você quer desenvolver neste momento?" com seleção múltipla de áreas da vida (Saúde, Finanças, Trabalho, Estudos, Disciplina, Relacionamentos, Desenvolvimento pessoal, + opção de adicionar área customizada)

Depois de configurado, mostra um mapa/visualização central "Minha evolução" com as áreas escolhidas, permitindo navegar para metas e ações dentro de cada área

Breadcrumb no topo: Áreas → Metas → Ações

5. Finanças

Cards no topo: Entrou / Saiu / Saldo livre (mês corrente, navegável por mês com setas)

Linha de resumo: saldo total e valor reservado em metas

Botões rápidos: "− Gasto", "+ Receita", "Meta"

Bloco "Chat IA": chips de sugestão rápida (ex: "Resumo do mês", "Onde posso economizar?", "Registrar gasto de R$ X em [categoria]") + campo de texto livre para perguntar sobre as finanças

Lista de movimentações do mês, mais recente primeiro

Estado vazio quando não há movimentação: "Nenhuma movimentação neste mês"

6. Treinos

Duas sub-abas: Treino e Dieta

Treino:

Lista de treinos nomeados (Treino A, B, C, D, E — editável), cada um com botão "Iniciar Treino" e edição de exercícios

Botão "Compartilhar" para exportar/compartilhar a rotina

Dieta:

Navegação por dia da semana

Refeições do dia (café da manhã, almoço, lanche, jantar) com opção de copiar do dia anterior ou adicionar refeição, registrando proteína/carboidrato/gordura por refeição

Total do dia somando os macros + calorias estimadas

Calculadora de "Gasto diário estimado": sexo, idade, altura, peso, nível de atividade → calcula Basal (BMR) e Gasto diário (TDEE), com aviso de que é estimativa

7. Recompensas (diferencial da marca Outdo)

Loja de recompensas digitais desbloqueadas por marcos de streak/consistência

Estrutura em tiers progressivos (ex: Starter → Committed → Milestone → Elite), cada tier com itens/recompensas visuais diferentes

Mostrar claramente o que falta para desbloquear o próximo tier

8. Perfil

Avatar (com opção de foto), nome de usuário editável

Linha de emojis/badges de conquista selecionáveis como identidade visual

Menu: Conta, Telas, Conquistas, Pacote de Wallpapers, Como instalar o app (instruções de PWA), Comunidade WhatsApp, Tema (seletor de paletas de cor), Diário, Tutorial, Perguntas frequentes, Contato, Notificações (toggle + instruções de ativação passo a passo para Android/Chrome), Atualizar app, Sair

Rodapé com número da versão

Diretrizes gerais

PWA instalável, sem dependência de loja de aplicativos

Fundo escuro por padrão; permitir troca de tema em Perfil (branco, escuro, degradês de cor)

Tom de voz consistente em toda a UI: direto, sem condescendência, frases curtas tipo "comando", nunca fofo

Estados vazios sempre acompanhados de uma frase no tom da marca, nunca genéricos tipo "sem dados"

Todas as telas mobile-first, mas funcionais também em desktop (mockup usado na venda mostra celular + notebook lado a lado)

Mesma identidade visual do Projeto 1 (quiz/VSL): nome Outdo, tese "Disciplina não é motivação. É sistema."

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://outdoapp.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d46a0945-c4c9-4497-ba89-78b785eb075e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
