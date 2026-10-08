# T49 — limites de imagem antes da decodificação

Data: 2026-10-08. Correção integrada no checkout principal após RED/GREEN
em scratch. Não houve alocação de bitmap grande nem teste de exaustão.

## Contrato e implementação

JPEG e PNG usam ImageReader apenas para ler dimensões. WebP lê os headers
RIFF/VP8/VP8L/VP8X, pois o runtime não oferece decoder desse formato. O produto
em `long` deve ser ≤25.000.000 pixels; cada eixo deve ser ≤10.000 e positivo.
Metadados inválidos ou limites excedidos são recusados antes do armazenamento.
O PDF verifica a mesma regra antes de `ImageIO.read`, fecha o stream e omite
uma foto histórica inválida mantendo texto e documento legíveis.

## Reprodução e gates

- RED scratch: `/tmp/vistoria-t49-red.log`, 30 casos, 10 falhas esperadas:
  dimensões acima dos limites aceitas, metadados ausentes aceitos e tentativa
  de decode do PDF. O teste bloqueia `ImageIO.read` por mock antes da alocação.
- GREEN scratch: `/tmp/vistoria-t49-suite-green.log`, `./mvnw test`: 595 casos,
  594 aprovados, 1 skip histórico PostgreSQL, zero falhas/erros; exit0.
- Focados GREEN: validador25, PDF12 e upload HTTP28 aprovados.
- Gate integrado inicial: `bash scripts/check-quality.sh`, exit0 em
  `/tmp/vistoria-final-quality.log`: 600 backend, 599 aprovados, 1 skip histórico;
  frontend63 em cada base, lint/tipos/build e infra33 aprovados.
- O fork Surefire atingiu timeout de shutdown no macOS. Thread dump aponta
  Tomcat Acceptor/ShutdownHook aguardando socket; as asserções passaram, mas
  o aviso não é ocultado nem contado como validação de encerramento limpo.
  Novas correções de auth/perfis terão gate final separado.

## Adequação

| QA/resultado | Arquivo:linha + asserção |
| --- | --- |
| QA-26 rejeição de dimensões | `EvidenceFileValidatorTest.java:87`: exceção e mensagem `25 megapixels`; casos parametrizados JPEG/PNG/WebP/eixos/produto |
| Bordas exatas sem decode | `EvidenceFileValidatorTest.java:104`: extensão correta para metadados no limite; nenhum bitmap grande |
| HTTP400 sem efeito colateral | `UploadVistoriaIntegrationTest.java:75`: status400 e ProblemDetail; `:78` contagens de registros e arquivos iguais à baseline |
| QA-13 PDF legível, foto omitida e stream fechado | `RelatorioPdfServiceTest.java:347`: mock rejeita qualquer `ImageIO.read`; `:350` texto esperado, `:351` nenhum XObject, `:354` stream fechado |
| QA-08 formatos/bytes/limite7MiB | `UploadVistoriaIntegrationTest.java:37,81`:200 com relação persistida e bytes iguais; fixtures positivas pequenas válidas substituem apenas assinaturas artificiais |

A mudança não altera ownership, estados ou schema. Os limites não prometem
proteção contra carga arbitrária: cotas globais de uso são decisão operacional
separada. WebP continua aceito; renderização no PDF depende do decoder existente.

Gate integrado posterior: `check-quality.sh`, `/tmp/vistoria-final-quality-2.log`,621/620aprovados/1skip backend,63frontend em cada base,33infra, lint/tipos/build, exit0; `check-browser.sh`, `/tmp/vistoria-final-browser-3.log`,62/62 aprovados, exit0.
