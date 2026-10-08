package br.com.vistoriapredial.usuario.application;
public interface PasswordMailSender {
    void send(String email, String link);
    default boolean isAvailable() { return true; }
}
