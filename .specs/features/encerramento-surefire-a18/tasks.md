# Plano A18

- [x] RED: nova regressão fecha servidor real em até três segundos.
- [x] GREEN: bind de loopback somente nos recursos de teste.
- [x] Gate: `env -u JWT_SECRET ./mvnw verify`, sem kill forçado; preservar testes HTTP.
- [x] Registrar validation e commit local seletivo. Gate integrado na T17 principal.
