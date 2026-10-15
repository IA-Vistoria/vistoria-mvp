package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ReferenciaAchadoFactoryTest {

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();
    private final ReferenciaAchadoFactory factory = new ReferenciaAchadoFactory(mapper);

    private ObservacaoAchado achado(String descricao) {
        return new ObservacaoAchado("Parede", "parede", "umidade", descricao, "Mancha escura", "Pode indicar umidade",
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA,
                "Conferir", "Topo da parede", null,
                new AnaliseVistoria.AreaMarcada(0.1, 0.2, 0.3, 0.4));
    }

    private ObservacaoImagem observacao(String storagePath, String descricao) {
        return new ObservacaoImagem(storagePath, AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, "Resumo",
                List.of("Avaliação somente visual"), null, List.of(achado(descricao), achado("Outro ponto")));
    }

    @Test
    void hashEhHexadecimalDeSha256EDeterministico() {
        String um = factory.hash(8L, 0, observacao("uploads/a.png", "Mancha na parede"));
        String dois = factory.hash(8L, 0, observacao("uploads/a.png", "Mancha na parede"));
        assertThat(um).hasSize(64).matches("[0-9a-f]{64}").isEqualTo(dois);
    }

    @Test
    void hashMudaComImagemIndiceOuConteudoDaAnalise() {
        String base = factory.hash(8L, 0, observacao("uploads/a.png", "Mancha na parede"));
        assertThat(factory.hash(9L, 0, observacao("uploads/a.png", "Mancha na parede"))).isNotEqualTo(base);
        assertThat(factory.hash(8L, 1, observacao("uploads/a.png", "Mancha na parede"))).isNotEqualTo(base);
        assertThat(factory.hash(8L, 0, observacao("uploads/a.png", "Mancha diferente"))).isNotEqualTo(base);
    }

    @Test
    void projecaoCanonicaFixaCamposOrdemENulos() {
        // Valor fixo: qualquer mudança de campo, ordem ou tratamento de nulos invalida referências já emitidas.
        assertThat(factory.hash(8L, 0, observacao("uploads/a.png", "Mancha na parede")))
                .isEqualTo(HASH_FIXO);
    }

    @Test
    void projecaoCanonicaTemPropriedadesOrdenadasENulosExplicitos() {
        String json = factory.projecaoCanonica(observacao("uploads/a.png", "Mancha na parede"));

        // Ordem alfabética no objeto raiz e nos achados; null aparece, não é omitido.
        assertThat(json).startsWith("{\"achados\":[{\"area\":\"parede\",\"areaMarcada\":{");
        assertThat(json).contains("\"mensagemGuiada\":null", "\"orientacaoNovaCaptura\":null", "\"modelo\":null");
        assertThat(json.indexOf("\"limitacoes\"")).isLessThan(json.indexOf("\"qualidade\""));
        assertThat(json.indexOf("\"qualidade\"")).isLessThan(json.indexOf("\"storagePath\""));
    }

    @Test
    void referenciaDaImagemPersistidaEIgualAQueOPreLaudoUsaria() throws Exception {
        ObservacaoImagem obs = observacao("uploads/a.png", "Mancha na parede");
        ImagemVistoria imagem = imagem(8L, "uploads/a.png", mapper.writeValueAsString(obs));

        ReferenciaAchado doBanco = factory.criar(imagem, 0);
        ReferenciaAchado doPreLaudo = factory.criar(8L, 0, obs);

        assertThat(doBanco).isEqualTo(doPreLaudo);
        assertThat(factory.confere(doBanco, imagem)).isTrue();
    }

    @Test
    void analiseAlteradaOuIndiceInexistenteNaoConfere() throws Exception {
        ImagemVistoria imagem = imagem(8L, "uploads/a.png",
                mapper.writeValueAsString(observacao("uploads/a.png", "Mancha na parede")));
        ReferenciaAchado referencia = factory.criar(imagem, 0);

        imagem.registrarAnaliseIndividual(mapper.writeValueAsString(observacao("uploads/a.png", "Mancha refeita pela IA")));

        assertThat(factory.confere(referencia, imagem)).isFalse();
        assertThat(factory.confere(new ReferenciaAchado(8L, 7, referencia.analiseHash()), imagem)).isFalse();
        assertThat(factory.confere(new ReferenciaAchado(99L, 0, referencia.analiseHash()), imagem)).isFalse();
        assertThatThrownBy(() -> factory.criar(imagem, 7)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void imagemSemAnaliseConcluidaNaoGeraReferencia() {
        ImagemVistoria semAnalise = imagem(8L, "uploads/a.png", null);
        assertThatThrownBy(() -> factory.criar(semAnalise, 0)).isInstanceOf(IllegalStateException.class);
        assertThat(factory.confere(new ReferenciaAchado(8L, 0, "0".repeat(64)), semAnalise)).isFalse();
    }

    private ImagemVistoria imagem(long id, String url, String analiseJson) {
        Vistoria vistoria = new Vistoria();
        AmbienteVistoria sala = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(sala));
        ImagemVistoria imagem = new ImagemVistoria(vistoria, sala, CategoriaEvidencia.VISAO_GERAL, url, LocalDateTime.now());
        ReflectionTestUtils.setField(imagem, "id", id);
        if (analiseJson != null) {
            imagem.registrarAnaliseIndividual(analiseJson);
        }
        return imagem;
    }

    private static final String HASH_FIXO = "9c2e8caca1a1b0acf5851d8d6f2745adf3a21d58d1352ba1dbfbb011d2720d9e";
}
