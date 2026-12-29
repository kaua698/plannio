# Plannio

**Sua rotina, hora por hora.**

O Plannio é uma aplicação web para organizar o dia a dia. Você coloca o que vai fazer em cada horário, como acordar, ir para a faculdade e estudar. O site mostra o que fazer naquela hora, você marca o que fez e acompanha sua semana com uma ofensiva.

> **Status do projeto:** funcional, com contas, banco de dados e testes automatizados. Versão no ar: [planniopv.vercel.app](https://planniopv.vercel.app).

![Tela Hoje do Plannio](prints/plannio-hoje.webp)

| Semana | Progresso |
|---|---|
| ![Semana](prints/plannio-semana.webp) | ![Progresso](prints/plannio-progresso.webp) |

## Sumário

- [O problema](#o-problema)
- [A solução e proposta de valor](#a-solução-e-proposta-de-valor)
- [Escopo da primeira versão](#escopo-da-primeira-versão)
- [Histórias de usuário](#histórias-de-usuário)
- [Funcionalidades](#funcionalidades)
- [Requisitos do sistema](#requisitos-do-sistema)
- [Regras de negócio](#regras-de-negócio)
- [Fluxo principal: reorganizar o dia](#fluxo-principal-reorganizar-o-dia)
- [Tratamento de erros](#tratamento-de-erros)
- [Arquitetura e tecnologias](#arquitetura-e-tecnologias)
- [Desempenho](#desempenho)
- [Critérios de aceite](#critérios-de-aceite)
- [Definição de pronto](#definição-de-pronto)
- [Como executar](#como-executar)
- [Testes](#testes)
- [Limitações conhecidas](#limitações-conhecidas)
- [Roteiro](#roteiro)

## O problema

Quem tem aulas, trabalho, estudos e compromissos pessoais costuma guardar a rotina na cabeça ou em anotações soltas. Isso dificulta saber o que fazer em cada momento e perceber se a semana realmente está indo como planejado.

As agendas comuns registram compromissos, mas raramente mostram o dia inteiro como uma sequência simples de ações, permitem marcar o que foi feito ou incentivam a manter a constância. Quando algo atrasa, refazer o restante do dia à mão também dá trabalho, e é comum abandonar o plano.

## A solução e proposta de valor

**Proposta de valor:** o Plannio transforma o dia em uma lista clara de ações por horário e mostra, a cada momento, o que fazer agora.

| Princípio | Na prática |
|---|---|
| **O que fazer agora** | A tela principal mostra a atividade do momento, o tempo restante e o que vem depois |
| **Planejar é rápido** | Você escolhe o dia, preenche os horários e marca as ações que devem se repetir |
| **Registrar leva um clique** | Uma caixa de marcar registra o que foi feito |
| **Constância visível** | Uma ofensiva conta os dias cumpridos, e o progresso mostra como está indo a semana |
| **Você decide** | Quando algo atrasa, o site sugere novos horários, mas nada muda sem sua confirmação |

**Para quem é:** pessoas que querem organizar a rotina diária, especialmente quem concilia faculdade, estudos, trabalho, saúde e compromissos pessoais.

## Escopo da primeira versão

| Incluído | Fora desta versão |
|---|---|
| Cadastro, login, logout e exclusão da conta | Confirmação de e-mail e recuperação de senha |
| Tela Hoje com a atividade do momento e a rotina do dia | Login com Google ou redes sociais |
| Planejamento dia por dia, com preenchimento por horário | Aplicativo nativo para Android ou iOS |
| Ações que se repetem e ajustes em um único dia | Arrastar e soltar atividades |
| Marcar o que foi feito e registrar outros status | Lembretes de atividades por e-mail, push ou navegador |
| Etapas dentro de uma atividade | Detecção automática de atrasos |
| Visão semanal | Integração com outros calendários |
| Ofensiva e progresso da semana | Compartilhamento e recursos entre usuários |
| Categorias e metas semanais por categoria | Provas, entregas e notas |
| Cópia dos horários de um dia para outro | Inteligência artificial (as sugestões usam regras definidas) |
| Reorganização com até três sugestões e confirmação | Lembretes e notificações |
| Fechamento do dia, com energia e reflexão | Medalhas e ranking |
| Modo foco com cronômetro | Arrastar atividades pela semana |
| Estudos com revisão espaçada | Flashcards dentro do aplicativo |
| Ritual da manhã, sequências e revisão da semana | Sugestões geradas por inteligência artificial |
| Tema claro e escuro; uso em computador e celular | Assinaturas e pagamentos |
| Execução local com banco PostgreSQL | Uso offline |

## Histórias de usuário

- Como **usuário**, quero ver o que tenho que fazer agora, para que eu não precise pensar na rotina a cada momento.
- Como **usuário**, quero escolher um dia e preencher o que vou fazer em cada horário, para que meu dia fique planejado.
- Como **pessoa com horários regulares**, quero marcar ações para repetir, para que eu não precise cadastrar as mesmas coisas todos os dias.
- Como **usuário**, quero marcar o que fiz com um clique, para que registrar meu dia seja rápido.
- Como **usuário**, quero manter uma ofensiva de dias cumpridos, para que eu tenha motivação para seguir a rotina.
- Como **usuário**, quero ver como está indo minha semana, para que eu entenda quanto do planejado estou cumprindo.
- Como **pessoa que se atrasou**, quero receber até três sugestões de novo horário, para que eu refaça o dia sem começar do zero.
- Como **pessoa com compromissos fixos**, quero protegê-los, para que nenhuma sugestão mexa neles.

## Funcionalidades

O site é organizado em oito áreas: **Hoje**, **Planejar**, **Semana**, **Repetições**, **Estudos**, **Foco**, **Progresso** e **Configurações**.

### Hoje

- Atividade do momento, com o tempo que falta, etapas e botões para focar nela, concluir ou reorganizar.
- Rotina do dia em ordem de horário, com uma caixa para marcar o que foi feito.
- Até 3 prioridades do dia e a intenção, escolhidas no ritual da manhã.
- Ofensiva atual, escudos e quanto do dia já foi cumprido.
- Revisões de estudo do dia e as sequências "quando… então…".
- Metas da semana, atalho para fechar o dia e, no fim de semana, para a revisão da semana.

### Foco

- Área própria no menu, com o cronômetro de uma atividade de hoje (a de agora já vem escolhida): 25 min, 50 min ou até o fim da atividade.
- Etapas marcadas sem sair do foco e contagem das sessões do dia.
- Ao terminar, pergunta como foi e grava o início e o término reais da sessão.

### Planejar

- Escolha do dia, com a carga de cada dia da semana, e lista somente com os horários cadastrados.
- Resumo do dia: tempo ocupado e livre, divisão por categoria, horários livres e sugestão de bloco quando uma meta está atrasada.
- Formulário com nome, início, término, categoria, tipo (fixo ou flexível), repetição e etapas opcionais.
- Repetição só naquele dia, todos os dias, em dias úteis, em dias escolhidos ou em um intervalo personalizado.
- Cópia das atividades de outro dia, sem sobrepor o que já está planejado.
- Aviso quando houver sobreposição de horários, com a opção de manter.

### Semana e Repetições

- Os sete dias lado a lado, com as atividades cadastradas e o quanto foi cumprido em cada dia.
- Lista das ações que se repetem, separada em manhã, tarde e noite, com regra e horário.
- Sequências "quando… então…": uma ação nova presa a uma repetição que já existe, com os últimos 10 dias.
- Alteração somente de um dia ou deste dia em diante, sem mudar o passado.
- Encerramento de uma repetição a partir de uma data.

### Estudos

- Horário de estudo: início, término e dias da semana, que viram uma repetição na categoria Estudos.
- Matérias e assuntos estudados.
- Ao registrar um assunto, revisões marcadas para 1, 3, 7 e 14 dias depois.
- "Acertei" encerra a revisão; "Errei bastante" traz o assunto de volta no dia seguinte.
- Quantidade de revisões nos próximos 7 dias.

### Rituais e revisão da semana

- Ritual da manhã: ver o dia, escolher até 3 prioridades e escrever a intenção.
- Fechar o dia: resumo, status do que ficou aberto, passar avulsas para amanhã, energia de 1 a 5 e reflexão.
- Revisão da semana: percentual cumprido, melhor e pior dia, metas atrasadas, atividade que mais mudou, reflexão e ajustes para a próxima semana.

### Reorganização

- Até três sugestões de novo horário para uma atividade flexível, mantendo a duração e os compromissos fixos.
- Visualização de todas as mudanças antes da confirmação.

### Progresso e configurações

- Ofensiva atual, maior ofensiva e escudos.
- Mapa de constância das últimas 26 semanas, melhores horários do dia e hábitos rumo aos 66 dias.
- Percentual cumprido em cada dia da semana.
- Tempo planejado e realizado por categoria, e histórico de alterações.
- Categorias com cor e meta semanal opcional, horário do dia, tema e dados da conta.

## Requisitos do sistema

### Requisitos funcionais

| Código | Requisito |
|---|---|
| RF01 | O sistema deve permitir cadastro, login, logout e exclusão da conta. |
| RF02 | O sistema deve mostrar a atividade do momento, o tempo restante e o que vem depois. |
| RF03 | O sistema deve permitir criar, editar e excluir atividades em um dia e horário. |
| RF04 | O sistema deve permitir que uma ação se repita em dias definidos e seja ajustada em um único dia. |
| RF05 | O sistema deve permitir marcar uma atividade como concluída, parcial, não realizada ou adiada. |
| RF06 | O sistema deve permitir dividir uma atividade em etapas. |
| RF07 | O sistema deve mostrar a semana e o quanto foi cumprido em cada dia. |
| RF08 | O sistema deve calcular a ofensiva e o progresso por categoria, com metas semanais. |
| RF09 | O sistema deve sugerir até três novos horários e só alterar a agenda após confirmação. |
| RF10 | O sistema deve permitir fechar o dia, registrando o que aconteceu com o que ficou aberto. |
| RF11 | O sistema deve oferecer um modo foco com cronômetro que registre o início e o término reais. |
| RF12 | O sistema deve marcar revisões espaçadas para cada assunto estudado. |
| RF13 | O sistema deve guardar as prioridades do dia, a reflexão do dia e a da semana. |
| RF14 | O sistema deve mostrar a constância dos últimos meses e uma revisão de cada semana. |

### Requisitos não funcionais

| Código | Requisito |
|---|---|
| RNF01 | A interface deve funcionar em computador e celular, sem rolagem horizontal a partir de 360 px. |
| RNF02 | Os dados devem permanecer salvos em banco de dados após fechar o navegador. |
| RNF03 | Cada pessoa deve acessar somente os próprios dados, com verificação no backend. |
| RNF04 | As senhas devem ser armazenadas apenas como hash bcrypt, e a sessão deve usar cookie `HttpOnly`. |
| RNF05 | Aplicar uma sugestão deve salvar todas as alterações em uma transação. |
| RNF06 | Toda entrada deve ser validada no frontend e novamente no backend. |
| RNF07 | O sistema deve funcionar nas versões atuais de Chrome, Edge, Firefox e Safari. |
| RNF08 | As ações principais devem funcionar pelo teclado, com contraste legível nos temas claro e escuro. |

## Regras de negócio

- **Status:** toda atividade agendada começa como pendente. Ela pode ser marcada como concluída, parcial, não realizada ou adiada.
- **Ofensiva:** um dia conta somente quando todas as atividades que ficaram nele estão concluídas. Atividades movidas para outro dia deixam de contar naquele dia. Dias sem atividades não somam nem quebram a sequência, e hoje só quebra quando terminar.
- **Escudo:** a cada 7 dias completos seguidos, a pessoa ganha 1 escudo (no máximo 2). Um dia passado que não ficou completo gasta um escudo em vez de zerar a ofensiva: ele não soma, mas também não quebra. Sem escudo, a ofensiva volta a zero.
- **Revisão espaçada:** cada assunto estudado gera revisões em 1, 3, 7 e 14 dias. Responder "Errei bastante" marca a mesma etapa de novo para o dia seguinte.
- **Prioridades:** até 3 por dia, escolhidas entre as atividades daquele dia.
- **Compromissos fixos:** nunca são movidos por uma sugestão, apenas por edição manual.
- **Sugestões:** a busca tem três etapas e traz a opção mais cedo de cada uma. Uma sugestão move até duas outras atividades, somente flexíveis e pendentes, sempre para mais tarde no mesmo dia.
- **Tempo realizado:** usa o horário real, quando informado. Sem ele, uma atividade concluída conta a duração planejada, e as demais contam zero.
- **Metas:** são definidas em horas por semana para uma categoria.
- **Repetições:** alterar “este e os próximos” mantém os dias já alterados individualmente. Encerrar uma repetição remove o que está pendente a partir da data e preserva o que já tem status.
- **Histórico:** registra reorganizações e mudanças manuais de data ou horário. Excluir uma atividade remove seus registros, e excluir uma categoria mantém as atividades, sem esse vínculo.

## Fluxo principal: reorganizar o dia

**Exemplo:** são 14:20 de uma quarta-feira. *Hora de estudar* estava planejada para 14:00–15:30, mas ainda não começou. Depois dela vêm *Inglês* (15:30–16:30), *Organizar o quarto* (16:30–17:00), *Academia* (17:00–18:30, fixa), *Jantar* (19:30–20:00) e *Dormir* (22:30–23:00).

1. **Entrada do usuário:** na tela Hoje, a pessoa clica em **Preciso reorganizar**.
2. **Processamento:** o backend confere a sessão e se a atividade pertence ao usuário, depois procura alternativas com a mesma duração, sem sobreposição e sem alterar compromissos fixos. Os horários começam a cada 30 minutos, dentro do horário do dia (06:00–23:00 por padrão), e a busca segue três etapas:
   - um horário livre no dia, sem mover nada;
   - um horário no dia, movendo atividades flexíveis;
   - os próximos sete dias, tentando primeiro o mesmo horário original.
3. **Retorno na tela:** o sistema mostra as opções e o que mudaria em cada uma. Nada é salvo até a confirmação.

| Opção | Novo horário | Outras mudanças |
|---|---|---|
| 1 | Hoje, 20:00–21:30 | Nenhuma |
| 2 | Hoje, 14:30–16:00 | Inglês passa para 16:00–17:00, e Organizar o quarto para 18:30–19:00 |
| 3 | Amanhã, 14:00–15:30 | Nenhuma |

Ao confirmar, o backend salva tudo em uma transação, registra a alteração no histórico, e a tela Hoje exibe o novo plano. Se a pessoa cancelar, nada muda.

```mermaid
sequenceDiagram
    actor U as Usuário
    participant W as Site (React)
    participant A as API (Express)
    participant D as PostgreSQL
    U->>W: Clica em "Preciso reorganizar"
    W->>A: Pede sugestões
    A->>D: Lê a agenda
    D-->>A: Atividades do período
    A-->>W: Até 3 opções, sem salvar nada
    W-->>U: Mostra o que muda em cada opção
    U->>W: Confirma uma opção
    W->>A: Aplica a opção escolhida
    A->>D: Revalida e salva em uma transação
    D-->>A: Alterações salvas
    A-->>W: Novo plano
    W-->>U: Atualiza a rotina do dia
```

## Tratamento de erros

| Situação | Como o sistema responde |
|---|---|
| Não há horário disponível nos dias pesquisados | Explica a situação e oferece escolher outro dia. A atividade continua onde estava. |
| A agenda mudou entre a sugestão e a confirmação | Não salva nada, avisa o usuário e calcula novas opções com a agenda atual. |
| A conexão cai durante a confirmação | Mantém a tela aberta, avisa do erro e oferece **Tentar novamente**, sem duplicar alterações. |
| A sessão expirou | Pede novo login e não altera nenhuma atividade. |
| A atividade não existe mais ou pertence a outro usuário | Informa que não foi encontrada, sem revelar dados, e atualiza a lista. |
| Entrada inválida (nome vazio ou término antes do início) | Não salva, mantém o que foi digitado e mostra a mensagem junto ao campo incorreto. |

## Arquitetura e tecnologias

```mermaid
flowchart LR
    A["Frontend<br/>React + Vite"] -- "HTTP + JSON" --> B["Backend<br/>Node.js + Express"]
    B -- "Prisma" --> C[("PostgreSQL")]
```

| Camada | Tecnologia | Responsabilidade |
|---|---|---|
| **Frontend** | React, Vite, JavaScript, React Router e CSS | Telas, navegação, formulários, temas e responsividade |
| **Backend** | Node.js, Express e JavaScript (API REST) | Autenticação, validação, repetições, reorganização, ofensiva e progresso |
| **Armazenamento** | PostgreSQL com Prisma | Usuários, sessões, categorias, atividades, etapas, repetições e histórico |

**Por que esta combinação:** React e Node.js permitem usar JavaScript em todo o projeto, o que facilita aprender, manter e explicar o código. O backend próprio protege as contas e concentra as regras mais importantes. O PostgreSQL é adequado porque os dados são relacionados entre si, e as transações garantem que uma reorganização nunca fique salva pela metade.

### Organização do código

```text
plannio/
├─ frontend/             # Telas (React)
│  └─ src/
│     ├─ landing/        # Página que explica o funcionamento; ajustes em landing/config
│     ├─ pages/          # Áreas do aplicativo, entrada, cadastro e páginas legais
│     ├─ components/     # Rotina do dia, grade, formulários, janelas
│     ├─ services/       # Chamadas à API
│     └─ context/        # Usuário logado e tema
├─ backend/              # Servidor (Node.js + Express)
│  ├─ prisma/            # Estrutura do banco de dados
│  └─ src/
│     ├─ routes/         # Endereços da API
│     ├─ middlewares/    # Sessão, origem das requisições e tratamento de erros
│     ├─ services/       # Sessões
│     └─ lib/            # Hash de senha, cookie e erros
├─ shared/               # Regras usadas pelos dois lados: repetições, reorganização, ofensiva e progresso
├─ e2e/                  # Testes de ponta a ponta com Playwright
├─ infra/                # PostgreSQL para o ambiente local
└─ scripts/              # Comando que sobe o site completo
```

### Principais dados

| Entidade | O que guarda |
|---|---|
| **Usuário** | Nome, e-mail, hash da senha, horário do dia e tema |
| **Sessão** | Validade e encerramento de cada acesso |
| **Categoria** | Nome, cor e meta semanal opcional |
| **Atividade** | Nome, data, horários, tipo, status, horário real opcional e vínculo com a repetição |
| **Etapa** | Item de uma lista dentro da atividade |
| **Repetição** | Modelo da atividade e regra de repetição |
| **Registro de alteração** | Plano anterior e novo plano de cada reorganização ou mudança de horário |
| **Anotação do dia** | Prioridades, intenção, energia, reflexão do dia e da semana |
| **Matéria, assunto e revisão** | O que foi estudado e quando revisar cada assunto |
| **Sequência** | Ação presa a uma repetição e os dias em que foi feita |

## Desempenho

Medido no computador de desenvolvimento, com o PostgreSQL de teste e uma agenda de 8 repetições diárias com etapas, mais atividades avulsas. Os tempos são a mediana de 7 chamadas; "consultas" conta as idas ao banco em cada chamada.

| O que foi medido | Antes | Depois |
|---|---|---|
| Atividades da semana | 203 ms, 126 consultas, 44,9 KB | 35 ms, 6 consultas, 5,5 KB |
| Atividades do dia | 54 ms, 22 consultas, 6,7 KB | 31 ms, 6 consultas, 1,4 KB |
| Abrir a tela Hoje (tudo o que é baixado) | 406 KB, 6 chamadas à API | 194 KB, 5 chamadas à API |
| Primeira captura da página inicial | 75 KB (JPEG) | 26 KB (AVIF) |
| JavaScript inicial da página inicial | 265 KB (81 KB comprimido) | 201 KB (67 KB comprimido) |

O que mudou:

- **Listas sem consultas repetidas.** Etapas e categorias de uma lista inteira de atividades vêm em duas consultas, em vez de duas por atividade (`presentMany` em `shared/src/core/activities.js`).
- **Respostas comprimidas.** O servidor Express usa Brotli (ou gzip, se o navegador não aceitar Brotli) para HTML, CSS, JavaScript e JSON. Imagens e fontes ficam de fora, porque já são comprimidas.
- **Cache no navegador.** Arquivos do build, que têm a versão no nome, ficam um ano no cache. As imagens ficam um dia. A página e a API nunca ficam guardadas. A regra está em `backend/src/app.js`.
- **Sem chamadas duplicadas.** Leituras iguais feitas ao mesmo tempo dividem a mesma requisição. Categorias e repetições ficam guardadas por 30 segundos no navegador, e qualquer alteração apaga essa cópia (`frontend/src/services/api.js`).
- **Tempo limite.** O navegador desiste de uma resposta depois de 20 segundos e mostra uma mensagem clara. A conexão com o banco desiste depois de 10 segundos, e cada consulta depois de 15 (`backend/src/stores.js`).
- **Esqueletos de carregamento.** Enquanto os dados chegam, cada tela mostra blocos no formato do conteúdo, em vez de espaço vazio ou de uma mensagem de "nada aqui" antes da hora.
- **Resposta imediata.** Marcar uma atividade, marcar uma etapa, concluir pela tela Hoje e mudar o status ao fechar o dia aparecem na hora. Se o servidor recusar, a tela volta ao que está salvo e mostra o motivo.
- **Imagens leves.** As capturas da página inicial têm versões AVIF e WebP em 640 e 1280 px, com o JPEG como reserva. Elas só baixam quando a pessoa chega perto delas.
- **Telas do aplicativo em arquivo separado.** Quem só abre a página inicial não baixa as telas do aplicativo. Elas começam a baixar sozinhas no login, no cadastro, ou assim que alguém abre uma tela do aplicativo.

Avaliados e não adotados:

| Item | Motivo |
|---|---|
| Redis | Depois da correção, as chamadas levam de 20 a 40 ms, quase tudo ida e volta ao banco. Um Redis também é acesso pela rede, custaria um serviço a mais e exigiria separar os dados por pessoa. Não traria ganho que compense. |
| Filas de processamento | Não há envio de e-mail, integração externa nem tarefa demorada. Toda operação termina dentro da própria requisição. |
| Debounce em busca | O aplicativo não tem campo de busca nem de preenchimento automático. |
| Paginação nova | O histórico, que cresce sem limite, já é paginado de 50 em 50. As atividades sempre são pedidas por intervalo de datas (até 62 dias). Repetições e categorias são listas pequenas, de que outras telas precisam inteiras. |
| CDN | O projeto roda localmente, servido pelo próprio Express, então não há CDN a configurar. Ao publicar numa hospedagem com CDN, basta manter o mesmo cache: um ano para `/assets` e um dia para `/imagens`. |
| Streaming de IA | O Plannio não usa inteligência artificial. |

### Imagens

Ao trocar ou incluir uma captura em `frontend/public/imagens`, gere as versões com o mesmo nome: `nome.avif` e `nome.webp` em 1280 px, e `nome-640.avif`, `nome-640.webp` e `nome-640.jpg` em 640 px. Depois, inclua o caminho em `frontend/src/landing/config/imagens-otimizadas.js`. Qualquer conversor serve, como o [Squoosh](https://squoosh.app). As atuais usam AVIF com qualidade 60 e WebP com qualidade 80. Uma captura que não está na lista continua funcionando, só que no JPEG original.

## Critérios de aceite

- Ao se cadastrar e entrar, a pessoa acessa a tela Hoje; com senha incorreta, o acesso é negado com mensagem clara.
- Dois usuários não conseguem ver nem alterar dados um do outro, mesmo chamando a API diretamente.
- Uma atividade sem nome ou com término antes do início não é salva, e o erro aparece junto ao campo.
- Na tela Hoje, às 14:20 do exemplo, o cartão principal mostra Hora de estudar com 1h10 restante.
- Em Planejar, é possível escolher um dia, adicionar início, término e atividade e salvar, e a atividade aparece em Planejar e Semana.
- Uma ação marcada para dias úteis aparece de segunda a sexta, e alterar só a de quarta não muda as outras.
- “Este e os próximos” não muda dias passados nem perde uma alteração individual futura.
- No exemplo do fluxo principal, as três opções aparecem nessa ordem, sem mover a Academia.
- Antes de confirmar, nada muda; ao confirmar, todas as alterações são salvas juntas.
- Quando não há horário disponível, é possível escolher outro dia, e a atividade continua existindo.
- Marcar uma atividade atualiza a barra do dia e a ofensiva.
- A ofensiva segue as regras definidas, inclusive após recarregar a página.
- Progresso mostra a ofensiva atual e a maior, o cumprido por dia e o tempo por categoria.
- Depois de fechar o navegador e entrar novamente, os dados continuam salvos, e o plano original de uma atividade reorganizada aparece no histórico.
- A conta pode ser excluída após confirmação e não permite novo acesso.
- Um mesmo e-mail nunca gera duas contas, mesmo com pedidos simultâneos.
- As oito áreas funcionam em 360 px e em computador, nos dois temas, sem rolagem horizontal da página.
- Depois de reiniciar o servidor, a mesma conta continua com os mesmos dados.

## Definição de pronto

O Plannio será considerado finalizado quando:

- todos os critérios de aceite forem cumpridos sem travamentos;
- os cenários de erro mostrarem mensagens claras, sem perda de dados;
- as regras de repetição, reorganização e ofensiva tiverem testes automatizados passando;
- o site tiver sido testado em Chrome, Edge, Firefox e Safari, em computador e celular;
- o repositório tiver instruções para instalar, configurar o banco, e executar o projeto;
- nenhuma senha ou chave secreta estiver salva no repositório.

## Como executar

**Requisitos:** Node.js 22 ou mais novo e Docker Desktop.

```bash
npm install
```

Copie `.env.example` para `.env` e preencha `JWT_SECRET`. O comando abaixo gera um valor:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Suba o PostgreSQL, aplique a estrutura do banco e inicie o site:

```bash
npm run db:up
```

```bash
npm run db:deploy
```

```bash
npm run dev
```

O site abre em `http://localhost:5173`, e a API responde em `http://localhost:3001`.

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe o servidor e as telas, com banco real |
| `npm run dev:demo` | Abre só as telas, com uma conta de exemplo e dados guardados no navegador |
| `npm run db:up` / `npm run db:down` | Liga e desliga o PostgreSQL |
| `npm run db:deploy` | Aplica as migrações pendentes |
| `npm run db:studio` | Abre as tabelas do banco no navegador |

### Variáveis de ambiente

| Variável | Uso |
|---|---|
| `JWT_SECRET` | Obrigatória. Assina o cookie de sessão, com pelo menos 32 caracteres |
| `DATABASE_URL` | Conexão com o PostgreSQL. Obrigatória em produção; vazia em desenvolvimento, usa memória |
| `APP_URL` | Endereço do site, usado na checagem de origem. Localmente, `http://localhost:5173` |
| `PORT`, `NODE_ENV` | Porta e ambiente |

## Testes

| Comando | O que cobre |
|---|---|
| `npm test` | Regras, API, entradas inválidas, isolamento entre contas e telas |
| `npm run test:db` | As mesmas regras no PostgreSQL de teste (`plannio_test`) |
| `npm run test:e2e` | Navegadores reais, em computador e celular |

Os cenários de conta precisam do PostgreSQL ligado. No PowerShell:

```powershell
$env:E2E_DATABASE_URL="postgresql://plannio:plannio@localhost:5433/plannio_test"; npm run test:e2e
```

## Limitações conhecidas

- Não há confirmação de e-mail nem recuperação de senha.
- O limite de tentativas de login (10 erros em 15 minutos) é contado na memória de cada servidor.
- O cadastro informa quando um e-mail já existe.
- Não há tela para trocar a senha.
- A configuração da publicação na Vercel não está neste repositório.

## Roteiro

- [x] Especificação do produto
- [x] Interface
- [x] Base do projeto, banco de dados e contas
- [x] Atividades, etapas e repetições
- [x] Reorganização assistida
- [x] Ofensiva, progresso e histórico
- [x] Telas e responsividade
- [x] Testes do fluxo completo
- [x] Sessões revogáveis
- [x] Página de apresentação
- [ ] Confirmação de e-mail e recuperação de senha
