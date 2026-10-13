# Validação — melhoria da conversa guiada

## Estado

Implementação local de AC-01–13 concluída e validada em 2026-10-13. AC-14 permanece parcialmente medido: o cenário E2E confirmou que três fotos existentes geram somente três downloads e a fixture usada possui 1.714.284 bytes, mas não houve medição confiável de memória em aparelho físico modesto. Nenhum endpoint ou armazenamento de miniatura foi criado.

Checkpoint da implementação: `c90fc32` (`feat: melhora conversa guiada e polling em lote`).

Não houve chamada à IA real, acesso a produção, push ou deploy.

## Evidência por critério

| Critério | Evidência observada |
| --- | --- |
| AC-01 | `use-auto-scroll.test.tsx` cobre pin, preservação da leitura e controle de novas mensagens; captura e verificação usam o mesmo hook. |
| AC-02–03 | `CapturaScreen.test.tsx` cobre progresso agregado, respostas somente terminais, selo por estado, erro recuperável e recarga. E2E mobile cobre progresso sem antecipar conclusão. |
| AC-04 | `ConfirmarAcaoSheet.test.tsx` cobre foco inicial, `Esc`, confirmação explícita, contenção por `Tab`, rerender e restauração do foco. |
| AC-05–08 | `VerificacaoScreen.test.tsx` cobre avanço na resolução real da API, falha sem avanço, contagem global, retomada, rodapé e transição contínua. E2E confirma opções visíveis após imagem tardia. |
| AC-09–11 | `conversa-textos.test.ts` e `photo-reply.test.ts` cobrem saudação estável, falha, insuficiência, baixa confiança e ausência limitada à área visível. A captura não usa mais `orientacaoNovaCaptura` ou `mensagemGuiada` livres como próximo passo. |
| AC-12 | `AnaliseFotoIntegrationTest#loteDoAmbienteEntregaEstadosOrdenadosSemDispararIaEProtegePosse` comprova lista ordenada, estados, 403 para outro dono, 404 para ambiente inválido e nenhuma chamada à IA. |
| AC-13 | O backend mapeia a coleção carregada e chama `consultar(ImagemVistoria)`, sem nova busca por ID. O frontend tem um ciclo sequencial por ambiente, backoff 2,5–10 s, cancelamento e descarte por revisão; unidade cobre ausência de sobreposição e E2E comprova uma chamada por lote. |
| AC-14 | Fixture de 1.714.284 bytes; E2E comprova três downloads para três fotos e nenhum redownload das fotos novas locais. Memória/tempo em aparelho físico não foram medidos; miniaturas continuam fora desta entrega. |

## Comandos e resultados

- `env -u JWT_SECRET ./mvnw -B -Dtest=AnaliseFotoIntegrationTest#loteDoAmbienteEntregaEstadosOrdenadosSemDispararIaEProtegePosse test`: 1 teste, 0 falhas.
- `env -u JWT_SECRET ./mvnw -B verify`: 870 testes, 0 falhas, 0 erros, 1 ignorado preexistente; build backend aprovado. O Surefire registrou o aviso preexistente de encerramento tardio do fork.
- `npm run lint`: aprovado.
- `npx next typegen`: aprovado.
- `npx tsc --noEmit`: aprovado.
- `NEXT_PUBLIC_API_URL=http://localhost:8080/api npm test` e `NEXT_PUBLIC_API_URL=/api npm test`: 325 testes em 42 arquivos, todos aprovados em cada base.
- `NEXT_PUBLIC_API_URL=/api npx next build --webpack`: aprovado, 13 páginas estáticas/dinâmicas geradas.
- build padrão `npm run build` dentro de `Dockerfile`: Turbopack aprovado durante a montagem da stack E2E.
- E2E mobile dirigido: 16 testes aprovados na primeira rodada; o único teste restante falhou por seletor antigo `.verification-chat`. Após apontá-lo ao novo rodapé persistente, passou isoladamente: total funcional 17/17.
- `python3 -m unittest discover -s _infra/tests -p 'test_*.py'` fora do sandbox: 78 testes aprovados.
- `bash scripts/check-quality.sh`: executado; backend, lint, typegen e 650 execuções frontend passaram. O comando parou no build Turbopack do host com `Operation not permitted` ao tentar abrir porta interna. A mesma fonte passou no build Turbopack isolado do Docker e no build Webpack do host. Como o script interrompe nesse ponto, os 78 testes de infraestrutura foram executados separadamente.

## Falhas úteis durante RED/validação

- O teste novo da API retornou 404 antes da rota existir; a primeira execução restrita não iniciou Mockito porque o Byte Buddy não pôde se anexar à JVM. Reexecução local autorizada atingiu o RED funcional e depois o GREEN.
- O teste do polling em lote falhou enquanto a captura ainda chamava a consulta individual e passou após a migração.
- O teste de foco revelou que `Tab` vindo de fora da folha não era contido; a folha agora direciona o foco à primeira/última ação conforme o sentido.
- O gate de iconografia rejeitou o glifo textual do selo; os selos usam `lucide-react` e mantêm texto acessível separado.
- A stack E2E inicialmente colidiu com outra rede local em `172.30.0.0/24`; `E2E_SUBNET` passou a ser configurável e a validação usou `172.31.0.0/24`.

## Limitações e publicação

- Não houve teste em câmera/aparelho físico, leitor de tela real, Oracle real ou provider Gemini/OCI real.
- H2 em `MODE=Oracle` não comprova compatibilidade com Oracle.
- AC-14 ainda exige uma medição representativa de tempo e memória antes de qualquer decisão sobre miniaturas.
- Alterações são somente locais. Push, PR, merge e deploy continuam sem autorização nesta execução.
