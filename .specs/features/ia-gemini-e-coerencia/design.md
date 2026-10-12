# Design — Gemini direto e coerência

## Architecture

`StorageService → GeminiIntegrationService → ObservacaoImagem → análise canônica`

O novo adaptador implementa a porta existente `IaIntegrationService`. Não altera
persistência, autenticação do aplicativo ou provedor OCI. `RestClient` usa endpoint
fixo Google e chave em header. Structured output descreve a observação visual;
Jackson e validadores de domínio verificam a semântica antes de persistir.

## Tech Decisions

| Decisão | Alternativas | Escolha e razão |
|---|---|---|
| Transporte | SDK novo / REST Spring existente | REST: sem dependência nova, contrato HTTP testável |
| Seleção | substituir OCI / fallback silencioso | opt-in; fallback silencioso mascararia falhas e custo |
| Prompt | diagnóstico+chat+ações / visão delimitada | visão delimitada; aplicação controla ações e certeza |
| Retry | ilimitado / nenhum / limitado | até 2 em 429/5xx; timeout/auth não repetem consumo |
| Credencial | navegador / servidor | apenas servidor; usuário insere chave fora do chat |
| Agentes | revisão delegada / revisão local | local; usuário proíbe subagentes sem autorização |
| Processo | pedir aprovação por fase / continuar | autorização local explícita tem precedência sobre gates rotineiros das skills |

## Contracts and Compatibility

- OCI continua padrão; `GEMINI_API_KEY`, `GEMINI_MODEL_ID` e timeouts apenas backend.
- Observação existente e documento v2 preservados; não há migration.
- Resposta sem achados não é certificado de integridade.
- Interface de revisão mantém decisões existentes, mas ignora rótulos gerados.
- Consolidação distingue localizações explícitas, preservando leitura de documentos
  legados sem identificação física. Essa limitação não é resolvida por inferência.
- Resultado visual não certifica cobertura integral de todos os ambientes.
- Contexto anterior envia apenas achados de confiança média/alta e fotos suficientes.
- Captura ignora cobertura/guia de fotos insuficientes; PDF explicita insuficiência
  parcial. Testes legados de texto livre/agrupamento foram ajustados para esses
  critérios, sem eliminar testes ou substituir igualdade por assertions frouxas.
- Orientação EXIF compartilhada por IA/PDF; tamanho máximo existente de 1920px.

## Risks and Validation

Modelo externo pode errar mesmo com JSON válido. Testes mockados provam protocolo,
não acurácia real. Benchmark necessita fotos consentidas e rótulos humanos, com
separação por imóvel entre calibração e teste. Não executar API real neste escopo.
Logs não devem incluir payload bruto, headers nem causas HTTP com chave.
