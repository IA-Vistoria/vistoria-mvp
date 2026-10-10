package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BuscaUsuarioPorEmailTest {

    @Mock
    private UsuarioRepository repository;

    private BuscaUsuarioPorEmail busca;

    @BeforeEach
    void setUp() {
        busca = new BuscaUsuarioPorEmail(repository);
    }

    @Test
    void correspondenciaExataVenceEquivalentes() {
        Usuario exato = usuario("A@x.com");
        when(repository.findByEmail("A@x.com")).thenReturn(Optional.of(exato));

        assertThat(busca.buscar("A@x.com")).containsSame(exato);
    }

    @Test
    void encontraContaAntigaPorEquivalenteUnico() {
        Usuario antigo = usuario("Fulano@Gmail.com");
        when(repository.findByEmail("fulano@gmail.com")).thenReturn(Optional.empty());
        when(repository.findByEmailIgnoreCase("fulano@gmail.com")).thenReturn(List.of(antigo));

        assertThat(busca.buscar("fulano@gmail.com")).containsSame(antigo);
    }

    @Test
    void doisEquivalentesSemCorrespondenciaExataNaoEscolhemConta() {
        when(repository.findByEmail("a@x.com")).thenReturn(Optional.empty());
        when(repository.findByEmailIgnoreCase("a@x.com"))
                .thenReturn(List.of(usuario("A@x.com"), usuario("a@X.com")));

        assertThat(busca.buscar("a@x.com")).isEmpty();
    }

    @Test
    void ignoraEspacosNasPontasDoEmailDigitado() {
        Usuario conta = usuario("fulano@gmail.com");
        when(repository.findByEmail("fulano@gmail.com")).thenReturn(Optional.of(conta));

        assertThat(busca.buscar("  fulano@gmail.com  ")).containsSame(conta);
    }

    @Test
    void normalizaParaMinusculasSemEspacos() {
        assertThat(BuscaUsuarioPorEmail.normalizar(" Fulano@Gmail.COM ")).isEqualTo("fulano@gmail.com");
    }

    private Usuario usuario(String email) {
        return new Usuario("Pessoa", email, "hash", PerfilEnum.ROLE_CLIENTE);
    }
}
