# Publicação — complemento fotográfico e clareza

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

Estado atual: preparação; resultados remotos ainda não executados.
