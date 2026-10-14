# Desenho

Fixar `server.address=127.0.0.1` apenas no application.properties de test/resources.
O socket continua real com porta efêmera. Evita seleção automática de interfaces
no desbloqueio do accept do Tomcat e não expõe o servidor de testes na rede.

Teste de integração usa a aplicação real, consulta pública e fechamento síncrono
com assertTimeout (não preemptivo). Verifica que o socket realmente fechou.
Não trocar RANDOM_PORT por MockMvc, não forçar System.exit nem aumentar timeout.
Reprodução anterior e experimento de uma variável antecederam a implementação.
