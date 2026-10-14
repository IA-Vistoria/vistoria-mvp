# A18 — encerramento previsível dos servidores HTTP de teste

Autorizado no fechamento da avaliação cliente em 14/10/2026. Base `b236e0f`.
Escopo: configuração e regressão do runtime de testes, sem alterar produção,
dependências, timeout do Surefire ou assertions existentes.

## Evidência e hipótese

Suíte de 901 testes reproduziu o kill após 30 s de `System.exit(0)`.
O dump aponta SpringApplicationShutdownHook em Acceptor.stop. O bytecode do
Tomcat instalado (10.1.19) mostra que wildcard exige escolher uma interface para
desbloquear accept; endereço explícito usa o próprio endpoint. Mesma integração
DispensaElemento: 6/6 nos dois casos; endereço padrão levou 14,859 s, enquanto
`-Dserver.address=127.0.0.1` levou 3,652 s. A interface específica da máquina não
foi identificada; não atribuir causa a VPN/hardware sem prova.

## Critérios

- AC-01: servidor real de teste responde `/api/config` e fecha o contexto em <3 s.
- AC-02: servidor de teste usa loopback; socket deixa de aceitar conexões após close.
- AC-03: suíte/gate completo passam sem a mensagem de kill forçado do Surefire.
- AC-04: testes HTTP reais permanecem ativos; produção e timeout não são modificados.

Fallback TLC já documentado na feature principal. Nenhum provider externo é usado.
