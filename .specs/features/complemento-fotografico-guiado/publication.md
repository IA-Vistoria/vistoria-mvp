# Publicação — complemento fotográfico e clareza

Estado: deploy PASS; smoke público PASS. Comparação fotográfica não ativada.
SHA publicado: ad883ccb7be2667a52a95234ced3630d707ddbbd.

## Autorização atual e escopo

14/10/2026, após validação local: usuário pediu “Quando finalizar, faça o pull
request e o deploy. Eu vou sair, então se for necessário acesse meu computador
para estar finalizando o processo”. Execução pelo CI/CD existente, sem bypass,
SSH/SCP ou intervenção manual em produção. Não ativar comparação nem alterar
credenciais/provider. Política e homologação real continuam pendentes.

## Preflight

- Branch claude/complemento-fotografico, base recuperada12d59ae, fixb3a0959.
- main remota d4e55e0c2be95d541ffcd9c91948e8ae2c90d121, PR30 já integrado.
- Árvore da main idêntica à base f0d9153 desta feature:
  d542fbbf6ddaa3772fa1b1fa4efdbd2d4560d4e4. Integração de histórico equivalente
  não deve reintroduzir código nem exigir force-push.
- Sem PR aberto para a branch no início. Último deploy da main success38636965750.
- Gates locais comprovados em validation.md; não substituem gates remotos.
- Migrations novas V21 H2/Oracle, sem reescrever aplicada. Flyway do deploy segue
  fluxo normal do backend; não executar DDL/DML de manutenção manual.
- Flag APP_CAPTURA_COMPLEMENTO_ENABLED mantém default false. Não alterar env da
  VM/GitHub para habilitar feature não homologada. UI condicionada à capacidade.

## Sequência e estado

1. Commit documental e reconciliação de histórico equivalente; árvore preservada.
2. Push normal da branch e abertura de PR contra main.
3. Aguardar qualidade completa do candidato, conferir SHA e ausência de bloqueios.
4. Integrar sem admin/bypass somente após gates; aguardar qualidade do SHA main.
5. Aguardar deploy automático do SHA aprovado e readiness; smoke público sem
   login, foto, dados pessoais ou inferência paga. TLS normal, sem -k.
6. Registrar URLs/SHAs/resultados reais e limitações aqui. Não declarar sucesso
   apenas por disparo de workflow, CI de outro SHA ou teste anterior ao deploy.

## Candidato publicado

- Correções finais b3a0959; documentação54f9070; reconciliação750110e.
- Merge de histórico equivalente gerou conflitos artificiais por squash. A main
  tem a mesma árvore de f0d9153, ancestral do candidato; resolução preservou a
  árvore validada integralmente. Árvores54f9070/750110e iguais:
  `63d54bfc1fefe9f6238f95b7cf935af880b97176`. Sem novo código no merge.
- Push normal, sem force:750110e52e20cd676c5b24abd1303e7b002bb010.
- PR: https://github.com/IA-Vistoria/vistoria-mvp/pull/31, não draft, sem conflito.
- CI do PR: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38663651842,
  iniciado2026-10-15T01:04:54Z (14/10 BRT), SHA do candidato conferido.
- Review remoto: sem solicitações/aprovações exigidas no preflight; nenhum admin
  ou bypass será usado. Não integrar enquanto quality estiver pendente/falho.
- Alerta Dependabot2 preexistente: braces (high), cadeia dev do ESLint. `npm ls
  braces --omit=dev` vazio; não tratado neste release nem apresentado como corrigido.

## Gate do PR aprovado

Run38663651842 concluiu success (25m42s) para750110e. Logs conferidos:
backend1010 contabilizados/1skip/0falhas nas duas execuções; Vitest582 por base;
infra78; Oracle18 ITs sem falha e sem kill; browser229+2+6 aprovados/1skip.
`gh pr checks` pass; mergeStateStatus CLEAN, sem reviews bloqueantes, base inalterada.
Anotações de depreciação de Actions Node20 forçado a24 e setup-java v4 registradas;
não alteradas nesta entrega e não usadas para desabilitar gates.

## Integração e gate da main

- PR31 MERGED em2026-10-15T01:31:06Z, squash sem admin/bypass.
- SHA main:ad883ccb7be2667a52a95234ced3630d707ddbbd.
- Árvore do merge igual à do candidato750110e:
  63d54bfc1fefe9f6238f95b7cf935af880b97176. Conferido por fetch/rev-parse.
- Qualidade main: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38666084413.
  headSha coincide com o release. Não reexecutar run antigo para publicar.

## Gate da main aprovado / deploy em andamento

- Run38666084413 success em2026-10-15T01:54:34Z, duração23m21s, SHAad883cc
  conferido. Backend1010/1skip/0falhas, Vitest582 por base, infra78, Oracle18,
  browser229+2+6 aprovados; sem kill de fork. Mesmo conteúdo do candidato.
- Deploy automático: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38668178391.
  headSha ad883ccb7be2667a52a95234ced3630d707ddbbd, em andamento.

## Produção confirmada

- Deploy38668178391 success em2026-10-15T01:57:08Z (14/10,22:57 BRT), duração2m28s.
- Readiness em2026-10-15T01:57:02.0017426Z:
  `Deploy pronto: ad883ccb7be2667a52a95234ced3630d707ddbbd`.
- Provider preservado: `IA configurada: gemini`. Essa linha comprova configuração,
  não inferência/autenticação, custo ou qualidade da comparação.
- O probe do workflow exige três containers running com esse SHA, HTTP interno
  válido e uploads graváveis. Preservação de uploads passou antes da recriação.
  Não foram lidos arquivos privados, wallet ou env para gerar esta evidência.
- Smoke público posterior ao deploy em2026-10-15T01:57:39.176Z, exit0, TLS normal:

| URL | HTTP | Validação |
|---|---|---|
| https://vistoria-app.com/login |200|HTML/login válido|
| https://vistoria-app.com/api/config |200|4campos públicos/tipos válidos|
| https://www.vistoria-app.com/login |200|HTML/login válido|
| https://www.vistoria-app.com/api/config |200|4campos públicos/tipos válidos|

Nenhum valor do JSON público foi copiado; apenas tipos/chaves conferidos.
Smoke anterior em01:07:54Z foi baseline, não prova da nova versão.
Não houve login em conta de cliente, envio de foto em produção, Google/SMTP real,
inferência paga ou SSH. Migração de startup foi parte do fluxo normal, não DDL
manual. Backend pronto não comprova todos os fluxos de dados reais.

## Limites e preservação

Clareza de progresso, acesso à câmera, parcialidade e exportação publicadas.
Código/schema de complemento instalado; nenhuma flag foi alterada para ativá-lo.
Default APP_CAPTURA_COMPLEMENTO_ENABLED=false preservado; não anunciar a comparação
como disponível ao cliente antes da ativação/homologação autorizadas. Pendem
pares reais anotados, câmera física, leitor de tela, zoom200% e política operacional/
jurídica. Não há alegação de ganho de precisão.

Branch/worktree do Claude e checkout principal preservados. Grafo/dep. locais
fora dos commits. Só stacks descartáveis próprias foram removidas; nenhum dado
real apagado. Evidência pós-publicação segue em commit documental separado na
branch do PR já integrado, sem push na main nem segundo deploy documental.
