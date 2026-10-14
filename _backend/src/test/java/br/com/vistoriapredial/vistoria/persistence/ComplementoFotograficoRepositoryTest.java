package br.com.vistoriapredial.vistoria.persistence;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ComplementoFotografico;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
class ComplementoFotograficoRepositoryTest {

    private static final String HASH = "a".repeat(64);
    private static final String FINGERPRINT = "b".repeat(64);

    @Autowired private ComplementoFotograficoRepository complementos;
    @Autowired private VistoriaRepository vistorias;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private EntityManager entityManager;
    @Autowired private JdbcTemplate jdbc;

    private Vistoria vistoria;
    private AmbienteVistoria sala;
    private ImagemVistoria original;
    private ImagemVistoria detalhe;

    @BeforeEach
    void preparar() {
        Usuario cliente = usuarios.save(new Usuario("Cliente", UUID.randomUUID() + "@teste.com", "hash", PerfilEnum.ROLE_CLIENTE));
        vistoria = new Vistoria();
        vistoria.setCliente(cliente);
        sala = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(sala));
        original = new ImagemVistoria(vistoria, sala, CategoriaEvidencia.VISAO_GERAL, "uploads/original.jpg", LocalDateTime.now());
        detalhe = new ImagemVistoria(vistoria, sala, CategoriaEvidencia.DETALHE, "uploads/detalhe.jpg", LocalDateTime.now());
        vistoria.getImagens().add(original);
        vistoria.getImagens().add(detalhe);
        vistoria = vistorias.saveAndFlush(vistoria);
        original = vistoria.getImagens().get(0);
        detalhe = vistoria.getImagens().get(1);
    }

    private ComplementoFotografico novo(UUID solicitacao, ImagemVistoria detalheDoComplemento) {
        return new ComplementoFotografico(UUID.randomUUID(), solicitacao, vistoria, sala, original, 0, HASH,
                detalheDoComplemento, "{\"origem\":true}", "[]", FINGERPRINT, LocalDateTime.now());
    }

    @Test
    void persisteComSnapshotsGrandesEListaPorOrdemDeCriacao() {
        String snapshot = "{\"descricao\":\"" + "mancha ".repeat(900) + "\"}";
        ComplementoFotografico c = new ComplementoFotografico(UUID.randomUUID(), UUID.randomUUID(), vistoria, sala,
                original, 1, HASH, detalhe, snapshot, "[{\"decisao\":\"CONTESTO\"}]", FINGERPRINT, LocalDateTime.now());
        complementos.saveAndFlush(c);
        entityManager.clear();

        List<ComplementoFotografico> lidos = complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoria.getId());

        assertThat(lidos).singleElement().satisfies(lido -> {
            assertThat(lido.getOrigemSnapshot()).isEqualTo(snapshot);
            assertThat(lido.getManifestacoesAnteriores()).isEqualTo("[{\"decisao\":\"CONTESTO\"}]");
            assertThat(lido.getStatus()).isEqualTo(StatusAnaliseImagem.PENDENTE);
            assertThat(lido.getIndiceAchado()).isEqualTo(1);
            assertThat(lido.getAnaliseHash()).isEqualTo(HASH);
            assertThat(lido.getDispensadoEm()).isNull();
        });
    }

    @Test
    void mesmaSolicitacaoNaMesmaVistoriaViolaUnicidade() {
        UUID solicitacao = UUID.randomUUID();
        complementos.saveAndFlush(novo(solicitacao, detalhe));
        ImagemVistoria outra = new ImagemVistoria(vistoria, sala, CategoriaEvidencia.DETALHE, "uploads/outro.jpg", LocalDateTime.now());
        vistoria.getImagens().add(outra);
        vistoria = vistorias.saveAndFlush(vistoria);
        ImagemVistoria outraSalva = vistoria.getImagens().get(2);

        assertThatThrownBy(() -> complementos.saveAndFlush(novo(solicitacao, outraSalva)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void umaFotoDeDetalheServeSoUmComplemento() {
        complementos.saveAndFlush(novo(UUID.randomUUID(), detalhe));

        assertThatThrownBy(() -> complementos.saveAndFlush(novo(UUID.randomUUID(), detalhe)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void integridadeReferencialImpedeApagarFotosReferenciadas() {
        complementos.saveAndFlush(novo(UUID.randomUUID(), detalhe));

        assertThatThrownBy(() -> jdbc.update("delete from tb_imagem_vistoria where id = ?", detalhe.getId()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("delete from tb_imagem_vistoria where id = ?", original.getId()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(complementos.existsByImagemOrigemIdOrImagemDetalheId(original.getId(), -1L)).isTrue();
        assertThat(complementos.existsByImagemOrigemIdOrImagemDetalheId(-1L, detalhe.getId())).isTrue();
    }

    @Test
    void tabelaTemRestricoesDeNuloEHashComTamanhoFixo() {
        assertThatThrownBy(() -> jdbc.update(
                "insert into tb_complemento_foto (id, solicitacao_id, vistoria_id, ambiente_id, imagem_origem_id, indice_achado, "
                        + "analise_hash, imagem_detalhe_id, origem_snapshot, status, data_criacao, tentativas, fingerprint_upload) "
                        + "values (?, ?, ?, ?, ?, 0, null, ?, '{}', 'PENDENTE', CURRENT_TIMESTAMP, 0, ?)",
                UUID.randomUUID().toString(), UUID.randomUUID().toString(), vistoria.getId(), sala.getId(),
                original.getId(), detalhe.getId(), FINGERPRINT))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void entidadeRejeitaDetalheIgualAOriginalEHashInvalido() {
        assertThatThrownBy(() -> new ComplementoFotografico(UUID.randomUUID(), UUID.randomUUID(), vistoria, sala,
                original, 0, HASH, original, "{}", null, FINGERPRINT, LocalDateTime.now()))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new ComplementoFotografico(UUID.randomUUID(), UUID.randomUUID(), vistoria, sala,
                original, 0, "curto", detalhe, "{}", null, FINGERPRINT, LocalDateTime.now()))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
