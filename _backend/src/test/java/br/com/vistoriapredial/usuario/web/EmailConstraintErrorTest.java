package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.shared.web.error.GlobalExceptionHandler;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockHttpServletRequest;

import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;

class EmailConstraintErrorTest {
    @ParameterizedTest
    @ValueSource(strings = {"UK_TB_USUARIO_EMAIL", "APP.UK_TB_USUARIO_EMAIL", "\"PUBLIC.UK_TB_USUARIO_EMAIL_INDEX_4 ON PUBLIC.TB_USUARIO"})
    void conflitoConhecidoRetorna409SemSql(String name) {
        var cause = new ConstraintViolationException("interno-sensivel", new SQLException(), name);
        var error = new DataIntegrityViolationException("interno-sensivel", cause);
        var request = new MockHttpServletRequest("POST", "/api/auth/register");
        var result = new GlobalExceptionHandler().handleUnexpected(error, request);
        assertThat(result.getStatusCode().value()).isEqualTo(409);
        assertThat(result.getBody().getDetail()).isEqualTo("Email já cadastrado");
        assertThat(result.getBody().getType().toString()).isEqualTo("urn:vistoria:problem:email-already-exists");
    }

    @ParameterizedTest
    @ValueSource(strings = {"UK_OUTRA_TABELA", "UK_TB_USUARIO_EMAIL_OUTRO"})
    void constraintDesconhecidaPermanece500Seguro(String name) {
        var cause = new ConstraintViolationException("interno-sensivel", new SQLException(), name);
        var result = new GlobalExceptionHandler().handleUnexpected(new DataIntegrityViolationException("interno-sensivel", cause),
                new MockHttpServletRequest("POST", "/api/auth/register"));
        assertThat(result.getStatusCode().value()).isEqualTo(500);
        assertThat(result.getBody().getDetail()).isEqualTo("Ocorreu um erro interno inesperado.");
    }
}
