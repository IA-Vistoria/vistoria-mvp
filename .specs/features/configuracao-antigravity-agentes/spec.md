# Configuração compartilhada do AntiGravity e dos agentes

## Problem Statement

O projeto possui uma fonte de verdade funcional em `.specs/`, contratos detalhados
para o backend e comandos determinísticos de qualidade. Entretanto, não existe um
`AGENTS.md` na raiz que coordene o trabalho entre backend, frontend, especificações,
skills e validação. A pasta local `.agents/` também está ignorada pelo Git, o que
permite que diferentes máquinas carreguem combinações distintas de skills.

Esta feature torna o fluxo de agentes explícito, compartilhável e verificável sem
copiar para o repositório o conteúdo completo das skills globais do AntiGravity.

## Objetivo

Configurar o Vistoria MVP para que qualquer agente que abra o repositório siga a
`.specs/` como fonte de verdade, escolha uma única skill coordenadora para cada tipo
de trabalho, aplique os gates corretos e respeite os limites de segurança e de
publicação do projeto.

## Escopo

- Criar um contrato raiz conciso para agentes.
- Definir a precedência entre `.specs/`, regras do projeto e skills.
- Definir uma matriz de ativação para especificação, implementação, depuração,
  backend, frontend e encerramento.
- Configurar autonomia contínua para operações locais de desenvolvimento.
- Documentar as skills globais obrigatórias e como verificar a instalação.
- Eliminar do conjunto local as skills redundantes ou incompatíveis com o fluxo
  escolhido, sem apagar código de produto.
- Preservar skills locais realmente específicas do projeto quando elas agregarem
  comportamento não coberto pelo conjunto oficial.
- Vincular alegações de conclusão aos comandos de validação existentes.

## Out of Scope

- Alterar regras de negócio, código do backend ou código do frontend.
- Executar migrations contra banco de produção.
- Usar credenciais reais de OCI, SMTP, Google ou Oracle.
- Fazer push, abrir ou mesclar PR, publicar ou implantar a aplicação.
- Alterar o preset global de outros projetos do AntiGravity.
- Alterar manualmente `.specs/LESSONS.md`.
- Reiniciar, responder ou interferir na conversa de implementação já aberta no
  AntiGravity.

## Assumptions & Open Questions

Open questions: none.

### Premissas aprovadas

- A configuração deve ser compartilhada pelo Git.
- A abordagem deve ser híbrida: contrato versionado e skills coordenadoras globais.
- O caminho global padrão do AntiGravity no macOS é
  `~/.gemini/config/skills`, mas o verificador deve aceitar um diretório alternativo
  para permitir teste isolado.
- A conversa de implementação já aberta pertence a outro fluxo e não deve ser
  alterada por esta feature.

### Questões em aberto

Não há questão funcional bloqueante. A seleção final das skills locais preservadas
será feita de forma conservadora na etapa de planejamento, mantendo apenas aquelas
com responsabilidade distinta e compatível com a stack atual.

## User Stories

- **US-01:** como mantenedor, quero que todo agente encontre um único contrato raiz
  para que o fluxo não dependa da conversa ou da máquina em que foi iniciado.
- **US-02:** como desenvolvedor, quero que novas features, bugs, backend e frontend
  sejam encaminhados às skills corretas para evitar processos concorrentes.
- **US-03:** como responsável pela aplicação, quero limites explícitos para banco,
  credenciais e publicação para impedir efeitos externos não autorizados.
- **US-04:** como pessoa que clona o projeto, quero verificar as dependências do
  AntiGravity com um comando seguro para corrigir rapidamente um setup incompleto.
- **US-05:** como revisor, quero evidência objetiva antes de uma alegação de
  conclusão para distinguir implementação de produto validado.
- **US-06:** como usuário do AntiGravity, quero que trabalho local autorizado siga
  continuamente sem aprovações repetidas, mantendo confirmação apenas para ações de
  alto impacto.

## Requisitos funcionais

### RF-01 — Fonte de verdade e precedência

O contrato raiz deve declarar a seguinte precedência:

1. pedido explícito do usuário;
2. `.specs/` da feature e decisões vigentes em `.specs/STATE.md`;
3. `AGENTS.md` mais próximo do arquivo alterado;
4. skills aplicáveis;
5. convenções gerais do ecossistema.

### RF-02 — Fluxo de feature

Mudança funcional ou arquitetural relevante deve seguir:

`brainstorming → tlc-spec-driven → spec.md → tasks.md → execução → validation.md`.

A fase seguinte só pode começar quando a fase anterior possuir o aceite exigido
pelo fluxo. A `.specs/` deve continuar sendo a fonte de verdade persistente.

### RF-03 — Fluxo de correção

Bug, falha de teste ou comportamento inesperado deve usar diagnóstico sistemático
antes da correção e TDD durante a implementação. Não se pode enfraquecer ou apagar
testes apenas para tornar o gate verde.

### RF-04 — Coordenação por domínio

- Backend Spring/Java/JPA/SQL/Flyway deve ser coordenado por
  `pipeline-revisao-backend`, com `revisor-spring-sql` quando aplicável.
- Frontend React/Next.js/TypeScript deve ser coordenado por
  `pipeline-revisao-frontend`, complementado por `frontend-design` em trabalho
  visual e `vercel-react-best-practices` em código React/Next.js.
- Regras específicas em `_backend/AGENTS.md` e `_frontend/AGENTS.md` permanecem
  válidas em seus respectivos diretórios.

### RF-05 — Validação antes da conclusão

Antes de declarar uma tarefa pronta, o agente deve usar
`verification-before-completion` e executar validação proporcional ao risco. O gate
integrado canônico é `scripts/check-quality.sh`. Comandos direcionados podem ser
usados durante o ciclo, mas não substituem o gate completo quando a mudança cruza
camadas ou quando o aceite exigir o conjunto inteiro.

### RF-06 — Banco e migrations

- Migration aplicada nunca deve ser reescrita; correções usam nova versão.
- H2 em modo Oracle é feedback local, não prova compatibilidade com Oracle.
- SQL específico de fornecedor deve permanecer separado conforme as convenções
  existentes do backend.
- Nenhuma migration ou comando mutável deve ser executado em banco de produção sem
  autorização explícita do usuário.

### RF-07 — Agentes paralelos

Agentes ou chats paralelos só podem ser criados mediante autorização explícita do
usuário. Quando autorizados, cada agente deve receber escopo isolado, base conhecida
e critérios verificáveis; o coordenador deve revisar conflitos e revalidar o conjunto.

### RF-08 — Operações externas

Push, PR, merge, deploy e uso de credenciais ou serviços reais exigem autorização
explícita. Uma autorização histórica registrada na `.specs/` vale apenas dentro dos
limites descritos na própria decisão e não deve ser ampliada por inferência.

### RF-09 — Instalação verificável de skills

O repositório deve conter documentação e uma verificação local que identifiquem, no
mínimo, a presença das skills globais coordenadoras adotadas por esta feature. A
verificação deve falhar com mensagem acionável quando uma dependência estiver
ausente e não deve imprimir segredos ou modificar a instalação automaticamente.

### RF-10 — Ausência de conflito local

O conjunto restaurado por `skills-lock.json` não deve instalar uma segunda skill
coordenadora de TDD, depuração ou fluxo de especificação que concorra com
Superpowers/TLC. Skills específicas de biblioteca ou domínio só devem permanecer
quando tiverem responsabilidade distinta e compatível com o contrato raiz.

### RF-11 — Autonomia local com limites

O projeto `antigravity` deve usar o preset de permissões `Turbo` e a política de
revisão de planos `Always Proceed`, sem alterar o preset global. Uma vez definido o
objetivo pelo usuário, leitura, edição, comandos de build/teste, instalação local já
prevista, geração de artefatos da `.specs/` e commits locais podem seguir sem nova
aprovação enquanto não houver mudança material de escopo.

Regras explícitas com precedência sobre o preset devem continuar bloqueando ou
pedindo confirmação para comandos destrutivos, elevação de privilégio, escrita em
credenciais ou metadados internos do Git, push forçado e efeitos externos como push,
PR, merge, deploy e banco de produção.

## Critérios de aceite

- **AC-01:** dado um agente aberto na raiz, quando ele lê as instruções do projeto,
  então encontra `.specs/` explicitamente definida como fonte de verdade e a ordem
  de precedência completa de RF-01.
- **AC-02:** dada uma nova feature relevante, quando o agente consulta o contrato,
  então encontra o fluxo completo de RF-02 e os pontos de aprovação entre fases.
- **AC-03:** dado um bug, quando o agente consulta a matriz de ativação, então
  diagnóstico sistemático aparece antes de TDD e ambos aparecem antes da alegação de
  conclusão.
- **AC-04:** dada uma alteração backend, frontend ou transversal, quando o agente
  consulta o roteamento, então encontra exatamente uma skill coordenadora por
  domínio e apenas complementos com responsabilidades distintas.
- **AC-05:** dada uma alegação de conclusão, quando a configuração é inspecionada,
  então ela exige evidência recente e aponta `scripts/check-quality.sh` como gate
  integrado canônico.
- **AC-06:** dada uma mudança de schema, quando o contrato é consultado, então ele
  proíbe reescrever migration aplicada, distingue H2 de Oracle e proíbe mutação de
  produção sem autorização explícita.
- **AC-07:** dada uma tentativa de paralelização sem autorização explícita, quando
  as regras são aplicadas, então nenhum agente ou chat adicional é criado.
- **AC-08:** dado um clone sem uma skill global obrigatória, quando o verificador de
  setup é executado, então ele termina com código diferente de zero, nomeia a skill
  ausente e informa como corrigir o ambiente sem alterá-lo.
- **AC-09:** dado o ambiente atual com as skills instaladas, quando o verificador de
  setup é executado, então ele termina com código zero e confirma todas as
  dependências obrigatórias sem revelar valores sensíveis.
- **AC-10:** dado `skills-lock.json`, quando suas entradas são auditadas, então não
  existe uma segunda coordenadora de TDD, depuração ou especificação concorrendo com
  o fluxo definido nesta feature.
- **AC-11:** dado o estado inicial limpo do repositório, quando esta feature é
  implementada, então nenhum arquivo de código de produto é alterado e a conversa
  ativa do AntiGravity não é reiniciada nem recebe comandos.
- **AC-12:** dado o projeto `antigravity`, quando suas permissões são inspecionadas,
  então o preset do projeto é `Turbo`, a revisão de planos é `Always Proceed` e o
  preset global permanece inalterado.
- **AC-13:** dado um fluxo local autorizado de edição, build ou teste, quando o
  agente avança entre especificação, plano, implementação e validação sem mudança de
  escopo, então ele não solicita novas aprovações de etapa.
- **AC-14:** dada uma tentativa de push, merge, deploy, mutação de produção,
  elevação de privilégio ou comando destrutivo, quando a política do projeto é
  aplicada, então a ação é bloqueada ou exige confirmação explícita apesar do preset
  `Turbo`.

## Requisitos não funcionais

- A regra raiz deve ser curta o suficiente para ser lida em toda tarefa e apontar
  para detalhes existentes em vez de duplicá-los.
- O verificador deve funcionar no macOS com `bash` e ferramentas já disponíveis no
  projeto.
- Caminhos dependentes da máquina não devem ser versionados.
- Alterações devem ser reversíveis pelo histórico do Git.
- A configuração não deve depender de acesso à rede para ser auditada.

## Requirement Traceability

| História | Requisitos | Critérios de aceite |
|---|---|---|
| US-01 | RF-01, RF-02 | AC-01, AC-02 |
| US-02 | RF-03, RF-04, RF-07, RF-10 | AC-03, AC-04, AC-07, AC-10 |
| US-03 | RF-06, RF-08 | AC-06, AC-11 |
| US-04 | RF-09 | AC-08, AC-09 |
| US-05 | RF-05 | AC-05 |
| US-06 | RF-08, RF-11 | AC-12, AC-13, AC-14 |
