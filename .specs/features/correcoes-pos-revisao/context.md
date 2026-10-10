# Correções pós-revisão Context

**Gathered:** 2026-10-09
**Spec:** `.specs/features/correcoes-pos-revisao/spec.md`
**Status:** Ready for design

---

## Feature Boundary

Corrigir os defeitos F0-1 a F0-10 do relatório de revisão de 09/10/2026: visibilidade e reconhecimento de opções na verificação, downloads e memória de fotos na captura e na verificação, PDF e formalização protegidos no backend, lista de relatórios completa, e-mail sem diferenciar maiúsculas e textos do aviso de câmera e da verificação. Ritmo da discussão: rápido (padrões propostos, usuário aceitou todos).

---

## Implementation Decisions

### PDF

- A API gera PDF somente em RELATORIO_DISPONIVEL. Outros estados recebem 409 com `application/problem+json`.
- O teste `DownloadRelatorioIntegrationTest.clientePodeObterDocumentoNosEstadosPermitidosAtuais` deixa de valer como especificação e é substituído por testes do novo contrato. O usuário autorizou essa troca.
- O status impresso vira "Relatório formalizado".

### Formalização

- O backend exige manifestação em todos os apontamentos e usa a `IncompleteReviewException` existente (409, `INCOMPLETE_REVIEW`).
- Testes que formalizam sem responder passam a registrar as respostas no arranjo; as asserções deles ficam iguais. `formalizaComDataPreservandoAnaliseFotosEManifestacoes` deixa de zerar as respostas antes de formalizar. O usuário autorizou o ajuste.

### E-mail

- Normalização só na aplicação: trim e minúsculas (`Locale.ROOT`) ao cadastrar.
- Login, login Google e recuperação buscam primeiro o e-mail exato e depois sem diferenciar maiúsculas.
- Nenhuma migration de dados.

### Textos

- Aviso de câmera: "Eu procuro sinais de fissura, umidade e outros problemas nas suas fotos. Elas são analisadas por um serviço de inteligência artificial e ficam guardadas na sua vistoria."
- Opções padrão: "Confirmo", "Contestar", "Mais contexto".
- Opções de fissura: "Confirmo, está assim" (CONCORDO), "É só marca ou sujeira" (CONTESTO), "É só na pintura" (CONTEXTO_ADICIONAL), "Contestar com motivo", "Outra observação".
- Opções de umidade: mantidas.
- A bolha da pessoa mostra só o rótulo quando o contexto é pré-definido.

### Agent's Discretion

- Altura reservada da foto na verificação (mínimo 200 px) e a forma de rolar após o carregamento.
- Estrutura do cache de miniaturas na captura e de fotos na verificação.
- Implementação da paginação "Carregar mais" (20 por página).

### Declined / Undiscussed Gray Areas → Assumptions

- Ambiente com todas as fotos analisadas INSUFICIENTE: o PDF escreve "As fotos deste ambiente não permitiram análise". Registrado em Assumptions da spec.
- Paginação de Relatórios: 20 por página com "Carregar mais". Registrado em Assumptions da spec.

---

## Specific References

- Reprodução da revisão: opções do item 2 em top = 951 px numa viewport de 844 px; 18 downloads de conteúdo para 3 fotos abertas mais 3 enviadas.

---

## Deferred Ideas

- Prévia do PDF em REVISAO_PENDENTE (opção não escolhida).
- Migração dos e-mails existentes para minúsculas (opção não escolhida).
