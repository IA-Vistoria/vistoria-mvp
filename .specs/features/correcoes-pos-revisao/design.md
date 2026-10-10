# Correções pós-revisão Design

**Spec**: `.specs/features/correcoes-pos-revisao/spec.md`
**Context**: `.specs/features/correcoes-pos-revisao/context.md`
**Status**: Approved (2026-10-09)

---

## Architecture Overview

Correções locais nos componentes existentes. Nenhuma rota nova, nenhuma migration e nenhum contrato HTTP de sucesso alterado. As mudanças de contrato são só novos erros 409: o PDF fora de RELATORIO_DISPONIVEL e a formalização com apontamento sem resposta. Isso segue as decisões do `context.md`.

As decisões ativas do `STATE.md` foram respeitadas. AD-006 removeu o engenheiro, então o único papel continua ROLE_CLIENTE. AD-007, AD-008 e AD-009 não restringem este escopo.

```mermaid
graph TD
    subgraph Frontend
      V[VerificacaoScreen] --> O[verification-options.ts]
      V --> F[cache de fotos por imagemId]
      C[CapturaScreen] --> M[cache de miniaturas + arquivo local]
      R[ReportsScreen] --> L[listarMinhasVistorias status+page]
    end
    subgraph Backend
      VS[VistoriaService] -->|concluirRelatorio| P[PreLaudoParser + RevisaoAchadoStore]
      VS -->|gerarRelatorioPdf| G[guarda de status]
      PDF[RelatorioPdfService] --> Q[rótulo de status + ambiente insuficiente]
      US[UsuarioService] --> B[BuscaUsuarioPorEmail]
      PRD[PasswordRecoveryDelivery] --> B
    end
```

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `IncompleteReviewException` + handler 409 `INCOMPLETE_REVIEW` | `_backend/.../vistoria/application/exception/IncompleteReviewException.java`, `GlobalExceptionHandler.java:197` | Lançar em `concluirRelatorio` (FORM-01) |
| `PreLaudoParser.parse` e `RevisaoAchadoStore.read` | `_backend/.../vistoria/application/analysis/PreLaudoParser.java:47`, `review/RevisaoAchadoStore.java:24` | Listar apontamentos e respostas; `RevisaoAchado.matches` compara o par (imagem, índice) |
| `cardSimples` | `RelatorioPdfService.java:257` | Mensagem de ambiente com fotos insuficientes (PDF-03) |
| `findByEmail` | `UsuarioRepository.java` | Mantido para a busca exata; soma-se `findByEmailIgnoreCase` derivado pelo Spring Data |
| `manterUltimaOrientacaoVisivel` | `CapturaScreen.tsx:170` | Mesmo padrão de rolagem no `onLoad` da foto da verificação (VER-01) |
| Mocks de rota do Playwright | `_frontend/e2e/v1-authenticated-layout.spec.ts` | Padrão dos E2E novos com API simulada |
| `RelatorioIntegrationSupport.analyzed` | `_backend/src/test/.../vistoria/web/RelatorioIntegrationSupport.java:88` | Base do helper `reviewAll` para os testes que formalizam |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| `GET /api/vistorias/{id}/relatorio/pdf` | Nova guarda de status no `VistoriaService.gerarRelatorioPdf`, depois da autorização (403/404 continuam prioritários) |
| `POST /api/vistorias/{id}/relatorio` | Nova checagem de respostas depois da guarda de status e da idempotência |
| `GET /api/vistorias/minhas` | Front passa a usar `status` e `page`, que já existem |

---

## Components

### Opções da verificação

- **Purpose**: Escolher as opções pela categoria do achado, sem diferenciar maiúsculas e acentos.
- **Location**: `_frontend/src/features/vistoria/verification-options.ts` (novo, extraído de `VerificacaoScreen.tsx:35-62`)
- **Interfaces**:
  - `normalizarTipo(tipo: string): string`: NFD, remove diacríticos, minúsculas.
  - `opcoesParaAchado(achado: AchadoIa): GuidedOption[]`: grupo umidade (umidade, infiltracao, mofo, bolor) antes do grupo fissura (fissura, trinca, rachadura), igual à ordem atual; senão as opções padrão.
- **Reuses**: tipos `AchadoIa`, `DecisaoRevisao`.

### Foto do apontamento na verificação

- **Purpose**: Exibir a foto com marcação, reservar 200 px até carregar e rolar a conversa no `onLoad`.
- **Location**: `_frontend/src/features/vistoria/VerificacaoScreen.tsx` (componente interno `FotoApontamento`).
- **Interfaces**: `FotoApontamento({ url, areaMarcada, localizacao, onCarregada })`.
- **Cache**: `useRef<Map<number, string>>` por `imagemId`. `loadPhoto` reutiliza a URL em cache. Um efeito de desmontagem revoga todas as URLs (VER-06, VER-07).
- **Bolha**: `enviarDecisao(opcao, textoDigitado?)` mostra `opcao.label` quando o contexto é pré-definido e `label: texto` quando é digitado (VER-10).

### Miniaturas da captura

- **Purpose**: Baixar cada miniatura no máximo uma vez e usar o arquivo local nas fotos enviadas pela tela.
- **Location**: `_frontend/src/features/vistoria/CapturaScreen.tsx`.
- **Interfaces**:
  - `miniaturasRef: Map<number, string>` e `pendentesRef: Set<number>`.
  - O efeito de `ids` só busca ids ausentes do mapa e do conjunto.
  - `onFilesSelected` grava `URL.createObjectURL(file)` para o id novo **antes** de `setVistoria`, para o efeito nunca buscar esse id.
  - A limpeza revoga tudo só ao desmontar ou trocar de ambiente.
- **Polling**: `terminaisRef: Set<number>`, com ids cuja análise já voltou CONCLUIDA ou FALHOU. O efeito de consulta pula esses ids (CAP-03).

### Lista de relatórios

- **Purpose**: Listar só formalizados, paginados.
- **Location**: `_frontend/src/features/reports/ReportsScreen.tsx`.
- **Interfaces**:
  - Estado `{ itens, pagina, temMais }`.
  - `carregar(pagina)` chama `listarMinhasVistorias({ status: "RELATORIO_DISPONIVEL", page, size: 20 })`, acrescenta itens e descarta ids repetidos.
  - O botão "Carregar mais" aparece quando `pagina + 1 < totalPaginas`.

### Guarda do PDF

- **Purpose**: Recusar PDF fora de RELATORIO_DISPONIVEL.
- **Location**: `_backend/.../vistoria/application/VistoriaService.java` (`gerarRelatorioPdf`, linha 447).
- **Interfaces**:
  - Lança a nova `RelatorioNaoFormalizadoException`.
  - O handler responde 409 com tipo `urn:vistoria:problem:report-not-formalized` e o detalhe "O relatório só fica disponível depois de formalizado."
- **Reuses**: padrão dos handlers 409 existentes e `ProblemTypes`.

### Conteúdo do PDF

- **Purpose**: Rótulo de status e ambiente com fotos insuficientes.
- **Location**: `_backend/.../vistoria/application/report/RelatorioPdfService.java` (linhas 210 e 224-235).
- **Interfaces**:
  - `rotuloStatus(VistoriaStatus)`: switch exaustivo; RELATORIO_DISPONIVEL → "Relatório formalizado".
  - Ambiente sem achado com fotos todas insuficientes, ou seja, `nivel == INSUFICIENTE` ou, no formato v1, `nivel == null && utilizavel == false`, gera `cardSimples("As fotos deste ambiente não permitiram análise", "A qualidade das fotos não permitiu concluir a análise visual deste ambiente.")`.

### Formalização completa

- **Purpose**: Exigir manifestação em todo apontamento.
- **Location**: `_backend/.../vistoria/application/VistoriaService.java` (`concluirRelatorio`, linha 307).
- **Interfaces**:
  - Mantém a ordem atual: RELATORIO_DISPONIVEL retorna a mesma vistoria e outro estado lança `StaleInspectionException`.
  - Depois, `existeApontamentoSemResposta(vistoria)` compara cada par (imagemId, posição do achado), o mesmo índice usado por `requireFinding`, com `RevisaoAchado.matches`.
  - Se houver pendência, lança `IncompleteReviewException`.

### Busca de usuário por e-mail

- **Purpose**: Uma política única: exata primeiro, depois sem diferenciar maiúsculas se o resultado for único.
- **Location**: `_backend/.../usuario/application/BuscaUsuarioPorEmail.java` (novo).
- **Interfaces**:
  - `Optional<Usuario> buscar(String emailDigitado)`: aplica trim; `findByEmail` exato; senão `findByEmailIgnoreCase`; com exatamente 1 resultado, retorna esse; senão `Optional.empty()` (EMAIL-03, EMAIL-04, EMAIL-06).
  - `List<Usuario> equivalentes(String email)`.
  - `static String normalizar(String email)`: trim e `toLowerCase(Locale.ROOT)`.
- **Dependencies**: `UsuarioRepository` com o método derivado `List<Usuario> findByEmailIgnoreCase(String email)`.
- **Usado por**:
  - `UsuarioService.register`: grava o e-mail normalizado e responde 409 se `equivalentes` não estiver vazio (EMAIL-01, EMAIL-02).
  - `UsuarioService.login`: usa `buscar` (EMAIL-03, EMAIL-06).
  - `UsuarioService.loginComGoogle`: exata, senão equivalentes; qualquer LOCAL resulta em 409; um único GOOGLE é reaproveitado; nenhum cria conta com e-mail normalizado (EMAIL-05).
  - `PasswordRecoveryDelivery.deliver`: usa `buscar` (EMAIL-04). `PasswordRecoveryService` passa o e-mail só com trim para a entrega e mantém o minúsculo como chave do limite.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| PDF fora de RELATORIO_DISPONIVEL | 409 problem+json `report-not-formalized` | A tela já não oferece o botão; quem chama a API recebe erro claro |
| Formalização com pendência | 409 `INCOMPLETE_REVIEW` (handler existente) | A tela já leva à verificação antes |
| Cadastro com e-mail equivalente | 409 `EMAIL_ALREADY_EXISTS` (handler existente) | Mensagem "Email já cadastrado" |
| Corrida de cadastro "A@x" e "a@x" | Constraint única sobre o valor normalizado, mapeada para 409 | Uma conta criada |
| E-mail ambíguo de contas antigas | `Optional.empty()`: credencial inválida, sem link | Nenhuma conta errada acessada |
| Foto da verificação falha ao carregar | Comportamento atual (aviso + "Tentar novamente") | Inalterado |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| Testes travam o comportamento antigo do PDF | `DownloadRelatorioIntegrationTest.java:92-98` | Mudança de contrato quebraria a suíte | Usuário autorizou substituir o teste por testes do novo contrato (context.md) |
| Testes formalizam sem responder | `FormalizacaoRelatorioIntegrationTest.java:18-56`, `FormalizacaoTimestampIntegrationTest.java:20`, `RevisaoVistoriaIntegrationTest.java:69`, `DownloadRelatorioIntegrationTest.java:51,71`, `VistoriaServiceTest.java:569` | Quebra com FORM-01 | Helper `reviewAll` no arranjo; asserções mantidas; o teste unitário de "relatório legado sem manifestação" é substituído pelo par recusa e aceite (autorizado) |
| Downloads de PDF em REVISAO_PENDENTE nos testes | `DownloadRelatorioIntegrationTest.java:84-114` | Quebra com PDF-01 | Arranjo passa a responder e formalizar antes do download; 403/404/401 continuam sem formalizar |
| Asserções do texto antigo da UI | `VerificacaoScreen.test.tsx:58-120`, `e2e/relatorio.spec.ts:208-258`, `e2e/v1-authenticated-layout.spec.ts:298` | Quebra com a troca de textos | Atualizar para os textos aprovados (decisão de texto do context.md) |
| Asserção do status cru no PDF | `DownloadRelatorioIntegrationTest.java:58` | Quebra com PDF-02 | Trocar "RELATORIO_DISPONIVEL" por "Relatório formalizado" (decisão do context.md) |
| Captura com efeitos acoplados a `ids` | `CapturaScreen.tsx:96-164` | Fácil reintroduzir downloads repetidos | Teste de componente conta chamadas; E2E conta requisições |
| `RegisterRequestDto` valida `@Email` antes do service | `RegisterRequestDto.java` | Espaço nas pontas vira 422 | Construtores compactos dos records de cadastro, login e recuperação aplicam `strip()` antes da validação |
| jsdom não carrega imagens nem faz layout | testes de VER-01 e VER-02 | Teste de unidade não mede viewport | `fireEvent.load` + espião de `scrollTop` no Vitest; viewport real no E2E |

---

## Tech Decisions (only non-obvious ones)

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Onde fica a política de busca por e-mail | Serviço de aplicação `BuscaUsuarioPorEmail` | AGENTS.md: persistence sem regra de negócio. Alternativas descartadas: método default no repository (regra na persistência) e coluna normalizada com migration (o usuário recusou migrar dados) |
| Erro do PDF fora do estado | Exceção nova `RelatorioNaoFormalizadoException` | `StaleInspectionException` traz uma mensagem errada para o caso |
| Testes E2E novos com API simulada | `page.route` como em `v1-authenticated-layout.spec.ts` | Rodam no CI dentro de `check-browser.sh` sem depender do backend real |

Nenhuma decisão de nível de projeto nova; o `STATE.md` não recebe AD nesta feature.
