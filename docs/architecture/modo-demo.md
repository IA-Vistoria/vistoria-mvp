# Modo demo (pitch) — como funciona

Movido de `spec/joao/` pra cá em 2026-10-06: implementação completa e
validada ao vivo (ver "Implementado" abaixo).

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
  digitar nada, e **passa pelo onboarding antes da home** — pedido
  explícito do usuário: a conta demo deve ter a mesma *experiência* de um
  usuário novo, não só o mesmo nível de acesso. Login normal (retorno de
  quem já tem conta) continua pulando o onboarding direto pra home; só o
  cadastro novo (`register`) e o login demo passam pelos slides.
- Com `APP_DEMO_MODE=false` (produção real, depois do pitch), nada disso
  existe: endpoint devolve `false`, botão não aparece, conta demo não é
  criada.

## Decisão: conta demo recriada do zero a cada subida

Confirmado (2026-10-05): a conta demo é verificada/recriada
idempotentemente a cada boot do backend (`DemoDataSeeder`), nunca duplica.
Como o banco ainda é H2 em memória, qualquer progresso feito pela plateia
já some no próximo restart do container de qualquer forma — não vale a
pena um endpoint `/api/demo/reset` separado agora. Revisitar quando a
Autonomous DB real entrar (`../spec/joao/backend-mvp.md`).

## Implementado (2026-10-05)

- [x] Backend: `app.demo.mode` (`APP_DEMO_MODE`, default `false`) +
      `DemoDataSeeder` (`ApplicationRunner` condicional) — garante no boot
      a conta `demo@vistoria.app` (**`ROLE_CLIENTE` normal, sem nenhum
      privilégio especial** — mesmo acesso de um usuário recém-cadastrado,
      conforme pedido) e uma vistoria de exemplo ("Apto 704 · Ed.
      Alvorada", 4 ambientes, 2 já fotografados — não cai numa tela vazia,
      mas também não entrega o checklist pronto, pra análise acontecer ao
      vivo no pitch). Idempotente: testado localmente criando e
      reiniciando, não duplica.
- [x] Backend: `GET /api/config` (público, sem auth) devolvendo
      `{ demoMode }`.
- [x] Backend: `POST /api/auth/demo-login` (público) — gera token
      diretamente pra conta demo **sem precisar da senha**, então o
      frontend não embute nenhuma credencial no bundle. A senha fixa
      (`app.demo.password`) só existe pra permitir login manual
      email+senha também funcionar, não é usada pelo botão.
- [x] Frontend: tela de login consulta `/api/config` ao carregar; se
      `demoMode` for `true`, mostra o botão "Entrar como demo" (só na tela
      de login, nunca na de cadastro), que chama `POST /auth/demo-login`
      direto.
- [x] Testes novos: `DemoDataSeederTest` (3), `ConfigControllerTest` (2),
      `ConfigEndpointSecurityTest` (1, confirma que `/api/config` fica
      público mesmo com o resto da API exigindo token), `UsuarioServiceTest`
      (+3 pro `loginDemo`), `AuthControllerTest` (+2), `AuthForm.test.tsx`
      (+3). Validado localmente via curl: `/api/config` → `demoMode:true`,
      `/api/auth/demo-login` → token válido de `ROLE_CLIENTE`, conta já
      com a vistoria de exemplo.
- [x] Documentado em `.env.example`, `_infra/ansible/roles/app/defaults/main.yml`
      e `docs/architecture/deploy-na-vm.md` como ligar (`-e app_demo_mode=true`
      no deploy) e desligar depois do pitch.
- [x] Login demo passa pelo onboarding antes da home, igual um cadastro
      novo — pedido explícito do usuário depois de testar e notar que
      caía direto na home (como um login comum). `router.replace("/onboarding")`
      em vez de `"/"` só no fluxo de demo; onboarding em si não muda (os
      três botões — avançar/pular — já levavam pra home no final).
- [x] **Testado no celular/navegador real (2026-10-04/05)** — a VM rodou
      com `app_demo_mode=true` enquanto o usuário testava ao vivo: entrou
      como demo, passou pelo onboarding, viu a vistoria semente ("Apto
      704"), e criou uma **segunda vistoria própria** ("teste 728") com
      fotos reais — confirmando na prática que a conta demo tem o mesmo
      acesso de um usuário novo (consegue criar, fotografar, submeter,
      verificar e receber uma análise de IA real nela, exatamente como
      qualquer conta seria capaz). Foi testando com essa segunda vistoria
      que os bugs do chat de verificação guiada (ver `../spec/joao/frontend-mvp.md`)
      foram achados.
- [x] Movido pra `architecture/` em 2026-10-06.

## Bug corrigido: fotos semente ficavam "analisando" pra sempre (2026-10-06)

Na branch `feature/analise-incremental-por-ambiente` (ver
`analise-incremental-por-ambiente.md`), cada imagem ganhou um status de
análise próprio (`PENDENTE`/`PROCESSANDO`/`CONCLUIDA`/`FALHOU`), disparado
por um evento publicado em `VistoriaService.uploadImagem`. As duas fotos
semente da conta demo (`DemoDataSeeder.adicionarFotoDemo`) são inseridas
**direto no banco**, sem passar por esse método — nenhum evento era
publicado pra elas, então ficavam `PENDENTE` pra sempre, e a tela nova de
progresso por ambiente mostrava "analisando" indefinidamente pra fotos
que, do ponto de vista do usuário, "já estavam prontas" desde o início.

Corrigido marcando essas fotos como `CONCLUIDA` (com uma observação sem
achados) assim que são inseridas no seeder — elas são só decorativas, a
análise de verdade acontece ao vivo no pitch, então nunca precisaram de
uma chamada real à IA mesmo antes dessa mudança.
