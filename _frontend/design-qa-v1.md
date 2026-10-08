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
| 07 — nova vistoria | `ImovelNovoScreen` | cadastro em duas etapas, counters e upload futuro sinalizado |
| 08 — revisar ambientes | `PlanoScreen` | lista editável, adicionar/renomear/remover, persistência via `PUT /roteiro` |
| 09 — fotografar ambientes | `AmbientesScreen` | card de progresso teal, etapas, percentual e grade de ambientes |
| 10 — captura | `CapturaScreen` | conversa guiada, evidências enviadas, input nativo de câmera/galeria |
| 11–12 — câmera | `CapturaScreen` + `CameraPermissionSheet` | permissão e fallback nativo; overlay de câmera não é falsificado no browser |
| 13 — analisar | `GerandoScreen` | progresso real por foto/ambiente, retry e transição baseada em status |
| 14 — verificar | `ChecklistScreen` | card de resumo, apontamentos agrupados e limitações da IA visíveis |
| 15 — verificação guiada | `VerificacaoScreen` | conversa, foto com área marcada e decisões persistidas |
| 16 — vistoria conferida | `VerificacaoScreen` | estado concluído e formalização pelo endpoint existente |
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
- A validação visual foi feita no browser local disponível e nos gates automatizados. A matriz completa de screenshots nos três breakpoints exatos `390/768/1440` depende de executar o QA em um navegador com controle explícito de viewport; não é declarada como concluída aqui.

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

Os fluxos que dependem de API permanecem cobertos pelos E2E existentes; não
foi iniciado backend local nesta rodada nem foram simulados resultados de
produção.
