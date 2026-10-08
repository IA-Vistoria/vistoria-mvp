package br.com.vistoriapredial.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

@Configuration
@EnableAsync
@EnableScheduling
public class AsyncConfig {

    @Bean(name = "analysisExecutor")
    public TaskExecutor analysisExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        // Esse pool agora atende dois tipos de job: a análise de cada foto
        // isolada (disparada no upload) e a montagem final no envio da
        // vistoria (que espera essas análises terminarem). Com poucas
        // threads, enviar várias fotos rápido pode ocupar tudo e deixar o
        // job de montagem final esperando na fila sem necessidade.
        executor.setCorePoolSize(4);
        executor.setMaxPoolSize(6);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("vistoria-analysis-");
        executor.initialize();
        return executor;
    }
}
