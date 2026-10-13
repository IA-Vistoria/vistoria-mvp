# Validação — correção do schema Gemini

Estado: correção local validada; publicação pendente.

## Diagnóstico e RED

- AI Studio, 13/10/2026 00:00–00:01 BRT: quatro chamadas `Generate Content`
  chegaram a `models/gemini-3.8-flash`, com HTTP 400 `INVALID_ARGUMENT` e erro
  de restrição 8627 contra máximo 5888 na etapa `Prefill`. A chave autenticou;
  não se trata de ausência de configuração.
- Teste novo do payload falhou antes da correção porque `responseSchema` ainda
  era enviado. Primeiro sensor mostrou também que o schema obrigava
  `categoriaCodigo`, `elementCode`, `defectCode` e `box_2d` sem necessidade.
- Primeiro ajuste apenas em `required` passou no mock, mas chamada real continuou
  em HTTP 400. Sondagens com imagem sintética mostraram: achado aberto retornou
  `{}` (inútil para o parser); `additionalProperties` não é aceito pelo campo
  `responseSchema` desse endpoint. Nada disso foi publicado.

## GREEN e prova local

- A requisição final usa `responseMimeType=application/json` sem
  `responseSchema` aninhado. O prompt `gemini-visual-v2` explicita formato,
  enums, campos obrigatórios e opcionais; Jackson/validações do domínio continuam
  rejeitando respostas parciais, enums inválidos e truncamento.
- `env -u JWT_SECRET ./mvnw -o -Dtest=GeminiIntegrationServiceTest,GeminiConfigurationTest test`:
  19/19 PASS após mudança principal. Teste adicional de achado sem campo
  essencial também foi incluído e passou no gate completo.
- Chamada controlada à API real com desenho sintético 512×512 e prompt final:
  HTTP 200, JSON com os campos raiz esperados, `achados=[]`. Uma sondagem anterior
  com instrução **apenas de teste** para produzir um achado sintético retornou
  HTTP 200 e os dez campos essenciais, além de `box_2d`. Não foi enviada foto
  pessoal. Esses probes não constituem benchmark de acurácia nem prova de que
  todas as fotos reais passarão.
- `env -u JWT_SECRET bash scripts/check-quality.sh`: exit 0 em 13/10/2026.
  Backend: 869 testes, 0 falhas, 0 erros, 1 skip histórico; frontend lint,
  typegen, `tsc`, 307 testes em cada uma das duas bases e build Next.js aprovados;
  infraestrutura: 78 testes aprovados. Avisos existentes de Flyway/H2, agente
  Java e encerramento do fork Surefire não alteraram o exit 0.
- Nenhum teste automatizado chama Google ou OCI. O probe temporário foi removido
  do código-fonte e da saída compilada antes do gate. O segredo não foi impresso,
  versionado ou alterado.

## Pendente

Revisão final do diff, CI do PR, merge, CI main, deploy, smoke HTTPS e limpeza
segura de branches. Uma nova análise de foto real pelo usuário continua sendo
necessária para observar o comportamento da vistoria no celular.
