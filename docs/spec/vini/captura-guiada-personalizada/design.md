# Captura guiada personalizada por achado da IA — Design

**Spec**: `docs/spec/vini/captura-guiada-personalizada/spec.md`
**Status**: Draft — aguardando autorização pra iniciar implementação

## Decisão 1 — Endpoint dedicado, não crescer `VistoriaResponseDto`

`VistoriaResponseDto` hoje já é grande e testado (`VistoriaControllerTest`,
`VistoriaServiceTest`, contrato consumido em várias telas). Embutir o
resultado por imagem nele:

- Infla o payload de `GET /api/vistorias/{id}` (chamado várias vezes no
  fluxo) mesmo quando ninguém precisa do detalhe por imagem.
- Aumenta o raio de regressão de qualquer mudança nesse DTO.

Decisão: criar um endpoint novo, seguindo o padrão que já existe pra
`/imagens/{imagemId}/conteudo`:

```
GET /api/vistorias/{vistoriaId}/imagens/{imagemId}/analise
@PreAuthorize("hasRole('CLIENTE')")
```

Resposta (DTO novo, `ImagemAnaliseResponseDto`):

```java
public record ImagemAnaliseResponseDto(
    Long imagemId,
    StatusAnaliseImagem statusAnalise,
    String resumoGeral,              // null se não concluída
    List<AchadoResponseDto> achados  // vazio se não concluída ou sem achados
) {
    public record AchadoResponseDto(
        int indice,
        String tipo,
        String descricao,
        String gravidade,            // nome do enum, ou null se não normalizado
        String confianca,
        String localizacao,
        String mensagemGuiada,
        AreaMarcadaDto areaMarcada   // null se a IA não teve confiança de localizar
    ) {}
    public record AreaMarcadaDto(double x, double y, double largura, double altura) {}
}
```

Por que um DTO novo e não reaproveitar `AnaliseVistoria.AchadoIa`
diretamente: o `web` deve ter seu próprio contrato HTTP, independente do
formato interno da camada de aplicação (`AGENTS.md`, seção 7) — se o
formato interno mudar (ex: novo campo de depuração), o contrato exposto
não muda sozinho.

## Decisão 2 — Leitura pura, nunca disparar/esperar análise

`ImagemAnaliseService.obterResultado()` já existe, mas ela **dispara**
a análise se estiver `PENDENTE`/`FALHOU` e **espera até 90s** se estiver
`PROCESSANDO` — foi desenhada pra montagem final, onde esperar é
aceitável. Usar esse método aqui bloquearia a requisição HTTP da tela de
captura por até 90 segundos, o que é inaceitável numa tela que já faz
polling.

Decisão: o novo caso de uso (`VistoriaService.buscarAnaliseImagem`) só
lê o estado atual de `ImagemVistoria` (via `ImagemVistoriaRepository`,
reaproveitando o padrão de ownership já usado em `buscarEvidencia`) e
desserializa `analiseJson` **se e somente se** `statusAnalise ==
CONCLUIDA`. Nunca chama `ImagemAnaliseService.processar()` nem
`obterResultado()`. Se ainda não concluiu, responde com achados vazios —
quem decide reenviar a pergunta é o polling do próprio cliente.

A desserialização de `analiseJson` já existe em
`ImagemAnaliseService.deserializar(String)` (privado). Extrair esse
trecho pra um pequeno componente compartilhado (ex:
`ObservacaoImagemCodec`) usado pelos dois lugares, em vez de duplicar a
lógica de parsing — decisão a confirmar no T1 olhando o tamanho real do
método.

## Decisão 3 — Seleção do achado a mostrar: função pura no frontend

Em vez de o backend decidir "qual é a instrução", o backend só expõe os
dados (achados com confiança e gravidade); o frontend decide qual
mostrar e como formatar. Função pura, testável sem renderizar componente
(mesmo padrão de `room-plan.ts`):

```ts
// features/vistoria/guided-hint.ts
export function escolherAchadoGuia(
  analises: ImagemAnaliseResponse[], // uma por foto da visão geral enviada
): AchadoResponse | null {
  const relevantes = analises
    .flatMap((a) => a.achados)
    .filter((achado) => achado.confianca === "MEDIA" || achado.confianca === "ALTA");
  if (relevantes.length === 0) return null;
  return relevantes.sort((a, b) =>
    comparaGravidade(b.gravidade, a.gravidade) || a.indice - b.indice,
  )[0];
}
```

Por que no frontend e não no backend: é uma regra de apresentação (qual
mensagem mostrar no chat), não uma regra de negócio da vistoria — manter
no frontend evita crescer o contrato HTTP com uma decisão de UX, e é
mais fácil de testar/ajustar sem tocar no backend.

## Decisão 4 — Polling na `CapturaScreen`, com teto curto e cancelamento

Reaproveitar o padrão de polling já usado em `AmbientesScreen.tsx`
(intervalo de ~2-4s via `setInterval`), mas com teto próprio de ~20s
(menor que o teto de 90s do backend, porque aqui é um aprimoramento, não
um requisito de conclusão). Fluxo em `CapturaScreen`:

1. Após `onFilesSelected` da etapa 1 resolver (fotos já enviadas), guardar
   os `imagemId`s retornados.
2. Mostrar a mensagem de transição atual ("Fotos registradas...") e, em
   paralelo, iniciar o polling de `buscarAnaliseImagem` pra cada id.
3. A cada tick: se todas concluíram (ou o teto de tempo bateu), parar o
   polling e decidir a mensagem da etapa 2 via `escolherAchadoGuia`.
4. Se o componente desmontar ou o usuário já tiver avançado de tela
   antes do polling concluir, cancelar o timer (`useEffect` cleanup) —
   nunca aplicar uma instrução atrasada sobre uma tela que já mudou.

Sem `areaMarcada` renderizada nesta primeira versão — mostrar só o texto
de `mensagemGuiada`. Destacar a área na própria captura é uma melhoria
visual de segunda fase, fora do escopo mínimo que resolve o problema
relatado.

## Decisão 5 — Paridade do mock

`MockIaIntegrationService` precisa produzir `mensagemGuiada` e
`confiancaNormalizada` de forma determinística (por `imagemId % 4`, como
já faz hoje pros outros campos) pra essa feature ser testável e
demonstrável no profile `demo`/`test` sem custo de IA real. Primeira
tarefa do T1 é confirmar isso lendo o mock atual; se faltar, é um ajuste
pequeno e local a ele, não uma mudança de contrato.

## Risco aceito e mitigação

Pesquisa (ver conversa anterior) aponta risco de alucinação em cascata
em fluxos multi-turno guiados por IA. Mitigação já incorporada no
design: gate de confiança (`MEDIA`/`ALTA` apenas) e fallback sempre
disponível pro script genérico — uma leitura de baixa confiança nunca
chega a influenciar o que é mostrado.
