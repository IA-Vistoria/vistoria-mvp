# QA visual independente — protótipo V1

Data: 2026-10-08

## Escopo

Conferência do frontend real contra `prototipo/v1/`, usando o `GUIA-HANDOFF-DEV.md` como referência visual. A implementação preserva o fluxo cliente existente e não altera o contrato do backend.

## Evidências verificadas

| Referência | Implementação | Resultado |
|---|---|---|
| 01 — login | `AuthForm` | superfície clara, campos arredondados, CTA teal e separador do Google |
| 02–04 — onboarding | `OnboardingScreen` | três estados claros, arte CSS responsiva, pular e avanço preservados |
| 05–06 — início | `HomeScreen` | estado vazio em lavanda, CTA de nova vistoria e histórico em cards |
| 07 — nova vistoria | `ImovelNovoScreen` | ficha sem escolha duplicada de cômodos; memorial futuro sinalizado |
| 08 — revisar ambientes | `PlanoScreen` | lista editável, adicionar/renomear/remover, persistência via `PUT /roteiro` |
| 09 — fotografar ambientes | `AmbientesScreen` | card de progresso teal, etapas, percentual e grade de ambientes |
| 10 — captura | `CapturaScreen` | conversa guiada, evidências enviadas, input nativo de câmera/galeria |
| 11–12 — câmera | `CapturaScreen` + `CameraPermissionSheet` | permissão e fallback nativo; overlay de câmera não é falsificado no browser |
| 13 — analisar | `GerandoScreen` | progresso real por foto/ambiente, retry e transição baseada em status |
| 14 — verificar | `ChecklistScreen` | card de resumo, apontamentos agrupados e limitações da IA visíveis |
| 15 — verificação guiada | `VerificacaoScreen` | conversa, foto com área marcada e decisões persistidas |
| 16 — vistoria conferida | `ChecklistScreen` | estado conferido e formalização pelo endpoint existente |
| 17 — relatório | `RelatorioScreen` | card lavanda, métricas, apontamentos e download do PDF real |

## Critérios técnicos

- Tokens principais seguem os valores do V1: `#14211F`, `#64746F`, `#E8E8E3`, `#0F766E`, `#1E9A88`, `#0B5B54`, `#F5F5F2` e lavanda `#ECE9FB`.
- Não foram encontrados glifos funcionais/emoji nas telas funcionais revisadas; a iconografia usa `lucide-react`.
- Alvos de toque principais mantêm mínimo de 44px.
- Foi adicionado `prefers-reduced-motion: reduce` e não foi introduzido `backdrop-filter`.
- O screenshot manual do frontend local confirmou a composição clara do acesso/cadastro em viewport de navegador disponível no ambiente.
- Testes de componente cobrem os estados críticos de roteiro, ambientes, análise, checklist, verificação e relatório.

## Limitações aceitas

- O backend atual só possui `ROLE_CLIENTE`; o V1 não cria fluxo de engenheiro.
- O contrato atual não possui cliente, data/agendamento, memorial/planta ou compartilhamento; esses elementos permanecem fora do fluxo ativo e são sinalizados como construção futura onde aparecem.
- A câmera real é responsabilidade do navegador/dispositivo. O frontend usa `capture="environment"` e galeria, sem inventar preview ou permissão que o browser não concedeu.
- A matriz autenticada de 01–10 e 13–17 foi capturada em `390×844`, `768×1024` e `1440×900` no navegador local; 11–12 dependem da câmera nativa e não têm paridade pixel a pixel no desktop.

## Continuação — superfícies de suporte

Em 2026-10-08, as rotas secundárias reais também foram harmonizadas com o
shell V1:

| Rota/componente | Resultado |
|---|---|
| `/perfil` | Identidade do cliente, itens futuros honestos, aviso de limite do produto e logout com alvo acessível. |
| `/relatorios` | Estados de carregamento/erro/vazio/lista, ícone semântico e abertura do relatório formalizado. |
| `/recuperar-senha` e `/reset-password` | Campos e ações no shell V1, confirmação neutra e erro sem enumeração de conta preservados. |
| `CameraPermissionSheet` | Modal nomeado, ícone semântico, ações preservadas e layout responsivo. |

O teste Playwright `_frontend/e2e/v1-responsive.spec.ts` foi executado com
viewports exatos de `390x844`, `768x1024` e `1440x900`: 3 cenários aprovados,
sem overflow horizontal, com fundo computado `rgb(245, 245, 242)`, texto
`rgb(20, 33, 31)` e botão principal acima do alvo mínimo de 44px.

O acesso Google também permanece visível quando `/api/config` não está
disponível, mas em estado desabilitado e com explicação explícita. Com
`googleClientId` configurado, o componente oficial do Google Identity Services
continua sendo usado; não há autenticação simulada no fallback local.

Naquela rodada, os fluxos que dependem de API ainda eram cobertos apenas pelos
E2E existentes. A rodada final abaixo acrescentou backend local `demo`/`mock`
e stacks E2E isoladas; não foram simulados resultados de produção.

## Reavaliação após defeitos encontrados na V1

Referência: `prototipo/v1/telas/01-login.png` a `17-relatorio.png` e HTML navegável. O contorno de telefone dos PNGs não integra a interface web. Esta medição usa sessão sintética autenticada, sem chamar IA, OCI ou produção.

## Telas 08 e 09 — primeira fatia

| Severidade | Achado | Correção | Evidência em 2026-10-08 |
| --- | --- | --- | --- |
| P1 resolvido | Card do roteiro encolhia e recortava campos: `scrollHeight - clientHeight` chegou a 1857 px em 390×844 com 30 ambientes. | Card não encolhe no corpo rolável; linhas e inclusão separados, conforme 08. | `e2e/v1-authenticated-layout.spec.ts`: 390, 768 e 1440 px, diferença ≤1 px e último campo alcançável. |
| P1 resolvido | Hero de ambientes cortava a ação: 57 px de conteúdo oculto em 390×844. | Hero não encolhe; anel posicionado dentro dele; endereço pode quebrar linha. | Mesmo E2E: anel e ação contidos no card, sem overflow horizontal nas três larguras. |
| P2 resolvido | Texto do roteiro prometia salvar para o “dia da chave”, sem agendamento no backend. | Ação honesta “Salvar e sair”, mantendo `PUT /roteiro` e retorno ao início. | `PlanoScreen.test.tsx` (3 cenários), contrato enviado ao serviço intacto. |
| P2 resolvido | Todos os ambientes pendentes tinham borda ativa, e ambientes fotografados não podiam ser revisitados. | Só o próximo pendente é realçado; cartões com foto permitem revisita; estados de análise continuam derivados da API. | `AmbientesScreen.test.tsx` (3 cenários). |
| P2 resolvido | Cadastro afirmava ler memorial/planta embora a função esteja desabilitada. | Mensagem explicita a limitação e mantém questionário funcional. | `ImovelNovoScreen.test.tsx`. |

Comparação visual manual de 08 e 09 em 390×844 feita com resposta autenticada sintética. As estruturas de cabeçalho, orientação, lista, adição, CTA, hero e grade seguem os PNGs. O endereço na tela 09 usa o campo real da API, sem inventar nome da moradora ou separar componentes inexistentes do endereço. As demais telas e estados ainda **não estão aceitos** por este documento.

## Rodada 2 — comparação autenticada e conversa guiada

As capturas sintéticas reproduzíveis são produzidas por `e2e/v1-authenticated-layout.spec.ts`
com `V1_QA_SCREENSHOTS=1`; ficam em `/tmp/v1-qa-<tela>-<largura>.png` e não
contêm dados reais. Os testes de fluxo autenticado, por sua vez, usam o backend
Spring local em perfil `demo`/IA `mock` — não OCI nem produção. Os PNGs da V1
são comparados sem a moldura ilustrativa do telefone.

| Telas | Diferença encontrada e correção | Verificação |
| --- | --- | --- |
| 01 | Google passou a ficar no bloco principal após login; quando falta configuração, permanece visível e indisponível, não simulado. O SVG horizontal original substituiu a marca aproximada em CSS. | Testes de `AuthForm`/`BrandMark` e screenshot local de 390 px. |
| 02–04 | Arte e navegação de três passos preservadas; fundo lavanda e posição da arte seguem V1. Badges que colidiam com a lente foram reposicionados. Texto que dizia “enviado” sem envio real foi removido. | Teste de `OnboardingScreen` e capturas 390/768/1440; E2E mede ausência de colisão. |
| 05–06 | Cabeçalho com ícone SVG original, estado vazio, cartões de andamento e navegação inferior foram ampliados para a hierarquia V1. Percentual deixou de ser fixo por status; filtros Ativas/Concluídas funcionam. Link de exemplo e “agendadas” sem conteúdo real não aparecem. | Teste de `HomeScreen`, capturas 390/768/1440 e E2E de progresso/rolagem. |
| 07 | Fluxo de duas etapas foi reunido na ficha da V1. Cliente vem da sessão, tipo continua por exigência do contrato; data e leitura de memorial são explicitamente futuras. | E2E de criação real/galeria e matriz 390/768/1440; campos inferiores acessíveis por rolagem. |
| 08 | Orientação não atribui leitura de documento inexistente à IA; linhas, inclusão, atalhos e CTA seguem a referência. | E2E com 30 ambientes, último alcançável e sem recorte em 3 larguras. |
| 09 | Hero e anel contidos; cartões distinguem próximo ambiente, foto enviada e análise. | E2E com 9 ambientes e contenção de anel/ação em 3 larguras. |
| 10 | Orientação `mensagemGuiada` confiável é reconstituída por ID da foto após recarga; status, miniatura, erro/retry e botão de galeria separados da câmera. Avatar SVG original; não há chat livre. | Testes de `CapturaScreen`; E2E sintético em 3 larguras e upload/análise reais pelo backend demo, inclusive após reload. |
| 11–12 | O HTML ilustrativo supõe flash, enquadramento e qualidade automática que a API do navegador/backend atual não garante; o produto usa câmera nativa com `capture=environment` e galeria sem `capture`. | Contrato de input em teste unitário; sem declaração falsa de “luz boa” ou disparo automático. |
| 13 | Card de análise ganhou anel e hierarquia V1; percentual vem das imagens `CONCLUIDA`, erro não mostra 100%. | E2E de estado processando em 3 larguras e teste de falha. |
| 14 e 16 | Hero com anel pendente/check, contagem por `manifestacoes` e decisão visível no item; só formaliza após revisão. | E2E de pendente/conferido e endereço longo em 3 larguras; teste unitário de formalização. |
| 15 | Foto autenticada, área marcada quando existente, mensagem contextual e escolhas específicas para umidade/fissura sobre três decisões persistidas; imagem indisponível bloqueia resposta e permite retry. | E2E de foto/opções em 3 larguras e testes de `VerificacaoScreen`. |
| 17 | Apontamentos em cartões com localização e decisão, PDF habilitado só após formalização; contestação legada não aparece como confirmação. | E2E de relatório em 3 larguras, teste unitário e fluxo de PDF real. |

### Diferenças intencionais ainda abertas

- Agendamento, leitura de memorial/planta e envio à construtora exigem contratos
  de backend novos; a V1 os ilustra, mas o app não os declara operacionais.
- Flash, zoom e overlay de câmera nativos dependem do dispositivo/browser.
  A qualidade exposta pela API pode guiar recaptura, mas a prévia demo não
  interpreta os pixels da foto; avaliação real depende do provedor de IA.
- A referência 15 desenha perguntas livres/específicas por defeito; o backend
  atual persiste exatamente três decisões (`CONCORDO`, `CONTESTO`,
  `CONTEXTO_ADICIONAL`). Agora umidade/fissura usam escolhas específicas e
  texto de contexto persistido; tipos desconhecidos preservam o fallback.
  Não há chat livre nem a sequência simulada de vários defeitos numa foto.
- Este QA não é aceite pixel a pixel das 17 telas: 11–12 não podem ser
  reproduzidas no desktop, e estados de autenticação/câmera de provedores
  externos ainda dependem de revisão visual independente no dispositivo final.
  As limitações não bloqueiam o
  fluxo funcional validado, mas impedem declarar paridade integral.

## Fechamento técnico local

- `npm run lint`: passou.
- `npm test`: 108 testes em 24 arquivos, todos passaram.
- `npm run build` e `npx tsc --noEmit`: passaram.
- `./mvnw test`: 629 testes, 0 falhas/erros, 1 ignorado; build passou.
- Playwright: 154 cenários passaram em conjunto, com 142 do fluxo principal no
  backend demo/mock e 12 especializados nas stacks isoladas de Google E2E,
  caixa postal local e falha simulada da IA. A execução indiscriminada sem
  essas stacks falha por ausência dos serviços nas portas 8181/8182 e do
  mailbox; cada grupo foi repetido no seu ambiente previsto e passou.
- Após substituir os ícones de marca/avatar pelos SVGs oficiais, a matriz
  visual autenticada foi repetida: 84/84 verificações passaram nos três
  viewports e nos dois perfis de navegador. A prova com backend real de demo
  confirmou que uma `mensagemGuiada` de foto enviada aparece na captura e
  continua após recarga, sem campo de chat livre.

O teste local usa `localhost:8180` como origem padrão porque o servidor Next
de desenvolvimento bloqueia HMR vindo de `127.0.0.1` sem configuração extra.
Isso não muda a origem ou o roteamento de produção. Nenhum backend de
produção, OCI ou conta Google real foi usado. O subchat solicitado para uma
revisão visual independente adicional encerrou por limite de uso, sem parecer;
o aceite final no dispositivo físico permanece aberto. Não houve push,
merge ou deploy nesta rodada.

## Revisão final da duplicação e da conversa — 2026-10-08

O pedido posterior do usuário prevalece sobre a composição literal da tela 07:
os controles de cômodos foram retirados do cadastro. A criação envia o menor
roteiro inicial compatível com o contrato atual e leva à tela 08, o único editor
de ambientes. A tela 08 agora oferece atalhos para quartos, banheiros, suíte,
área de serviço e sacada, com nomes únicos ao repetir cômodos. O memorial
continua desabilitado e não há promessa de leitura automática.

O GET da análise individual agora devolve `qualidade` e
`orientacaoNovaCaptura` já produzidas no backend. Se a última visão geral for
insuficiente, a conversa prioriza essa instrução e o próximo envio é de
`VISAO_GERAL`, não de `DETALHE`. Depois de uma foto suficiente, a ação volta
para detalhes. A miniatura carregada tardiamente reposiciona a orientação
final. Em 15, respostas para umidade/fissura são específicas mas continuam
limitadas às decisões existentes; nenhum chat livre foi introduzido. Datas
UTC sem offset são apresentadas no fuso de São Paulo, inclusive no PDF.

Validação desta revisão, na worktree `codex/v1-fidelidade-visual`:

- Frontend: `npm run lint` e `npm run build` passaram; `npm test` passou com
  123 testes em 24 arquivos.
- Backend: `./mvnw test` passou com 633 testes, 0 falhas/erros, 1 ignorado.
- E2E principal com frontend/backend empacotados e IA demo: 146/146 passaram
  em Chromium desktop e móvel. A recaptura foi testada fim a fim, inclusive
  o retorno ao botão de detalhe após a foto suficiente. Mais 2/2 cenários
  focados de imóvel comercial passaram nos dois perfis.
- Capturas reproduzíveis das telas 07, 08, 10 e 15 em 390/768/1440 px foram
  inspecionadas contra os PNGs de `prototipo/v1/telas/`. Os 12 cenários de
  layout passaram; 08 com 30 ambientes permitiu alcançar o último campo,
  sem corte ou overflow horizontal.

Diferenças honestas que permanecem: a prévia `localhost:8180` usa
`MockIaIntegrationService`, que gera cenários predefinidos conforme o ID da
foto e **não interpreta os pixels**. Portanto, a personalização da interface
e a persistência estruturada estão comprovadas, mas o conteúdo de IA real
e sua qualidade variam apenas quando houver provedor real configurado e
testado separadamente. As telas 11–12 seguem dependentes da câmera física;
agendamento, leitura de memorial e envio externo não têm backend nesta V1.
O teste local não equivale a homologação em produção ou aceite pixel a pixel.
Nenhum push, merge ou deploy de produção foi feito nesta revisão; somente a
prévia local `localhost:8180` foi reconstruída.

Uma revisão independente do diff identificou quatro lacunas, tratadas antes
do fechamento desta rodada:

- “Contestar com motivo” permite texto próprio para umidade/fissura e grava
  `CONTESTO`, distinto de “Outra observação” (`CONTEXTO_ADICIONAL`). O E2E
  confirma a persistência real sem introduzir chat livre.
- A decisão de recaptura usa o maior ID de foto de visão geral, pois a ordem
  do array da API não é garantida. Teste com fotos invertidas cobre reload.
- Sala, cozinha e escritório receberam atalhos tipados no editor. Testes de
  componente e E2E comercial verificam o payload efetivamente salvo.
- A criação passou a preencher o horário a partir do `Clock` UTC; o callback
  JPA preserva esse valor e usa UTC quando não houver data. Testes com fuso
  da JVM diferente e relógio fixo cobrem a origem. O frontend/PDF convertem
  apenas na apresentação.

Registros legados de `dataCriacao` são uma limitação real: antes desta revisão,
o callback JPA usava o fuso padrão da JVM e serializava sem offset. Não é
possível distinguir retroativamente uma linha antiga local de uma UTC pelo
valor isolado. Nenhum dado antigo foi regravado ou migrado nesta rodada;
validar/migrar históricos exigirá inventário de ambiente e decisão separada.
