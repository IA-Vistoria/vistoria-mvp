# Evidência A18 — 14/10/2026

- Baseline da suíte: 901 testes, 0 falhas, 1 skip; kill do fork após 30 s reproduzido.
- Experimento controlado DispensaElemento: default 14,859 s; loopback 3,652 s,
  mesmos 6 testes. O bytecode do Tomcat 10.1.19 confirma o caminho de unlock por
  interface quando o bind é wildcard; não se identificou qual interface foi escolhida.
- RED da regressão final: 1 teste, 1 falha, 0 erros; close excedeu os 3 s em 8034 ms.
  A primeira fixture fechava contexto de SpringBootTest e causava também erro de
  lifecycle. Foi substituída por contexto pertencente ao próprio teste, e RED repetido.
- GREEN: aplicação real responde /api/config, bind loopback, close dentro de 3 s e
  socket fechado. 1/1 passou; suite posterior `./mvnw verify` 902 testes, 0 falhas/
  erros e 1 skip histórico, BUILD SUCCESS, sem mensagem de kill do fork.
- Nenhum timeout aumentado, teste HTTP removido, dependência trocada ou configuração
  de produção alterada. `server.address` foi adicionado só em test/resources.

Logs de diagnóstico: `/private/tmp/vistoria-final-a18-baseline.log`,
`vistoria-a18-loopback-experiment.log`, `vistoria-a18-red.log`, `vistoria-a18-green.log`.
Gate completo na feature principal; Turbopack do host tem limitação independente.
