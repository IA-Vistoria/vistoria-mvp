# Design — configuração compartilhada do AntiGravity e dos agentes

## Decisão

Adotar uma configuração híbrida: o repositório versiona o contrato, a matriz de
ativação, a lista de dependências e o verificador; o conteúdo das skills permanece
na instalação global do AntiGravity ou em dependências locais realmente específicas.

Essa abordagem torna o comportamento observável e compartilhável sem transformar o
repositório da aplicação em um espelho de dezenas de skills externas.

## Alternativas consideradas

### A. Híbrida e enxuta — escolhida

- Regra raiz versionada.
- Skills coordenadoras globais.
- Skills locais somente para responsabilidades específicas.
- Verificador não destrutivo do ambiente.

Vantagens: pouco ruído, atualização simples e regras compartilhadas. Limitação: uma
máquina nova precisa instalar as dependências globais indicadas.

### B. Todas as skills vendorizadas

Vantagem: clone autocontido. Desvantagens: grande volume de arquivos de terceiros,
duplicação de licenças e documentação, atualizações trabalhosas e maior risco de
divergência em relação às versões oficiais.

### C. Apenas configuração local

Vantagem: nenhuma mudança no repositório. Desvantagem: o fluxo não acompanha o Git e
varia entre máquinas, agentes e novas conversas. Não satisfaz o objetivo de uma
configuração compartilhada.

## Componentes

### 1. `AGENTS.md` raiz

Será o roteador, não um segundo manual extenso. Deve conter:

- fonte de verdade e precedência;
- protocolo inicial de leitura;
- matriz de ativação das skills;
- gates por tipo de alteração;
- limites de banco, serviços externos, publicação e paralelização;
- referências a `_backend/AGENTS.md`, `_frontend/AGENTS.md`, `.specs/` e scripts.

### 2. Dependências versionadas

O `AGENTS.md` nomeia as skills obrigatórias e suas responsabilidades; o lock mantém
somente as dependências locais reprodutíveis. Esta feature registra a decisão e a
política de atualização sem caminhos absolutos, credenciais ou cópias das skills.

### 3. Verificador de setup

Um script em `scripts/` verificará a instalação global padrão
`~/.gemini/config/skills/<nome>/SKILL.md`. Ele será somente leitura e retornará:

- código zero quando todas as dependências estiverem disponíveis;
- código diferente de zero, lista objetiva e orientação de instalação quando
  houver ausências.

O caminho poderá ser sobrescrito por variável específica do script para facilitar
teste isolado, sem reutilizar variáveis sensíveis ou nomes reservados do sistema.

### 4. Higiene das skills locais

`skills-lock.json` será reduzido às skills específicas que tiverem papel distinto no
Vistoria MVP. A coordenadora local `tdd` será removida do lock porque concorre com
`superpowers:test-driven-development`. Skills sem relação com a stack ou que exigem
serviço externo não configurado também serão retiradas. A pasta local ignorada será
ajustada de forma não destrutiva durante a instalação; o Git continuará preservando
apenas o lock reprodutível.

Skills oficiais de frontend poderão permanecer no lock quando a versão local e
reprodutível for desejável; nesse caso, o contrato registra que a cópia do workspace
tem precedência, sem criar uma segunda responsabilidade.

### 5. Gates

O verificador de setup valida somente a configuração dos agentes. O gate de produto
continua sendo `scripts/check-quality.sh`. Testes direcionados são adequados durante
RED/GREEN, porém a evidência final deve corresponder ao alcance real da mudança.

### 6. Perfil de autonomia do AntiGravity

Somente o projeto `antigravity` receberá:

- `Permission Preset: Turbo`;
- `Plan Review Policy: Always Proceed`.

O preset global continuará em `Default`, evitando ampliar a autonomia de outros
projetos. Como regras explícitas têm precedência `Deny > Ask > Allow > preset`, o
perfil será complementado por proteções específicas:

- **Deny:** elevação com `sudo`, alterações diretas em `.git/` ou `~/.ssh`, reset
  destrutivo, limpeza forçada e push forçado;
- **Ask:** remoção recursiva, push comum, criação/merge de PR, deploy e comandos de
  migration contra ambientes externos;
- **Allow pelo Turbo:** leitura e escrita no workspace, Maven, npm/npx, testes,
  builds, scripts locais e Git não remoto.

O contrato raiz transformará a autorização inicial do objetivo em autorização
contínua para as fases locais. Uma nova confirmação só será necessária se o escopo
mudar materialmente ou se a ação cruzar um dos limites acima.

## Fluxo operacional

1. O agente lê a regra raiz e o estado relevante em `.specs/`.
2. Classifica a solicitação e seleciona uma única coordenadora.
3. Carrega apenas as skills complementares necessárias.
4. Executa o fluxo da categoria, preservando trabalho existente.
5. Roda os gates proporcionais e registra evidência.
6. Usa verificação antes de afirmar conclusão.
7. Solicita autorização separada para efeitos externos não incluídos no pedido.

## Segurança e reversibilidade

- O verificador não instala, atualiza ou remove conteúdo.
- Nenhum segredo é lido ou impresso.
- O preset global não é alterado.
- Nenhuma migration de produção é executada.
- A limpeza lógica é feita no lockfile versionado; arquivos locais ignorados só são
  removidos após conferir que correspondem às entradas descartadas e podem ser
  restaurados pelo instalador.
- A conversa ativa do AntiGravity não recebe mensagens nem tem sua execução
  reiniciada ou interrompida durante esta configuração.

## Estratégia de validação

- Validar a estrutura e os critérios deste `spec.md` com o validador TLC.
- Executar o verificador contra a instalação real e contra um diretório temporário
  incompleto, comprovando AC-08 e AC-09.
- Auditar o lockfile automaticamente para comprovar AC-10.
- Reabrir as configurações do projeto e conferir preset, revisão e regras explícitas
  para comprovar AC-12 a AC-14.
- Conferir o diff para garantir que nenhum código de produto foi alterado.
- Rodar checagens sintáticas dos scripts modificados.
- Como a implementação não altera produto, não executar o gate completo de produto
  sem necessidade; registrar explicitamente essa decisão na validação.
