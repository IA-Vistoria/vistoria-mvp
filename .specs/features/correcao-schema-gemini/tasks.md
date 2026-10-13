# Tasks — correção do schema Gemini

1. [x] RED: teste do payload exige modo JSON sem schema complexo e aceita achado
   sem caixa/códigos; falha esperada observada no payload anterior.
2. [x] GREEN: descrever contrato no prompt, remover schema da requisição;
   repetir testes Gemini e smoke real com imagem sintética sem expor a chave.
3. [x] Executar `env -u JWT_SECRET bash scripts/check-quality.sh`, revisar diff e
   registrar resultados em `validation.md`.
4. [ ] Commit/push da branch, PR, CI, merge, CI main e deploy, sem bypass.
5. [ ] Smoke público e limpeza segura de branches integradas; atualizar
   `validation.md`, `.specs/STATE.md` e evidências finais.
