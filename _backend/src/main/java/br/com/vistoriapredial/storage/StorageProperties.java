package br.com.vistoriapredial.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "storage")
public record StorageProperties(String provider, String endpoint, String serviceKey, String bucket) {
}
