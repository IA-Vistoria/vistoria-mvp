# Deploy na VM (Ansible) — como funciona

## Objetivo

Depois que o Terraform cria a VM, o Ansible entra pra deixá-la pronta pra
rodar os containers: instala o Docker, sobe o `docker compose` da
aplicação, e garante que ela reinicia sozinha se a VM reiniciar.

Deploy inicial feito e validado em 2026-10-04, adiantado em relação ao resto
do roadmap (frontend/backend ainda incompletos) porque o pitch do produto
é em poucos dias e a plateia vai testar pelo próprio celular — precisa de
URL pública, não dá pra esperar o produto estar 100% pronto.

Os registros de 2026-10-04 a 2026-10-07 abaixo são históricos. A barreira
de release descrita neste documento foi implementada e testada localmente
em 2026-10-08. Sua execução no GitHub Actions e na VM ainda está pendente;
aprovação local não comprova configuração ou disponibilidade de produção.

## Onde roda

- **Terraform**: já provisionou a VM antes (`vistoria-mvp-vm`,
  `144.22.164.25` — ver `terraform.md`). Nada mudou aqui além de ligar o
  plugin "Compute Instance Monitoring" (métricas no Metrics Explorer).
- **Ansible** (`_infra/ansible/`): não roda no Windows diretamente — é
  executado de dentro do **WSL** (Ubuntu), que já vinha instalado na
  máquina de trabalho. O Ansible foi instalado ali via `pip install --user
  --break-system-packages ansible` (sem apt, porque não tínhamos senha de
  sudo no WSL).
- **Conexão com a VM**: SSH de verdade (porta 22), mesma chave que o
  Terraform já tinha registrado (`~/.ssh/id_ed25519`). A chave foi copiada
  pra dentro do filesystem nativo do WSL (`~/.ssh/vistoria-mvp-id_ed25519`,
  `chmod 600`) porque o SSH recusa chaves com permissão aberta, e arquivos
  acessados via `/mnt/c/...` (disco do Windows dentro do WSL) sempre
  aparecem com permissão solta.
- **Código da aplicação**: não vem do notebook nem do WSL. A própria VM
  clona o repositório do GitHub (`git_pull`, branch `main`) — WSL só manda
  os comandos via SSH, nunca guarda nem transporta o código da aplicação.

## O que o Ansible faz na VM, em ordem

1. Instala Docker Engine + plugin `docker compose`.
2. Clona/atualiza `https://github.com/IA-Vistoria/vistoria-mvp.git` em
   `/opt/vistoria-app/src`.
3. Gera `/opt/vistoria-app/docker-compose.yml` a partir de
   `roles/app/templates/docker-compose.yml.j2`.
4. Gera `/opt/vistoria-app/.env` a partir de `templates/.env.j2`.
5. `docker compose up -d --build` — sobe `nginx`, `frontend` e `backend`,
   forçando rebuild das imagens com o código recém-clonado (ver bug #7
   abaixo — sem `--build` o deploy "funciona" mas continua servindo a
   imagem antiga).
6. Registra `vistoria-app.service` (systemd), que roda `docker compose up
   -d` (sem `--build`, de propósito — só precisa religar os containers que
   já existem) no boot — é o que faz o ambiente voltar sozinho depois de
   reiniciar.

## Arquitetura de containers na VM

```
Internet (porta 80) → nginx → frontend:3000 (Next.js)
                            → backend:8080 (Spring Boot), rotas /api/*
```

`nginx/default.conf` (raiz do repo) faz o proxy reverso: `/api/*` vai pro
backend, o resto vai pro frontend. Só o nginx publica porta no host — as
portas internas do frontend/backend não são acessíveis de fora.

## Decisões do primeiro deploy, em 2026-10-04

- **Banco de dados: H2 em memória, não Autonomous Database.** O driver
  Oracle ainda não existe no backend (ver `backend-mvp.md`) — apontar
  `DB_URL` pro banco real quebraria a aplicação no boot. `.env.j2` deixa
  `DB_URL` vazio de propósito, caindo no H2 (que já é o default do
  backend). **Consequência**: dados da vistoria (contas, imóveis
  cadastrados) são perdidos se o container do backend reiniciar ou se o
  deploy rodar de novo. Aceitável pra essa fase; crítico resolver antes de
  qualquer uso real pós-pitch.
- **IA**: usa OCI Generative AI de verdade (`APP_IA_PROVIDER=oci`),
  autenticada via instance principal — isso já funciona, testado.
- **Fotos**: `LocalStorageService` (disco local dentro do container, num
  volume Docker) — `OciObjectStorageService` ainda não existe.

## Bugs reais encontrados e corrigidos antes desse deploy funcionar

Nenhum desses existia documentado antes — só apareceram ao tentar rodar de
verdade pela primeira vez:

1. **Faltava `nginx/default.conf`** — o template monta um volume
   (`src/nginx`) que não existia em lugar nenhum do repo.
2. **Nome de variável errado**: `.env.j2` gerava `OCI_COMPARTMENT_OCID`,
   mas a aplicação lê `OCI_COMPARTMENT_ID` — o compartment nunca chegava
   no backend.
3. **`JWT_SECRET` nunca era gerado** — a aplicação exige essa variável sem
   valor padrão; sem ela, o Spring Boot não sobe. Corrigido gerando um
   valor uma vez via `lookup('ansible.builtin.password', ...)`, reaproveitado
   entre execuções (arquivo local em `/tmp/vistoria-mvp-jwt-secret` na
   máquina que roda o Ansible).
4. **Frontend buildava com a URL de API errada**: `docker-compose.yml.j2`
   não passava `NEXT_PUBLIC_API_URL` no build do frontend — sem isso, o
   bundle ia chamar `http://localhost:8080`, que não existe fora do
   notebook de quem builda. Corrigido pra `/api` (caminho relativo,
   funciona atrás do nginx em qualquer IP/domínio sem rebuild).
5. **`ansible.cfg` sendo ignorado**: o Ansible recusa carregar
   `ansible.cfg` quando o diretório é "world writable" — e qualquer
   caminho do disco do Windows acessado via `/mnt/c/...` de dentro do WSL
   aparece assim. Contornado passando `ANSIBLE_ROLES_PATH`,
   `ANSIBLE_HOST_KEY_CHECKING` e `ANSIBLE_RETRY_FILES_ENABLED` como
   variável de ambiente em vez de depender do `ansible.cfg`.
6. **Backend do state do Terraform** (não é do Ansible, mas achado na mesma
   sessão): o backend S3-compatível da OCI não aceita o "AWS chunked
   encoding" que versões recentes do AWS SDK usam por padrão — toda
   execução de `terraform apply`/`plan` precisa também de
   `AWS_REQUEST_CHECKSUM_CALCULATION=when_required` e
   `AWS_RESPONSE_CHECKSUM_VALIDATION=when_required`, além de
   `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` (já documentado em
   `_infra/README.md`, mas fácil de esquecer — faltou uma vez nesta sessão
   e um `apply` ficou com state não salvo, recuperado via
   `terraform state push errored.tfstate`).
7. **`docker compose up -d` não rebuilda imagem nenhuma** (achado num
   redeploy posterior, depois de adicionar telas novas no frontend):
   frontend e backend sobem via `build: context` no compose, não imagem
   pré-construída. `docker compose up -d` sozinho só verifica se a imagem
   já existe — nunca se o código-fonte mudou desde o deploy anterior. O
   Ansible rodou sem erro (`failed=0`), o `git pull` trouxe o código novo,
   mas o container continuou rodando a imagem antiga, servindo rotas
   antigas do Next.js (404 nas rotas novas). Corrigido trocando pra
   `docker compose up -d --build`, que força rebuild sempre.
8. **Commit local sem `git push` antes do redeploy** (achado testando a
   home "com imóvel" num celular real): o deploy usa `git_pull` — a VM
   clona/atualiza direto do GitHub, não do working copy local. Um
   `ansible-playbook` rodado logo depois de um `git commit` sem `git push`
   termina com `failed=0` e até reinicia os containers normalmente, mas a
   VM continua no commit antigo (confirmado comparando `git log -1` na VM
   com o HEAD local) — o container do frontend nem chega a ser recriado,
   porque nada mudou do ponto de vista do `git pull`. Sintoma pro usuário:
   telas/funcionalidades novas simplesmente não aparecem, como se o deploy
   não tivesse feito nada, mesmo com o playbook "verde". Sempre confirmar
   `git push` antes de rodar o playbook; pra depurar, `git log -1` na VM
   (via `ansible ... -b -m shell -a "cd /opt/vistoria-app/src && git log -1"`)
   e `docker ps` (campo `CREATED`) mostram na hora se o container é mais
   velho do que o commit que você espera estar rodando.
9. **WSL perde rede do nada** (achado em 2026-10-05, entre dois deploys
   seguidos no mesmo dia): `ansible-playbook` falhou com
   `ssh: connect to host ... Network is unreachable`, e o próprio
   `wsl -- bash -lc "curl ..."` pra um site externo já não respondia. O
   terminal mostrou, num comando anterior, um erro interno do WSL
   (`CreateInstance/CreateVm/ConfigureNetworking 0x8007054f`) caindo pra
   `networkingMode None` — a instância ficou sem internet nenhuma depois
   disso, não só sem rota pra VM. Resolvido com `wsl --shutdown` (reinicia
   a VM do WSL do zero; não mexe em nada remoto) e confirmando com um
   `curl` de teste antes de tentar o deploy de novo.

## Segurança — pendências registradas no primeiro deploy

- **Sem HTTPS**: tráfego em texto puro na porta 80, incluindo senha no
  login. Não dá pra usar Cloudflare (que resolveria isso de graça, modo
  "Flexible SSL") sem um domínio — hoje só existe o IP puro. Registrar um
  domínio é a próxima ação pra isso, pendente do usuário (precisa de
  pagamento).
- **Sem rate limiting** em `/api/auth/login` nem `/api/auth/register` —
  ninguém trava tentativas repetidas.
- **NSG libera SSH (22) só pro IP cadastrado em `ssh_allowed_cidr`** — isso
  já está correto, não é uma pendência.

Este registro não atesta o estado atual da VM. O domínio esperado pelo
CORS do deploy aceita `https://vistoria-app.com` e `https://www.vistoria-app.com`; confirmar DNS, certificado e
redirecionamento HTTPS no smoke autorizado antes do aceite real.

## Critério de pronto — todos verificados em 2026-10-04

- [x] `ansible-playbook -i inventory/dev.ini playbooks/site.yml` termina
      sem erro (`failed=0`).
- [x] `docker compose ps` na VM mostra os três serviços `running`.
- [x] Reiniciar a VM (`sudo reboot`) e os três serviços voltam sozinhos
      sem intervenção manual — testado de verdade, confirmado por
      `uptime -p` mostrando poucos minutos e os containers com o mesmo
      tempo de vida.
- [x] Acessar `http://144.22.164.25` mostra o frontend; testado também
      `POST /api/auth/register`, `/api/auth/login` e `POST /api/vistorias`
      direto contra a VM (fora do notebook de desenvolvimento) — fluxo
      completo até a tela de plano funciona de ponta a ponta.

## Provisionamento e recuperação via Ansible

O caminho de release de rotina é o workflow abaixo. Os comandos Ansible
desta seção alteram o ambiente real e exigem autorização própria. Eles
não verificam automaticamente a aprovação do SHA no GitHub; para uma
intervenção manual, registrar o SHA aprovado e conferir o checkout e o
readiness após a execução. Não usar uma branch mutável como prova de que
o código implantado foi testado.

De dentro do WSL, com o Ansible instalado. `app_git_repo_url`,
`app_oci_region`, `app_compartment_ocid` e `app_bucket_name` já são o
default em `roles/app/defaults/main.yml` (não são segredo, não precisam
ser passados toda vez) — então o comando ficou só:

```bash
cd /mnt/c/Users/User/Documents/projetos/VistoApto/_infra/ansible
export ANSIBLE_ROLES_PATH="$PWD/roles"
export ANSIBLE_HOST_KEY_CHECKING=False
ansible-playbook -i inventory/dev.ini playbooks/site.yml
```

Só volte a usar `-e "nome_da_var=valor"` se precisar sobrescrever algum
desses defaults pra um deploy pontual (outro fork, outra região, etc.).

## Deploy de uma branch específica (não `main`)

`app_git_branch` (default `main`) já é parametrizável. Testar outra branch
na VM de produção é uma intervenção manual e exige autorização explícita;
o workflow automático não aceita esse caminho:

```bash
ansible-playbook -i inventory/dev.ini playbooks/site.yml \
  -e "app_git_branch=feature/nome-da-branch" -e "app_demo_mode=true"
```

Usado em 2026-10-05/06 pra validar `feature/analise-incremental-por-ambiente`
direto na VM, contra o Gemini real, antes de decidir o merge — vários
ciclos de "ajusta → `git push` → redeploy → testa no celular" (ver
`analise-incremental-por-ambiente.md`). Scripts `_infra/ansible/deploy.sh`
(main) e `deploy-branch.sh` (a branch em teste no momento) evitam
reescrever o comando toda vez — ver nota sobre `wsl -- bash -lc '...'`
corrompendo comando multi-linha, no fim deste documento.

## Autonomous Database em produção

Decisão de 2026-10-07: o backend passou a suportar o Oracle Autonomous
Database real (`_backend/README`/AGENTS.md têm o detalhe técnico). O
Ansible só sobe a VM com esse banco quando **todos** os `app_db_*` abaixo
são passados via `-e` — sem eles, fica em H2 (comportamento atual da VM
até esse deploy acontecer).

```bash
ansible-playbook -i inventory/dev.ini playbooks/site.yml \
  -e "app_oracle_wallet_local_dir=/caminho/local/para/wallet-descompactado" \
  -e "app_db_url=jdbc:oracle:thin:@vistoriadb_high?TNS_ADMIN=/opt/vistoria-app/wallet" \
  -e "app_db_username=ADMIN" \
  -e "app_db_password=SENHA_REAL_AQUI" \
  -e "app_db_driver=oracle.jdbc.OracleDriver" \
  -e "app_jpa_platform=org.hibernate.dialect.OracleDialect" \
  -e "app_flyway_locations=classpath:db/migration,classpath:db/migration-oracle"
```

Pontos de atenção:

- `TNS_ADMIN` na `app_db_url` é sempre `/opt/vistoria-app/wallet` (o
  destino fixo pra onde o Ansible copia a wallet local) — não o caminho
  local da sua máquina.
- `app_oracle_wallet_local_dir` aponta pro diretório **já descompactado**
  do wallet (não o `.zip`) na máquina que roda o `ansible-playbook`. Só
  precisa ser passado quando a wallet muda (ex: primeira vez, ou rotação);
  redeploys de rotina (só código novo) podem omitir essa linha.
- `app_db_password` nunca deve ir num script versionado nem em
  `deploy.sh`/`deploy-branch.sh` — passar só interativamente ou via
  variável de ambiente do shell (`-e "app_db_password=$DB_PASSWORD"`).
- `FLYWAY_LOCATIONS` tem que incluir `classpath:db/migration-oracle` (não
  `-h2`) em produção — é isso que faz a migration V12 (única realmente
  divergente entre os dois bancos) rodar com a sintaxe Oracle certa (ver
  `_backend/src/main/resources/db/migration-oracle/`).
- Validado manualmente contra o wallet real em 2026-10-07 (local, fora da
  VM) — ainda não repetido na própria VM de produção.

## Login com Google em produção

`app_google_client_id` não tem default (vazio = botão "Continuar com o
Google" some no frontend, backend sobe normal). Não é segredo — client-id
OAuth é público por natureza — mas só entra no `.env` da VM rodando o
`ansible-playbook` completo com `-e`, igual os `app_db_*`:

```bash
ansible-playbook -i inventory/dev.ini playbooks/site.yml \
  -e "app_google_client_id=SEU_CLIENT_ID.apps.googleusercontent.com"
```

O workflow atual atualiza as chaves Google, Oracle e CORS com
`_infra/scripts/update-deploy-env.py`, preservando as outras chaves do
`.env`. `GOOGLE_CLIENT_ID` vem de uma variável do repositório. O script
não imprime valores. O Ansible continua sendo alternativa de
provisionamento completo. A autenticação Google real na VM permanece
pendente de smoke autorizado, inclusive origem OAuth e email verificado.

O fluxo implementado usa Google Identity Services com callback JavaScript:
`response.credential` segue para `POST /api/auth/google`. Não utiliza
redirecionamento `/login/oauth2/code/google` nem segredo OAuth no backend.
As duas origens HTTPS precisam estar autorizadas no cliente Web do Google
e no CORS da API. A lista explícita `CORS_ALLOWED_ORIGINS`, quando fornecida,
prevalece integralmente sobre o default de apex + WWW.

O adapter usa o endpoint de certificados PEM da biblioteca
`google-api-client` 2.7.0; o endpoint JWKS `/oauth2/v3/certs` é incompatível
com esse parser. A regressão usa o construtor default e certificados locais,
sem alterar a URL de produção na fixture. Não registrar claims brutas ou
credenciais para diagnosticar falhas.

O console informado em 08/10/2026 está em Testando e tem pendências de
branding para publicação: página inicial, privacidade, termos e propriedade
do domínio. Isso exige revisão própria; não comprova a causa do erro atual.
A exceção de usuários de teste para Sign in with Google sem escopos adicionais
é descrita na [documentação de público](https://support.google.com/cloud/answer/15549945).

## Ligar/desligar o modo demo pro pitch

Desligado por padrão (`app_demo_mode: false`). No dia do pitch, ligar com:

```bash
ansible-playbook -i inventory/dev.ini playbooks/site.yml -e "app_demo_mode=true"
```

Isso faz o backend criar (se ainda não existir) a conta
`demo@vistoria.app` — acesso de cliente comum, igual a qualquer conta nova
— com uma vistoria de exemplo já com 2 de 4 ambientes fotografados, e
expõe o botão "Entrar como demo" na tela de login. Depois do pitch, rodar
de novo **sem** o `-e` (ou com `app_demo_mode=false` explícito) desliga o
botão; a conta demo continua existindo no banco (H2 em memória, então some
sozinha no próximo restart do container de qualquer forma). Ver
`modo-demo.md`.

O `inventory/dev.ini` precisa existir com o IP da VM e o caminho da chave
SSH dentro do WSL — ver conteúdo gerado em
`_infra/ansible/inventory/dev.ini` (gitignored, não existe até alguém
gerar).

**Nota sobre rodar isso de dentro do Git Bash/ferramenta de shell do
Windows** (não direto num terminal WSL): passar esse bloco multi-linha como
um único argumento `wsl -- bash -lc '...'` corrompeu o comando numa sessão
(variáveis de ambiente não chegavam no `ansible-playbook`, saída
embaralhada). Contornado escrevendo os comandos num arquivo `.sh` dentro do
repo (acessível via `/mnt/c/...`) e chamando
`wsl -- bash /mnt/c/.../redeploy.sh` como uma única linha, sem quebras de
linha no argumento.

## Deploy automático (CI/CD) via runner self-hosted

Decisão de 2026-10-07: em vez de dar ao GitHub Actions acesso SSH à VM
(exigiria gerenciar uma chave privada como secret e abrir a porta pra
IPs do GitHub), a VM roda seu próprio runner do GitHub Actions. O runner
só puxa trabalho do GitHub (conexão de saída); nada entra na VM de fora
pra disparar o deploy. O workflow `.github/workflows/deploy.yml` espera
a conclusão bem-sucedida de **Qualidade isolada**, definido em
`.github/workflows/quality.yml`, para um `push` na `main` do próprio
repositório. PR, fork, outra branch e gate falho/cancelado não entram no
runner de produção.

**Setup único na VM** (precisa de quem já tem acesso SSH — ver nota acima
sobre o grupo `vistoria-mvp-devs` não ter permissão de IAM sobre Compute,
então isso não dá pra fazer por quem só tem a chave de API, só por SSH
direto):

1. No GitHub: `Settings` do repo → `Actions` → `Runners` → **"New
   self-hosted runner"** → escolher **Linux x64**. A página mostra os
   comandos de download/config com um token de registro (expira em
   minutos, não precisa guardar).
2. Na VM, criar um usuário de serviço e instalar o runner seguindo
   exatamente os comandos daquela página (`./config.sh --url ... --token
   ...`), com um detalhe: rodar `sudo ./svc.sh install` e `sudo ./svc.sh
   start` no final, em vez de deixar rodando num terminal — assim ele
   sobrevive a reboot e a sessão SSH fechar, igual o `vistoria-app.service`
   já existente.
3. O runner roda como o usuário que tem `/opt/vistoria-app` e acesso
   ao Docker (garantir que esse usuário está no grupo `docker`, ou os
   passos do workflow falham com permissão negada no socket do Docker).
   O workflow recebe `ORACLE_WALLET_B64` e `DB_PASSWORD` por secrets do
   GitHub, sem gravá-los no checkout. A wallet, `.env`, uploads e backups
   continuam fora do repositório.

O provisionamento inicial (`ansible-playbook` com os roles `docker` +
`app`) continua necessário. Depois dele, uma qualidade aprovada para um
push na `main` pode iniciar o deploy. Publicar na `main` deve ocorrer
somente com autorização de release, pois esse workflow altera produção.

### Gates obrigatórios e escolha do commit

O runner `ubuntu-24.04` de qualidade é separado da VM. Ele executa:

1. `scripts/check-quality.sh`: Maven `verify`, lint, tipos, testes frontend
   nas duas bases de API, build e testes de infraestrutura.
2. `./mvnw -Poracle-it verify`: migrations e persistência em Oracle Free
   descartável, com Testcontainers, sem wallet ou banco de produção.
3. `scripts/check-browser.sh`: 60 execuções Playwright atuais em Chromium
   desktop/mobile, com frontend compilado, backend e nginx. As configurações
   comum, falha IA e Google rodam sequencialmente em uma stack própria;
   IA, Google e email usam bordas locais. O cleanup usa somente o projeto
   Compose desse run, inclusive em falha.

Qualquer falha interrompe as etapas normais e impede a conclusão `success`.
Logs, relatórios Maven e blobs/traces do Playwright são publicados no
artefato `quality-<SHA>` mesmo em falha, com retenção de sete dias.
Os blobs separados podem ser reunidos com
`npx playwright merge-reports --reporter=html <diretorio-dos-blobs>` após
copiar os três `.zip` para um diretório local único.

O deploy usa `workflow_run.head_sha`, pois `github.sha` nesse evento aponta
para a ponta da branch padrão. `actions/checkout` baixa esse SHA com
credenciais não persistidas. `checkout-release.sh` confere o HEAD do
checkout e transfere o objeto Git local para `/opt/vistoria-app/src`.
Não busca a `main` mais recente. Uma `main` que avance enquanto os gates
executam não muda o commit compilado por esse deploy. As execuções de deploy
compartilham uma única fila, sem cancelar uma recriação em andamento.
Essa fila não garante ordem entre reexecuções manuais de runs antigos;
conferir o SHA antes de solicitar uma reexecução.

Referência do evento e seu contexto:
[documentação oficial do GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run).

### Readiness e SHA observáveis

O override preserva os mounts da wallet e de uploads e acrescenta o label
`org.opencontainers.image.revision` aos três containers. Após o rebuild e
recreate, `check-deployment.py` espera os serviços `nginx`, `frontend` e
`backend` em `running`, todos com o SHA aprovado. Também exige HTTP 200
com contrato de configuração válido em `/api/config` e HTML em `/login`,
ambos pelo nginx local. Nenhuma dessas sondas chama inferência ou Google.

O resultado fica em `/opt/vistoria-app/deployment-status.json`: SHA,
`ready`, horário UTC, estados/revisões dos serviços, códigos HTTP e URL
do run de qualidade. Uma checagem falha registra `ready: false` e faz o
workflow falhar; a limpeza de imagens só acontece após readiness aprovado.
O resumo do Actions registra SHA aprovado, link da qualidade e resultado
do deploy. Um receipt antigo não comprova o run atual: o campo `sha` deve
coincidir com o commit esperado e a observação deve ser posterior ao deploy.

Com acesso à VM previamente autorizado, conferir somente metadados públicos:

```bash
cd /opt/vistoria-app
cat deployment-status.json
git -C src rev-parse HEAD
docker compose ps
docker inspect --format '{{.State.Status}}|{{index .Config.Labels "org.opencontainers.image.revision"}}' \
  "$(docker compose ps -q backend)"
```

Readiness prova startup, revisão declarada e resposta HTTP. Ele não prova
login Google real, inferência OCI, câmera física ou a durabilidade das fotos
reais. Se falhar, registrar o SHA/etapa e diagnosticar sem imprimir `.env`,
`docker inspect` completo, wallet, tokens ou fotos. Não há rollback automático.

### Smoke real, condições e pendências

Executar somente após autorização explícita para o ambiente, contas e
chamadas externas. Usar uma conta de teste e fotos aprovadas, sem dados de
clientes. Registrar SHA, data, cenário, resultado e limitações em evidência
privada; não versionar email, token, wallet, senha ou imagem sensível.

| Cenário | Condição antes de executar | Resultado a registrar | Estado desta entrega |
| --- | --- | --- | --- |
| GitHub Actions | Publicação/merge autorizado, workflow na `main` | Gates do SHA, artefatos e falha deliberada bloqueando deploy | Não executado remotamente |
| Oracle/wallet na VM | Deploy autorizado; wallet válida, mount `ro`, usuário/URL/driver/Flyway configurados; backup de fotos conferido | Startup/Flyway e criar/ler/atualizar vistoria com usuário de teste | Pendente; validação local anterior não prova VM |
| Google real | Origens OAuth, client-id e HTTPS configurados; conta autorizada para o fluxo vigente | Login, JWT utilizável e dados da conta correta | Pendente; stub E2E não prova Google |
| OCI real | Autorização para inferência/créditos e instance principal configurado | Análise concluída ou falha explícita, achado ligado à imagem | Pendente para esta release; validação histórica não prova novo SHA |
| SMTP real | Provedor/remetente autorizados; `PASSWORD_RECOVERY_SMTP_ENABLED=true`, host/porta/credenciais no env privado, `PASSWORD_RECOVERY_PUBLIC_URL=https://vistoria-app.com`, STARTTLS/auth ativos e CIDRs exatos do proxy configurados | Solicitação, recebimento apenas pela conta de teste, reset e JWT anterior negado; confirmar dois IPs reais independentes | Pendente; default503, caixa local não prova entrega real |
| Celular físico | URL HTTPS, consentimento de câmera e imagens de teste | Captura, upload, revisão, reabertura preservando fotos e PDF legível | Pendente; viewport mobile não prova câmera |
| Persistência real | Mounts e backup verificados, janela de recriação autorizada | Mesmos bytes recuperáveis antes/depois de recreate | Pendente; não executar `down --volumes` em produção |

Antes de ativar SMTP, configure `PASSWORD_RECOVERY_TRUSTED_PROXY_CIDRS`
com os saltos imediatos realmente controlados pelo deploy. Lista vazia atrás
do nginx agrega todas as pessoas no IP do proxy e compartilha sua quota;
aceitar qualquer CIDR permitiria spoofing. Confira a cadeia Cloudflare/nginx
com duas origens reais e header forjado. O workflow preserva variáveis manuais
no `.env`, mas não cria credenciais SMTP nem descobre essa topologia. A conta
local com email já registrado não recebe associação Google automática: o
retorno409 orienta senha/recuperação, sem emitir JWT.

Só declarar aceite real depois de completar os cenários autorizados. Se um
cenário não for autorizado ou estiver bloqueado, mantê-lo como pendência.

### Preparação de SMTP para recuperação

O deploy encaminha o SMTP existente no backend. A instalação nova permanece
desabilitada; nenhum hostname ou credencial utilizável é predefinido.
O remetente operacional proposto é `recuperacao@vistoria-app.com`: não é
cadastro de cliente nem caixa de recebimento criada pela aplicação.

Configurar estes valores nos **Repository variables** do GitHub:

| Variável | Valor/condição |
| --- | --- |
| `PASSWORD_RECOVERY_SMTP_ENABLED` | `false` durante preparação; `true` somente após as condições abaixo |
| `PASSWORD_RECOVERY_PUBLIC_URL` | `https://vistoria-app.com` |
| `PASSWORD_RECOVERY_SMTP_HOST` | Endpoint confirmado pelo provider |
| `PASSWORD_RECOVERY_SMTP_PORT` | `587` para STARTTLS; o adapter atual não configura TLS implícito da porta 465 |
| `PASSWORD_RECOVERY_SMTP_FROM` | Remetente aprovado no domínio verificado |
| `PASSWORD_RECOVERY_SMTP_AUTH` | `true` (default do backend) |
| `PASSWORD_RECOVERY_SMTP_STARTTLS` | `true` (default do backend) |
| `PASSWORD_RECOVERY_TRUSTED_PROXY_CIDRS` | Saltos confiáveis comprovados na topologia, sem aceitar toda a Internet |
| `PASSWORD_RECOVERY_RATE_LIMIT` | Opcional; default `5` por email/IP |
| `PASSWORD_RECOVERY_RATE_WINDOW` | Opcional; default `PT1H` |

Guardar `PASSWORD_RECOVERY_SMTP_USERNAME` e `PASSWORD_RECOVERY_SMTP_PASSWORD`
nos **Repository secrets**. Não publicar credenciais em vars, chat, PR ou
logs. O workflow não imprime os valores e grava `.env` com modo `0600`.
Vazio/ausente preserva recovery manual; para desligar, informar `false`
explicitamente. Campos ausentes não removem credenciais antigas. Rotação
exige substituir o secret e invalidar a credencial anterior no provider.

O helper recusa habilitação sem host, usuário, senha, remetente, URL HTTPS
e proxies confiáveis, ou com auth/STARTTLS desligados. Essa checagem comprova
presença/configuração segura; não comprova autenticação, quota, DNS, formato
de cada campo ou entrega. O backend mantém identidade do servidor e timeouts
de conexão/leitura/escrita de 5 segundos. Uma configuração completa que ainda
não autentica pode responder `202`; recebimento deve ser confirmado no smoke.

Ansible usa `app_password_recovery_env`, um mapa das mesmas chaves
`PASSWORD_RECOVERY_*`, fornecido por arquivo privado ou Vault. O default `{}`
preserva recovery do `.env` anterior. Slurp, render e check têm `no_log: true`.
O playbook copia o mesmo helper e executa `--check` antes de recriar containers;
configuração inválida aborta a subida, permanecendo no arquivo privado até
ser corrigida. O workflow valida antes de substituir o arquivo.
Não passar senha na linha de comando. Valores ocupam uma única linha;
o quoting mantém aspas, dólar e barra invertida literais no consumer Compose.

**OCI Email Delivery:** aproveitar a conta existente exige conferir quota,
região e permissões. Criar usuário técnico dedicado, grupo com
`use email-family` somente no compartimento do remetente e credencial SMTP
própria; a aplicação não precisa de privilégios administrativos. Criar Email
Domain, DKIM e approved sender na mesma região da conexão SMTP. Conferir o
endpoint em Email Delivery → Configuration, região `sa-saopaulo-1`.
O hostname esperado pelo padrão regional é
`smtp.email.sa-saopaulo-1.oci.oraclecloud.com`; ele continua **inferido**, sem
validação literal na Console ou conexão real nesta entrega.
Referências: [configuração](https://docs.oracle.com/en-us/iaas/Content/Email/Reference/gettingstarted_topic-Configure_the_SMTP_connection.htm),
[credencial SMTP](https://docs.oracle.com/en-us/iaas/Content/Email/Reference/gettingstarted_topic-create-smtp-credentials.htm),
[permissões](https://docs.oracle.com/en-us/iaas/Content/Email/Reference/gettingstarted_topic-create-policy.htm),
[approved senders](https://docs.oracle.com/en-us/iaas/Content/Email/Tasks/managingapprovedsenders.htm).

A [tabela oficial de limites OCI](https://docs.oracle.com/en-us/iaas/Content/General/service-limits/default.htm)
consultada em 2026-10-08 informa Always Free `0` envios/dia, Trial `200` e
PAYG `50.000`. Isso não atesta o limite desta tenancy. Duas consultas de
leitura a Limits retornaram `404 NotAuthorizedOrNotFound`: não distinguem
recurso indisponível de acesso insuficiente nem provam quota zero ou bloqueio
do Email Delivery. Não prometer envio gratuito; conferir Limits/Quotas/Usage
na Console e o modelo da conta antes de ativar.

No Cloudflare, publicar o CNAME DKIM exato gerado pelo OCI, **DNS-only** e sem
flattening. Para Américas, incorporar `include:rp.oracleemaildelivery.com`
ao SPF existente; se não houver, `v=spf1 include:rp.oracleemaildelivery.com ~all`.
Não criar um segundo SPF ou sobrescrever registros de outros serviços.
Confirmar domínio/DKIM ativos no provider. Acesso ao DNS autoritativo é
necessário. [OCI DKIM](https://docs.oracle.com/en-us/iaas/Content/Email/Tasks/configure-dkim-using-the-console.htm),
[OCI SPF](https://docs.oracle.com/en-us/iaas/Content/Email/Tasks/configurespf.htm),
[Cloudflare CNAME](https://developers.cloudflare.com/dns/manage-dns-records/troubleshooting/cname-domain-verification/).

**Alternativa operacional Resend Free:** se quota/administração OCI não puder
ser confirmada, o mesmo adapter aceita `smtp.resend.com`, porta `587`, usuário
`resend` e API key como senha SMTP. Exige conta, domínio verificado e API key;
não abre assinatura ou consumo pago automaticamente. O [plano oficial](https://resend.com/pricing?product=transactional)
consultado em 2026-10-08 oferece 3.000 emails/mês, 100/dia e três domínios.
Não habilitar overages ou plano pago como parte desta preparação. A integração
de [Domain Connect com Cloudflare](https://resend.com/changelog/new-domains-workflow)
pode facilitar DNS, mas ainda exige acesso humano autorizado. Usar os registros
exatos apresentados pelo Resend, em vez dos registros específicos do OCI.
[Configuração SMTP oficial](https://resend.com/docs/send-with-smtp).

Antes da ativação real: conferir quota/provider e saída de rede para 587,
domínio/remetente/DNS, credencial privada, proxies e conta LOCAL de teste com
destino humano autorizado. Executar solicitação → recebimento/caixa de spam
→ reset → rejeição da senha/JWT anteriores → rejeição de reuso, registrando
SHA/data/resultado em evidência privada, sem email/token. Conta Google não
recebe conversão para LOCAL. Para rollback operacional, configurar flag
`false` e recriar somente backend pelo fluxo autorizado. Não remover dados.

Os testes locais usam containers descartáveis sem rede e consumer Compose
real para verificar o ambiente; o adapter possui GreenMail local. Eles não
provam handshake com provider, entrega real ou acesso humano ao DNS.
Não foi enviado email nem criada credencial nesta preparação. Quota,
endpoint OCI literal, domínio, credenciais, cadeia de proxy e smoke humano
continuam pendentes. A fila de recuperação permanece volátil, conforme spec;
`202` não promete entrega e restart pode exigir nova solicitação.

## Persistência de fotos e primeira implantação do bind (2026-10-08)

A correção local monta `uploads:/app/uploads` no template Ansible e no
GitHub Actions override usado pela VM. O caminho no host é
`/opt/vistoria-app/uploads`, independente do filesystem do container.
O usuário do backend é preservado. UID/GID são consultados na imagem que
será implantada; apenas uploads recebe as permissões do runtime. O chown do runner fica restrito ao checkout `src/`.

**Não recriar o backend antes de preservar as fotos existentes.** O script
`_infra/scripts/prepare-uploads.py` é executado antes do override e do
`docker compose up`: consulta somente `.Mounts`, para o backend graciosamente enquanto
copia `/app/uploads` para `uploads-backups/`, preserva uma cópia recuperável,
compara os bytes antes/depois e aborta em conflito sem sobrescrever fotos.
Em erro, reinicia a instância antiga se ela estava rodando. Em sucesso,
mantém a instância antiga parada até a recriação, para impedir novas fotos
entre snapshot e troca. Em seguida prepara o bind para o UID do runtime. Os backups permanecem no host; não entram no repositório.

A imagem backend é compilada antes da preparação, sem parar o container
atual. A consulta usa `id`, sem montar wallet ou imprimir variáveis.

As mudanças foram provadas apenas em stacks locais descartáveis, incluindo
leitura da foto antiga e gravação de nova foto por usuário não-root após
recreate. **Mounts e dados atuais da VM não foram inspecionados nesta etapa.**
A primeira implantação real exige autorização, conferência do backup,
registro dos mounts e validação dirigida. Não remover backups nem executar
`down --volumes` no ambiente real. O role Ansible obtém a imagem de registry antes da mesma preparação, usando
uma cópia local do script, sem depender de checkout no servidor. A operação
real atual permanece git_pull; registry não foi implantado nesta etapa.
