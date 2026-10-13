package br.com.vistoriapredial.integration.gemini;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.ia.provider", havingValue = "gemini")
@EnableConfigurationProperties(GeminiProperties.class)
public class GeminiConfiguration {
    public static final String API_URL = "https://generativelanguage.googleapis.com/v1beta";

    @Bean
    GeminiIntegrationService geminiIntegrationService(StorageService storage, ObjectMapper mapper,
            AnaliseVistoriaDocumentFactory factory, Clock clock, GeminiProperties properties) {
        var http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(properties.connectTimeoutMs()))
                .followRedirects(HttpClient.Redirect.NEVER).build();
        var requestFactory = new JdkClientHttpRequestFactory(http);
        requestFactory.setReadTimeout(Duration.ofMillis(properties.readTimeoutMs()));
        var client = RestClient.builder().baseUrl(API_URL).requestFactory(requestFactory)
                .defaultHeader("x-goog-api-key", properties.apiKey()).build();
        return new GeminiIntegrationService(storage, mapper, factory, clock, properties, client);
    }
}
