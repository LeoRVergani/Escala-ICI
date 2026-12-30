# Escala ICI — versões do App

A versão aparece no fim do **Perfil** (ex.: `3.0.0`) e fica em
`apps/app/package.json` → `"version"`. Regra (versionamento semântico):

- **MAIOR** (`4.0.0`) — mudança grande de etapa do produto.
- **MENOR** (`3.1.0`) — funcionalidade nova.
- **CORREÇÃO** (`3.0.1`) — ajuste ou correção, sem funcionalidade nova.

Cada patch que muda o App — ou um arquivo que o App também usa (`components/`, `lib/`) — sobe o número.
O Dashboard tem a sua própria versão: veja `CHANGELOG-DASHBOARD.md`. O App confere `/versao.json` ao abrir,
ao voltar para a tela e a cada 15 minutos; se a versão publicada for outra,
mostra **"Nova versão disponível · Atualizar"**.

## 3.16.1 — o Perfil não mostra mais o aviso sobre o uso do App (patch 0127)
- Removido do Perfil o texto "A liderança da sua equipe vê quando você abre o App…". A medição continua igual: só contadores de abertura e telas vistas, para a liderança avaliar a aceitação do App. Nada do que a pessoa escreve é registrado.

## 3.16.0 — o App passa a registrar abertura e telas vistas, e as mensagens mostram "chegou" e "viu" (patch 0125)
- **Para a liderança saber se o App está sendo usado:** o App registra, **uma vez por pessoa por dia**, quantas vezes foi aberto e quais telas foram vistas (Hoje, Agenda, Trocas, Plantão, Mensagens, Equipe, Perfil). **Não registra o que a pessoa escreve nem o que decide.**
- **Poucas escritas** (plano gratuito): o App junta tudo na memória e grava no máximo **a cada 5 minutos**; voltar ao App depois de 30 minutos parado conta como nova abertura. Se a gravação falhar, nada aparece na tela.
- **Aviso no Perfil:** "A liderança da sua equipe vê quando você abre o App e quais telas usa. Não vê o que você escreve."
- **Mensagens:** o App do destinatário marca **quando a mensagem chegou** e **quando ele abriu a aba Mensagens**. Quem enviou vê isso no Dashboard (aba "Uso do app"). Vale para mensagem a uma pessoa e para a equipe/Plantão.
- **Regras do Firestore novas** (publicar antes de usar): `usoApp` (a pessoa grava só o próprio documento do dia; a liderança lê o da equipe; ninguém apaga) e as marcas `recebidoEm`/`visualizadoEm` em `recados` e `leituras` em `recadosGrupo`. Também um índice novo (`usoApp`: equipeId + dia).
- A contagem só começa depois que cada pessoa abrir o App na versão 3.16.0 ou mais nova.

## 3.15.2 — correção: a troca mostrava o dia anterior (19/12 aparecia como "sex 18 de dez") (patch 0122)
- **Sintoma:** pedido de troca do **sábado 19/12** (Noite × Manhã) aparecia na lista e no detalhe como "Sex 18 de dez". Na criação da solicitação o dia estava certo. O pedido foi gravado com o dia certo; só a **exibição** estava errada.
- **Causa:** o dia gravado ("2026-12-19") era lido como meia-noite UTC, que no fuso de Brasília (UTC-3) é 18/12 às 21h. Os testes rodam em UTC, por isso não pegavam.
- **Correção:** dia puro (`AAAA-MM-DD`) agora é lido como meio-dia local e mostra o mesmo dia em qualquer fuso. Vale para a lista de trocas, o detalhe, a tela de decisão do coordenador e a troca de folga (`lib/dataSegura.ts`).
- Testes novos rodam em 6 fusos (São Paulo, Los Angeles, UTC, Lisboa, Tóquio, Auckland) e foram conferidos falhando sem a correção.

## 3.15.1 — correção: a troca com colega agora enxerga os dias de Janeiro (a lista parava em 15/12) (patch 0121)
- **Sintoma:** em Trocas → Nova solicitação → "Escolha o seu dia", a lista só ia até 15/12, mesmo com Janeiro (16/12 a 16/01) já publicado. Não dava para trocar nenhum dia de 16/12 em diante.
- **Causa:** a lista usava só a escala do período de hoje (Dezembro). Os dias do período seguinte, que já é outro documento, ficavam de fora.
- **Correção:** a lista passa a usar as escalas de todos os períodos publicados (Dezembro e Janeiro).
- **Junto, para a troca funcionar de ponta a ponta:** (1) o pedido é gravado na competência do **dia trocado** (um dia de 19/12 vai para Janeiro, mesmo com a tela em Dezembro); sem isso o App procurava a escala de Dezembro e dava erro; (2) o App passa a acompanhar as trocas de **todas** as competências da janela, para o pedido de um dia de Janeiro aparecer para quem pediu e para o colega.
- Não muda regra de troca, validação nem aprovação. Lógica em `apps/app/src/trocasCompetencia.ts`, com testes.

## 3.15.0 — alertas no calendário: borda vermelha e ⚠ no dia com 7º dia seguido, descanso curto e demais regras (patch 0120)
- No **calendário** do App, o dia que tem alerta ganha **borda vermelha** e um **⚠** no canto. No **painel do dia** (ao tocar no dia) aparece o quadro "Alerta neste dia" com o texto, por exemplo: "Você trabalha 7 dias seguidos — o máximo é 6" ou "Você tem só 24 h de descanso depois da folga, antes do dia 03/01 — o mínimo é 35 h".
- **Mesmas regras do Dashboard**, pelo mesmo motor: 7º dia seguido de trabalho (marca o 7º dia), interjornada de 11 h, descanso de 35 h depois de folga (DSR 24 h + 11 h) e as **regras da empresa** que o administrador ligar. Nenhum número foi copiado para o App: se o administrador mudar uma regra, o calendário acompanha.
- Cores: crítico e aviso em vermelho; informação em azul. A borda não esconde "hoje" nem "dia selecionado".
- A liderança, ao olhar a escala de outra pessoa, vê o nome dela no texto; para o próprio colaborador o texto diz "Você".
- Só mostra: não muda a escala, não bloqueia troca nem decide folga. Se a leitura das regras da empresa falhar, o calendário segue só com as regras legais, sem erro na tela.
- Lógica em `apps/app/src/alertasDoCalendario.ts`, com testes (inclui prova de que marca exatamente os dias dos alertas legais do Dashboard).

## 3.14.0 — feriados no calendário via BrasilAPI (sem chave), com reserva offline e Paraná/Curitiba (patch 0119)
- **BrasilAPI** (`brasilapi.com.br/api/feriados/v1/{ano}`, gratuita e sem chave): o App busca os feriados direto do aparelho, guarda no aparelho por 30 dias e, se falhar (sem internet, API fora do ar, prazo de 6 s), segue sem erro — mesmo padrão da previsão do tempo.
- **Reserva que funciona sem internet:** nacionais de data fixa + os que dependem da Páscoa (Sexta-feira Santa, Carnaval, Páscoa, Corpus Christi, calculados) + **Paraná e Curitiba**, que a BrasilAPI não traz: 19/12 (Emancipação do Paraná), 08/09 (N. Sra. da Luz dos Pinhais) e 29/03 (aniversário de Curitiba). A API só acrescenta datas novas; nunca tira nada da reserva.
- **Feriado × data comemorativa:** feriado fica com número vermelho e pontinho vermelho; ponto facultativo/data comemorativa (Carnaval, Páscoa, Corpus Christi, 29/03) fica com pontinho e nome em âmbar, sem pintar o número. O painel do dia selecionado mostra "Feriado nacional · Natal" ou "Data comemorativa · Carnaval".
- **Só rótulo:** nada disso decide FOLGA ou escala. A folga nos feriados continua vindo do arquivo da escala (coluna "Feriado") e de Natal/Ano Novo na importação (3.12.7). Para trocar a cidade/estado, ver `LOCAL_FERIADOS` e `LOCAIS` em `apps/app/src/feriados.ts` (confirmar com o RH quais feriados locais o SOC segue).
- Lógica em `apps/app/src/feriados.ts`, com testes. O mapa de feriados antigo saiu de `calendarioClareza.ts`.

## 3.13.0 — calendário mais claro: ciclo do ponto, mês escrito, faixa de cor por mês e nome do feriado (patch 0118)
- **Título do mês:** abaixo de "Janeiro de 2027" aparece "Ciclo do ponto 16/12 a 16/01". Quando a escala publicada cobre só parte do ciclo, diz também o que está publicado ("publicado 19/12 a 03/01"), para não parecer que a escala está completa.
- **Mês escrito onde começa:** o primeiro dia mostrado e o dia 1 levam uma etiqueta ("17 NOV", "1 DEZ", "19 DEZ", "1 JAN"), e os dias do mês seguinte têm um fundo levemente azulado. Como o ciclo do RH cruza dois meses, fica claro onde vira (31/12 → 01/01).
- **Feriados:** Natal, Ano Novo e os demais feriados nacionais de data fixa aparecem com o número em vermelho e um pontinho; no desktop também o nome ("Natal"). No celular fica o pontinho, e o nome vai no leitor de tela.
- **Topo "Competência":** passa a mostrar o período junto ("Dezembro de 2026 · 17/11 a 15/12").
- Só muda como a escala é mostrada: nenhuma regra, dado ou código de turno foi alterado. Lógica em `apps/app/src/calendarioClareza.ts`, com testes.

## 3.12.8 — correção: a tela de login no celular não "quebra" mais quando mostra o aviso "Última abertura…" (patch 0117)
- Quando a última abertura do App terminava mal (ex.: "a conexão demorou demais"), a tela de login mostra uma linha de diagnóstico. No celular essa linha ficava **ao lado** do cartão
  (os dois no mesmo contêiner, em linha) e espremia o cartão para a esquerda, com os textos quebrando em várias linhas. Vinha desde a 3.7.2.
- Agora o cartão e a linha de diagnóstico ficam **um embaixo do outro**, e a linha tem a mesma largura do cartão. Nada muda quando não há diagnóstico.

## 3.12.7 — escala de fim de ano: Natal e Ano Novo são feriado; quem trabalha vira Hora Extra (patch 0116)
- Na importação da matriz "turno × data" (arquivo de fim de ano), **25/12 e 01/01 são sempre feriado**, mesmo que o cabeçalho não diga "Feriado". Quem **folga** nesses dias fica com **FOLGA**
  (Folga - Feriado); quem **trabalha** fica com **Hora Extra (HE)** no turno em que trabalha (mesmo critério do Controle de Plantão: a HE não conta como dia trabalhado nem soma horas de jornada).
- Antes, quem trabalhava no feriado aparecia com o turno normal. Outros feriados continuam vindo da palavra "Feriado" no cabeçalho.

## 3.12.6 — correção: o card "De plantão agora / Próximo plantão" voltou na tela Hoje
- Desde o calendário do ponto do RH (3.12.3), na janela em que dois ciclos se **sobrepõem** (17 a 25/11/2026: do "Novembro" antigo, 26/10–25/11, e do "Dezembro" novo, 17/11–15/12) o App
  achava o Plantão certo pela data, mas depois comparava a competência **só pelo texto** ("2026-11" ≠ "2026-12") e o tratava como "sem escala": o card de Plantão sumia da tela Hoje.
- Agora o Plantão publicado conta quando é da competência **ou cobre dias dela**. Competências que não se sobrepõem (mês seguinte, ciclos vizinhos) continuam como antes.

## 3.12.5 — importação de escala em matriz (turno × data): o App orienta a usar o Dashboard
- O fluxo de importação do App reconhece a matriz "turno × data" (escala de fim de ano) e diz "importe-a pelo Dashboard", em vez de tratá-la como planilha desconhecida.

## 3.12.4 — publicar e reverter a escala funcionam também para quem administra pela Matriz sem equipe própria
- `publicarEscalas()` (que o App também usa ao aprovar/importar) e `reverterPublicacao()` liam os turnos ativos **sem fixar o status**.
  As Regras só liberam essa leitura, para quem administra a Jornada pela Matriz (ex.: GESTOR_UNIDADE), quando o status é conhecido na
  consulta. Agora as duas consultas fixam `status == 'PUBLICADA'`, como as de exibição já faziam. Não muda o resultado: `turnosMes` só
  guarda escalas publicadas. Quem já publicava (gestor de equipe, administrador) não percebe diferença.

## 3.12.3 — calendário do ponto: o ciclo passa a seguir o comunicado do RH (17→16, dezembro até 15/12, janeiro de 16/12 a 16/01)
- O App (e o Dashboard e o Plantão) agora calculam a competência e o período a partir de **uma tabela única** — o calendário do
  ponto — em vez do ciclo fixo "26 → 25": período regular **17 a 16**, dezembro **17/11 a 15/12**, janeiro **16/12 a 16/01**
  (32 dias). Novembro continua **26/10 a 25/11**, como já foi publicado; as datas 17 a 25/11 passam a pertencer a dezembro.
- **Correção do 3.12.2:** o texto dele chamava o ciclo novo de "16→15"; o certo (comunicado do RH de 10/11/2026) é **17→16**,
  com as duas exceções acima. O que o 3.12.2 corrigiu (dois documentos cobrindo a mesma data) continua valendo.
- Nada do passado muda: antes de 17/11/2026 a conta é a mesma de sempre (conferido para todas as datas desde 2020).
- Documentação: `docs/spec/CALENDARIO_PONTO.md`.

## 3.12.2 — virada de ciclo: quando duas escalas cobrem o mesmo dia, o "Hoje" e a Agenda concordam
- A nova escala (ciclo 16→15) pode começar antes de a antiga terminar (ex.: dezembro 17/11–15/12 e novembro até 25/11): nos dias
  repetidos, o calendário da Agenda já usava a competência mais recente, mas o card **"Seu turno hoje"** pegava o primeiro
  documento da lista e podia mostrar outro turno. Agora os dois usam a **competência mais recente** (em qualquer ordem). Onde só
  um documento cobre a data, nada muda.

## 3.12.1 — celulares pequenos: previsão ao lado do horário e textos que não cortam
- **Seu turno hoje**: em telas de 341 a 420 px (a maioria dos celulares) a **previsão do tempo fica AO LADO do horário**, em
  versão compacta (fonte e ícones menores; só "Curitiba" no lugar de "No seu turno · Curitiba"). O card ficou ~100 px mais
  baixo (288 → 183 px). Em telas de até 340 px continua empilhado (não cabe lado a lado).
- Em telas de até 340 px, textos que eram cortados com "…" (nome do turno em "Próximos dias", "DSR - Final de Semana" na
  Agenda) agora quebram em duas linhas, e as abas de **Trocas** dividem a largura em vez de passar da tela.
- Conferido em 320, 360 e 385 px em todas as abas (Hoje, Agenda, Trocas, Plantão, Mensagens, Equipe): sem rolagem lateral e
  sem texto cortado.

## 3.12.0 — "Mensagens" como no Teams: para uma pessoa, a equipe, o Plantão ou todos
- O menu agora se chama **Mensagens**. Em **Nova mensagem** você escolhe **para quem**: **Uma pessoa**, **a sua equipe**, **o seu
  Plantão** ou **Todos**, escreve e envia. Janela mais simples e mais bonita.
- Para **equipe ou Plantão** é **uma mensagem só**: cada um responde do seu jeito e quem enviou vê **todas as respostas juntas**
  num cartão ("7 de 13 responderam"). Para uma pessoa continua como antes.
- As mensagens aparecem em **balões de conversa**; a sua à direita, as respostas à esquerda. O atalho Posso / Não posso /
  Entendi continua só preenchendo o campo.
- O limite de 30 por dia conta **uma mensagem por pessoa ou por grupo** (enviar para a equipe inteira gasta 1).
- O celular avisa todo o grupo quando chega uma mensagem para ele e avisa quem enviou na primeira resposta (sem nome e sem texto).
- A barra de baixo mostra "Mensagens" inteiro em telas de 320 a 420 pixels.
- Requer o push-worker 0.4.0 e as Rules novas na VM.

## 3.11.0 — menu "Recados": mensagem entre colegas, com resposta livre
- Novo menu **Recados** (barra de baixo): escolha uma ou mais pessoas da **sua equipe** ou do **seu Plantão** (ou
  "Selecionar todos", até 10), escreva do seu jeito e envie. A pessoa responde do jeito dela.
- Quando chegam recados, aparece um aviso na aba **Hoje** e uma **bolinha** no menu Recados (esperando a sua resposta
  + respostas para você ver). Você vê a resposta e toca em "Ok, apagar"; o recado some.
- Sem histórico nem conversa: uma mensagem, uma resposta. O recado vence sozinho (3 dias sem resposta). Há um limite
  de 30 recados por dia.
- A resposta pode usar os atalhos **Posso / Não posso / Entendi**, que só preenchem o campo.
- **Correção**: tocar no aviso de recado no celular agora **abre o App** (antes não fazia nada).
- Substitui o cartão "Recados da liderança" do 3.9.0/3.10.0 e a bolinha da aba Hoje.
- A barra de baixo agora comporta 6 abas numa linha só (eram 5 colunas fixas), mesmo em telas estreitas.
- Requer o push-worker 0.3.0 e as Rules novas na VM.

## 3.10.0 — aviso de recado no celular e bolinha na aba Hoje
- Quando a sua liderança manda um recado, o celular avisa ("Nova mensagem da liderança"). A notificação **não mostra
  o texto** do recado nem quem mandou — só que há um recado; ao tocar, abre o App.
- A aba **Hoje** ganha uma bolinha com o número de recados esperando a sua resposta, mesmo se você estiver em outra
  aba. Some quando você responde.
- Requer o push-worker novo na VM (`CHANGELOG-PUSH-WORKER.md`, 0.2.0).

## 3.9.0 — "Recados da liderança" no Hoje
- Na aba Hoje aparece o cartão "Recados da liderança" quando a sua liderança manda um recado: você responde com um
  toque ("Posso" / "Não posso", ou "Entendi"), com uma explicação curta opcional, e o recado some do seu App.
- O recado vence sozinho (3 dias sem resposta). Sem notificação no celular por enquanto: aparece ao abrir o App.

## 3.8.2 — rótulo do administrador do sistema
- Sob o nome do administrador do sistema aparece "Administrador do sistema" (antes, "Coordenador", como se ele
  tivesse uma equipe). Quem tem cargo cadastrado continua vendo o próprio cargo.

## 3.8.1 — ajuste interno na grade de escalas
- A grade (que o App também usa) aceita marcadores de informação por célula, usados só pela liderança no
  Dashboard. Sem mudança visível no App.

## 3.8.0 — "Para você": informações da liderança no Hoje
- Na aba Hoje aparece o cartão "Para você" com o que a sua liderança registrou e liberou para você ver: curso,
  afastamento por horário, atestado ou uma anotação, com o dia e o horário. Só aparece quando há algo e some
  quando a data passa. O que a liderança não liberou nunca chega ao App.
- A informação é lida na hora, sem precisar atualizar; não há notificação (push) por enquanto.

## 3.7.6 — ajuste interno na grade de escalas
- A grade de escalas (que o App também usa) ganhou suporte interno para destacar uma célula e mostrar a mensagem
  de uma regra no tooltip. Sem mudança visível para o colaborador; o número sobe porque o código do App mudou.

## 3.7.5 — cards dos turnos organizados no celular
- Hoje da coordenação, no celular: todos os cards de turno com o mesmo
  desenho — chip de tamanho fixo à esquerda, nome e horário ao lado, pessoas
  logo abaixo alinhadas com o nome e a previsão no canto direito.

## 3.7.4 — previsão do tempo ao lado das pessoas
- Hoje da coordenação, no celular: a previsão de cada turno fica à direita,
  na mesma linha das pessoas (antes descia para baixo dos nomes).

## 3.7.3 — "Manter conectado" sempre marcado no App
- A caixa vem sempre marcada no login do App; desmarcar vale só para aquele
  login (antes a escolha ficava lembrada e o celular passava a pedir login a
  cada abertura sem a pessoa perceber). Desmarcada, aparece o aviso
  "Você vai precisar entrar de novo quando fechar o App".

## 3.7.2 — diagnóstico do login no celular
- A tela de login do App mostra, numa linha discreta, por que a última
  abertura pediu login (nenhuma conta guardada no aparelho, conexão lenta,
  busca do cadastro falhou), com o modo (instalado/navegador) e como foi o
  último login — para corrigir a causa certa.

## 3.7.1 — o celular continua conectado
- Uma falha passageira ao abrir o App (rede oscilando, servidor ocupado)
  desconectava a conta e obrigava a entrar de novo toda vez. Agora o App tenta
  de novo e, se for rede, mantém a sessão; e espera mais quando a conta já
  está restaurada no aparelho, em vez de mostrar o login.

## 3.7.0 — liderança aprova troca de Plantão pelo App
- Quem lidera Plantão (inclusive só Plantão) vê em Trocas › "Para aprovar" as
  trocas aceitas pelo colega de TODOS os Plantões que administra (competência
  atual e próxima) e decide ali — aprovar ou recusar com motivo.
- "Trocas para aprovar" na Hoje e o aviso do topo somam 6x1 e Plantão.

## 3.6.0 — telas iguais para quem lidera
- Uma regra só: quem administra equipe ou Plantão e não tem escala própria vê
  as telas de liderança em todas as abas (com ou sem equipe fixa no cadastro).
- Hoje: sem o aviso "Nenhuma jornada 6x1" para líder. Agenda: lembretes.
  Trocas: "Para aprovar" e "Histórico da equipe" sempre. Plantão: os que
  administra (Antes · Agora · Depois) + os que a equipe consulta. Equipe: só
  a visão da coordenação. Perfil: "Conta da coordenação", sem avisos do turno.

## 3.5.1 — ajustes da Hoje da coordenação
- Nome com espaço no começo do cadastro aparecia vazio; cards da equipe e do
  Plantão alinhados; título e legenda separados; "Ver escala" numa linha.

## 3.5.0 — importar a escala 6x1 pelo App
- Equipe › 6x1 › "Importar planilha do mês": Planilha → Conferir → Publicar,
  com escolha do mês (atual ou próximo). Mesmo processo do Dashboard: nomes
  conciliados com cadastros e apelidos, erros que impedem publicar, avisos.
- Sem pendências: publica para a equipe (quem teve mudança recebe o aviso).
  Com pendências: salva o rascunho para resolver no Dashboard.

## 3.4.0 — lembrete com aviso para a equipe
- Em Equipe, o coordenador cria lembrete para alguém da 6x1 (no mês da pessoa)
  ou do Plantão (sino em Totais e Próximos), com Avisar e Repetir; a pessoa
  recebe "Novo lembrete do seu gestor" e o alarme no horário.
- Regra: pode criar quem administra a 6x1 da equipe do destinatário ou o
  Plantão de que ele participa (plantonista de outra equipe).

## 3.3.0 — tela da coordenação
- Hoje do coordenador: números do dia (trabalhando agora, na escala, folga,
  ausentes, de plantão agora, trocas para aprovar); por equipe 6x1,
  Ontem | Hoje | Amanhã por turno com previsão do tempo e o "Agora"; por
  Plantão, Antes · Agora · Depois de cada posto (tocar abre os telefones).
- Trocas: "Histórico da equipe" com aprovadas, recusadas e canceladas.
- Agenda do coordenador sem equipe fixa: Lembretes. Perfil sem avisos do turno.

## 3.2.0 — Hoje do plantonista
- "Seu plantão": de plantão agora (progresso e quanto falta) ou o próximo
  (quanto falta para começar), com a previsão do tempo no horário.
- "Passagem do plantão": antes · agora · depois no meu posto; tocar abre os
  telefones para ligar.
- "Minha semana de plantão": os 7 próximos dias.
- Sem o aviso "Nenhuma jornada 6x1" para quem é plantonista.

## 3.1.1 — previsão com lua no turno da noite
- A previsão já usava só as horas do turno; o ícone agora mostra a lua quando a
  maior parte do turno é de noite (Noite, Madrugada), em vez do sol.

## 3.1.0 — lembretes que avisam e se repetem
- Lembretes da Agenda viram push: "Avisar" no modal (sem aviso, no horário,
  5 min antes — padrão —, 15 min, 1 h, 1 dia antes; dia inteiro às 08:00).
- Lembrete atribuído pelo gestor avisa na hora em que é criado.
- "Repetir": todo dia, seg a sex, dias escolhidos (D S T Q Q S S) ou datas
  específicas, até uma data final (padrão 3 meses; até 180 por vez).

## 3.0.2 — troca de conta sem erro
- Sair e entrar com outra conta não mostra mais "A conexão com o Firestore foi
  reiniciada" (os ouvintes ignoram o encerramento do logout e os erros da
  sessão anterior são apagados ao entrar).

## 3.0.1 — modal de lembrete
- Modal de lembrete redesenhado: Salvar sempre visível (só o meio rola), título
  em destaque, "Em um horário | Dia inteiro", "Das … até …", descrição e
  repetição recolhidas; no celular, folha presa embaixo que cabe na tela.

## 3.0.0 — notificações no celular
- Push ligado: trocas 6x1 e de Plantão, escala publicada/alterada.
- Avisos do turno: "Você trabalha hoje", ponto de entrada/saída, intervalo por turno.
- Avisos de folga (véspera e no dia); aviso para quem aprova a troca 6x1.
- Conta do setor (ex.: celular do NOC); previsão do tempo no turno.
- Versão numerada e aviso de atualização confiável; aviso de instalar só uma vez.

## 2.x — App do colaborador e da coordenação
- Agenda, Trocas (6x1 e Plantão), Plantão multi-posto, visão do coordenador,
  aprovação de trocas e importação de Plantão pelo App.

## 1.x — Escala 6x1 e Dashboard
- Importação e publicação da escala 6x1, Dashboard de administração, regras do Firestore.
