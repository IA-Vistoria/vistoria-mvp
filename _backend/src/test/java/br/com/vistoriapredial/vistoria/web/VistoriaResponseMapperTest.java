package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
import br.com.vistoriapredial.vistoria.application.analysis.ResultadoAnaliseCalculator;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchadoStore;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class VistoriaResponseMapperTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private VistoriaResponseMapper mapper;

    @BeforeEach
    void setUp() {
        PreLaudoParser parser = new PreLaudoParser(objectMapper, new ResultadoAnaliseCalculator());
        RevisaoAchadoStore reviewStore = new RevisaoAchadoStore(objectMapper);
        mapper = new VistoriaResponseMapper(parser, reviewStore);
    }

    @Test
    void deveMapearComSucessoVistoriaComAnaliseDivergenteAdotandoCalculoCanonico() {
        Vistoria vistoria = criarVistoriaComImagem();
        // Análise onde o JSON legado declara APROVADO, mas as evidências têm defeito ALTO (mofo)
        String jsonLegadoDivergente = """
                {
                  "version": 2,
                  "execution": {
                    "provider": "oci",
                    "model": "google.gemini-2.5-flash",
                    "promptVersion": "vistoria-visual-v2",
                    "analysisId": "ana-7",
                    "completedAt": "2026-09-30T20:00:00Z"
                  },
                  "images": [{
                    "imageId": 31,
                    "storagePath": "uploads/banheiro.webp",
                    "environment": {"id": 8, "name": "Banheiro", "category": "VISAO_GERAL"},
                    "imageQuality": "SUFICIENTE",
                    "summary": "Mofo aparente na parede do banheiro.",
                    "limitations": [],
                    "captureGuidance": null,
                    "findings": [{
                      "criterion": "Integridade aparente da parede",
                      "area": "parede",
                      "type": "mofo_aparente",
                      "description": "Manchas escuras.",
                      "evidence": "Distribuição extensa.",
                      "impact": "Pode indicar umidade.",
                      "severity": "ALTA",
                      "confidence": "ALTA",
                      "recommendation": "Avaliar umidade.",
                      "location": "parede"
                    }]
                  }],
                  "environments": [{
                    "id": 8,
                    "name": "Banheiro",
                    "result": "APROVADO",
                    "resultReason": "Legado antigo."
                  }],
                  "overallResult": "APROVADO",
                  "overallReason": "Legado antigo."
                }
                """;
        vistoria.setPreLaudoIa(jsonLegadoDivergente);

        VistoriaResponseDto response = mapper.toResponse(vistoria);

        assertThat(response).isNotNull();
        assertThat(response.analiseIa()).isNotNull();
        // O resultado recalculado canônico prevalece sem estourar exceção
        assertThat(response.analiseIa().resultadoGeral())
                .isEqualTo(br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria.ResultadoAnalise.NAO_APROVADO);
    }

    @Test
    void deveTolerarPreLaudoInvalidoOuCorrompidoSemLancarExcecao() {
        Vistoria vistoria = criarVistoriaComImagem();
        vistoria.setPreLaudoIa("{\"version\": 999, \"conteudo\": \"invalido\"}");

        VistoriaResponseDto response = mapper.toResponse(vistoria);

        assertThat(response).isNotNull();
        assertThat(response.analiseIa()).isNull();
        assertThat(response.id()).isEqualTo(10L);
    }

    @Test
    void deveMapearItensDispensadosDoAmbiente() {
        Vistoria vistoria = criarVistoriaComImagem();
        AmbienteVistoria ambiente = vistoria.getAmbientes().get(0);
        ReflectionTestUtils.setField(ambiente, "elementosDispensados", Set.of(br.com.vistoriapredial.vistoria.domain.ElementoInspecao.JANELA_ESQUADRIA));

        VistoriaResponseDto response = mapper.toResponse(vistoria);

        assertThat(response.ambientes().get(0).elementosDispensados())
                .containsExactly("JANELA_ESQUADRIA");
    }

    private Vistoria criarVistoriaComImagem() {
        Usuario cliente = new Usuario("Cliente", "cliente@teste.com", "hash", br.com.vistoriapredial.usuario.domain.PerfilEnum.ROLE_CLIENTE);
        ReflectionTestUtils.setField(cliente, "id", 1L);

        Vistoria vistoria = new Vistoria();
        ReflectionTestUtils.setField(vistoria, "id", 10L);
        vistoria.setCliente(cliente);
        ReflectionTestUtils.setField(vistoria, "endereco", "Rua das Flores, 100");

        AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.BANHEIRO, "Banheiro", 0);
        ReflectionTestUtils.setField(ambiente, "id", 8L);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));

        ImagemVistoria imagem = new ImagemVistoria(
                vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL,
                "uploads/banheiro.webp", LocalDateTime.of(2026, 9, 30, 19, 50));
        imagem.setId(31L);
        vistoria.getImagens().add(imagem);

        return vistoria;
    }
}
