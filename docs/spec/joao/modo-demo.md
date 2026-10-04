# Spec: modo demo (pitch)

> Quando esta spec estiver finalizada (todos os itens marcados), ela deve
> virar um documento em `../../architecture/`, descrevendo como o modo demo
> funciona — igual já aconteceu com `terraform.md`, `ambiente-dev.md` e
> `deploy-na-vm.md`.

## Objetivo

O pitch do produto é em poucos dias e a plateia vai testar o app pelo
próprio celular, ao vivo. Pra isso funcionar bem sem risco:

- O apresentador não deve digitar cadastro na frente de todo mundo — precisa
  de uma conta já pronta, com um clique.
- A conta demo deve ter dados de exemplo já criados (imóvel cadastrado, não
  só a tela vazia), pra poder pular direto pra parte interessante do fluxo.
- Isso **não pode vazar pra produção de verdade** — precisa de um jeito de
  ligar/desligar esse recurso, desligado por padrão.

## Decisão de escopo

O registro normal (`/register`) já funciona e não depende de nada disso —
qualquer pessoa da plateia pode criar a própria conta e testar do zero, sem
precisar do modo demo. O modo demo é só conveniência pro apresentador (evitar
digitar login ao vivo) e pra reduzir risco de uma demo "vazia" sem dados.

## Como funciona

- **Variável de ambiente `APP_DEMO_MODE`** (`true`/`false`, default `false`)
  no backend — é o liga/desliga. Só ativa de propósito, nunca por acidente
  (precisa ser setada explicitamente no `.env` da VM antes do pitch).
- **Com `APP_DEMO_MODE=true`**, o backend, ao subir, garante que existe um
  usuário fixo (`demo@vistoria.app` / senha fixa conhecida só pela equipe) e
  pelo menos uma vistoria de exemplo já cadastrada pra essa conta (endereço e
  ambientes fictícios, tipo "Apto 704 · Ed. Alvorada", igual ao protótipo)
  — criado uma vez, idempotente (não duplica se o backend reiniciar).
- **Endpoint público `GET /api/config`** (sem autenticação) devolve
  `{ "demoMode": true|false }`, refletindo a variável de ambiente.
- **No frontend**, a tela de login consulta esse endpoint ao carregar. Se
  `demoMode` for `true`, mostra um botão extra **"Entrar como demo"** (além
  do login normal) que já faz login com a conta fixa, sem o apresentador
  digitar nada.
- Com `APP_DEMO_MODE=false` (produção real, depois do pitch), nada disso
  existe: endpoint devolve `false`, botão não aparece, conta demo não é
  criada.

## O que falta decidir antes de implementar

- Confirmar com o time se a conta demo deve ser **recriada do zero a cada
  subida do backend** (perde progresso de testes da plateia a cada restart —
  aceitável, já que hoje o banco é H2 em memória mesmo, perde tudo nos
  restarts de qualquer forma) ou se deve **persistir e só resetar sob
  demanda** (precisaria de um endpoint `/api/demo/reset`, mais trabalho, só
  vale a pena se o banco real já estiver em produção — não é o caso agora).
  **Recomendação**: recriar do zero a cada subida, é grátis dado que já
  usamos H2 — revisitar quando a Autonomous DB entrar (`backend-mvp.md`).

## TODO

- [ ] Backend: variável `APP_DEMO_MODE` (default `false`) e lógica de seed
      (usuário + vistoria de exemplo) rodando uma vez no boot, só quando
      ativa
- [ ] Backend: endpoint público `GET /api/config` devolvendo `{ demoMode }`
- [ ] Frontend: tela de login consulta `/api/config` e mostra "Entrar como
      demo" condicionalmente
- [ ] Documentar no `.env` de exemplo e no `deploy-na-vm.md` como ligar/
      desligar pra cada deploy (ligado pro pitch, desligado depois)
- [ ] Testar o fluxo completo com o modo ligado, incluindo o que a conta
      demo já mostra de cara (vistoria em andamento, não tela vazia)
- [ ] Mover este documento para `../../architecture/` depois de tudo
      validado
