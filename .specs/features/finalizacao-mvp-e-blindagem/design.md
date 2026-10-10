# Finalização e Blindagem do MVP Design

**Spec**: `.specs/features/finalizacao-mvp-e-blindagem/spec.md`  
**Status**: Approved

---

## Architecture Overview

O design aborda a blindagem em quatro camadas integradas: segurança web (CORS), controle de persistência e transações (cotas e download de PDF sem UnexpectedRollbackException), calibração de inferência de IA (resultado de ambiente desacoplado de indícios de baixa confiança e poeira) e resiliência de interface mobile (timeout no fetch, telas sem beco sem saída e safe area no iOS).

```mermaid
graph TD
    A[Cliente Web / Mobile] -->|CORS OPTIONS / DELETE| B[SecurityConfig]
    A -->|Upload de Foto| C[VistoriaService.uploadImagem]
    C -->|Verifica Cotas: max 30/amb, 120/total| D[EvidenceFileValidator & StorageService]
    A -->|Download PDF Concorrente| E[VistoriaService.gerarRelatorioPdf]
    E -->|Transação isolada de persistência| F[salvarComControleConcorrencia]
    G[VistoriaAnalysisProcessor] --> H[ResultadoAnaliseCalculator]
    H -->|Filtra sujeira e exige confiança MEDIA/ALTA| I[AnaliseVistoria.AmbienteResultado]
    A -->|apiFetch com timeout 30s| J[api.ts HTTP Client]
```

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --- | --- | --- |
| `SecurityConfig` | `_backend/src/main/java/br/com/vistoriapredial/config/security/SecurityConfig.java` | Atualizar métodos permitidos no CorsConfiguration |
| `VistoriaService` | `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java` | Incluir validação de cotas em `uploadImagem` e desacoplar transação externa em `gerarRelatorioPdf` |
| `ResultadoAnaliseCalculator` | `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/analysis/ResultadoAnaliseCalculator.java` | Ajustar filtros de severidade e confiança no método `calcularAmbiente` |
| `apiFetch` | `_frontend/src/lib/api.ts` | Integrar AbortSignal.timeout na chamada nativa do fetch |
| `prepararFoto` | `_frontend/src/features/vistoria/photo-prep.ts` | Adicionar suporte e instrução preventiva para fotos HEIC |
| `.screen__footer` | `_frontend/src/app/globals.css` | Adicionar suporte nativo à safe-area-inset-bottom |

### Integration Points

| System | Integration Method |
| --- | --- |
| Spring Security | Modificação declarativa no Bean `corsConfigurationSource` |
| Spring Data JPA / H2 & Oracle | Isolamento transacional na gravação do PDF em `VistoriaService` |
| Dominio da Vistoria | Exceção de negócio `QuotaExcedidaException` mapeada no `GlobalExceptionHandler` |
| Fetch API do Browser | Configuração de signal e timeout com tratamento de ProblemDetail |

---

## Components

### SecurityConfig
- **Purpose**: Garantir que requisições cross-origin com métodos DELETE e PATCH sejam autorizadas pelo CORS.
- **Location**: `_backend/src/main/java/br/com/vistoriapredial/config/security/SecurityConfig.java`
- **Interfaces**:
  - `corsConfigurationSource(): CorsConfigurationSource`
- **Dependencies**: Spring Security, Spring Web
- **Reuses**: Configuração preexistente de origens e headers.

### VistoriaService (Cotas e Download de PDF)
- **Purpose**: Validar limites quantitativos de fotos por ambiente e vistoria e orquestrar download de PDF concorrente sem contaminação transacional.
- **Location**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`
- **Interfaces**:
  - `uploadImagem(Long, Usuario, RegistrarEvidenciaCommand, MultipartFile): Vistoria`
  - `gerarRelatorioPdf(Long, Usuario): RelatorioPdfDownload`
- **Dependencies**: `VistoriaRepository`, `StorageService`, `EvidenceFileValidator`, `RelatorioPdfService`
- **Reuses**: Métodos de controle de concorrência e persistência existentes.

### ResultadoAnaliseCalculator
- **Purpose**: Computar o resultado de aprovação de ambientes e do imóvel filtrando poeira e não reprovando por achados de baixa confiança.
- **Location**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/analysis/ResultadoAnaliseCalculator.java`
- **Interfaces**:
  - `calcular(List<ImagemAnalise>): ResultadoCalculado`
- **Dependencies**: Records de `AnaliseVistoria`
- **Reuses**: Lógica pura determinística já estruturada.

### ApiClient (api.ts)
- **Purpose**: Prover cliente HTTP com timeout automático e cancelamento de requisições penduradas.
- **Location**: `_frontend/src/lib/api.ts`
- **Interfaces**:
  - `apiFetch<T>(endpoint: string, options?: ApiRequestInit): Promise<T>`
- **Dependencies**: Web Fetch API, `AbortSignal`
- **Reuses**: Tratamento padrão de RFC 9457 e gerenciamento de sessão existente.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| --- | --- | --- |
| Envio de foto além de 30 fotos no ambiente | HTTP 422 com `urn:vistoria:problem:quota-exceeded` | Usuário recebe alerta claro informando que o cômodo atingiu o limite de fotos |
| Envio de foto além de 120 fotos na vistoria | HTTP 422 com `urn:vistoria:problem:quota-exceeded` | Usuário é orientado a concluir a vistoria com as fotos atuais |
| Concorrência no primeiro download de PDF formalizado | Conflito otimista é tratado fora da transação externa, recarregando o PDF recém-gerado | Ambas as requisições recebem o PDF com sucesso (HTTP 200) |
| Timeout de 30s em requisição do frontend | Captura de `TimeoutError` convertida para erro amigável | Usuário vê aviso de conexão instável com botão de tentar novamente |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| --- | --- | --- | --- |
| UnexpectedRollbackException em chamada de PDF concorrente | `VistoriaService.java:741` | Erro 500 para cliente ao baixar PDF | Remover `@Transactional` do método de coordenação `gerarRelatorioPdf` e manter transação apenas no método de persistência |
| Rejeição de CORS DELETE em produção | `SecurityConfig.java:73` | Falha ao excluir foto ou conta no browser | Adicionar explicitamente DELETE aos métodos permitidos do CorsConfiguration |
| Reprovação de entrega de chaves por falso positivo | `ResultadoAnaliseCalculator.java:58` | Atrito severo na entrega do imóvel | Exigir confiança MEDIA ou ALTA para reprovação técnica |

---

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Quota de fotos por ambiente e vistoria | 30 por ambiente e 120 no total | Protege contra exaustão de armazenamento e consumo descontrolado de tokens de IA mantendo folga para qualquer imóvel padrão |
| Desacoplamento transacional no PDF | Método `gerarRelatorioPdf` sem `@Transactional` no topo | Evita que o JPA force rollback da transação inteira quando ocorre `OptimisticLockingFailureException` no salvamento do PDF gerado |
| Tolerância a indícios de baixa confiança | Classificar como `APROVADO_COM_RESSALVAS` | Mantém o apontamento no relatório para conferência humana, mas evita reprovação automática baseada em alucinação |
| Timeout padrão do cliente frontend | 30 segundos | Balanceia tolerância a conexões lentas móveis sem deixar a interface congelada |
