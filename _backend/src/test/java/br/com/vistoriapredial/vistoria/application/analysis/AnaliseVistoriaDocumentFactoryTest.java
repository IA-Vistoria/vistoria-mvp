package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoAnaliseIa;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AnaliseVistoriaDocumentFactoryTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final AnaliseVistoriaDocumentFactory factory =
            new AnaliseVistoriaDocumentFactory(objectMapper, new ResultadoAnaliseCalculator());

    @Test
    void deveSerializarTodosOsCamposNomeadosDoDocumentoCanonico() throws Exception {
        String document = factory.criar(solicitacao(), execucao(), List.of(observacaoAlta()));

        JsonNode root = objectMapper.readTree(document);
        assertThat(root.path("version").intValue()).isEqualTo(2);
        assertThat(root.path("execution").path("provider").textValue()).isEqualTo("oci");
        assertThat(root.path("execution").path("model").textValue()).isEqualTo("google.gemini-2.5-flash");
        assertThat(root.path("execution").path("promptVersion").textValue()).isEqualTo("vistoria-visual-v2");
        assertThat(root.path("execution").path("analysisId").textValue()).isEqualTo("ana-7");
        assertThat(root.path("execution").path("completedAt").textValue())
                .isEqualTo("2026-09-30T20:00:00Z");

        JsonNode image = root.path("images").get(0);
        assertThat(image.path("imageId").longValue()).isEqualTo(31L);
        assertThat(image.path("storagePath").textValue()).isEqualTo("uploads/banheiro.webp");
        assertThat(image.path("environment").path("id").longValue()).isEqualTo(8L);
        assertThat(image.path("environment").path("name").textValue()).isEqualTo("Banheiro");
        assertThat(image.path("environment").path("category").textValue()).isEqualTo("VISAO_GERAL");
        assertThat(image.path("imageQuality").textValue()).isEqualTo("SUFICIENTE");
        assertThat(image.path("summary").textValue()).isEqualTo("Mofo aparente na parede.");
        assertThat(image.path("limitations").get(0).textValue()).isEqualTo("Sem medição de umidade.");
        assertThat(image.path("captureGuidance").isNull()).isTrue();

        JsonNode finding = image.path("findings").get(0);
        assertThat(finding.path("criterion").textValue()).isEqualTo("Integridade aparente da parede");
        assertThat(finding.path("area").textValue()).isEqualTo("parede");
        assertThat(finding.path("type").textValue()).isEqualTo("UMIDADE_OU_MOFO_APARENTE");
        assertThat(finding.path("description").textValue()).isEqualTo("Manchas escuras visíveis.");
        assertThat(finding.path("evidence").textValue()).isEqualTo("Padrão irregular na superfície.");
        assertThat(finding.path("impact").textValue()).isEqualTo("Pode indicar degradação do revestimento.");
        assertThat(finding.path("severity").textValue()).isEqualTo("ALTA");
        assertThat(finding.path("confidence").textValue()).isEqualTo("ALTA");
        assertThat(finding.path("recommendation").textValue()).isEqualTo("Avaliar a origem da umidade.");
        assertThat(finding.path("location").textValue()).isEqualTo("Parede ao fundo");
        assertThat(finding.path("guidance").textValue())
                .isEqualTo("Notei um possível sinal de umidade na parede. Pode tocar a região pra ver se está úmida?");
        JsonNode boundingBox = finding.path("boundingBox");
        assertThat(boundingBox.path("x").doubleValue()).isEqualTo(0.2);
        assertThat(boundingBox.path("y").doubleValue()).isEqualTo(0.3);
        assertThat(boundingBox.path("width").doubleValue()).isEqualTo(0.4);
        assertThat(boundingBox.path("height").doubleValue()).isEqualTo(0.25);

        JsonNode environment = root.path("environments").get(0);
        assertThat(environment.path("id").longValue()).isEqualTo(8L);
        assertThat(environment.path("name").textValue()).isEqualTo("Banheiro");
        assertThat(environment.path("result").textValue()).isEqualTo("NAO_APROVADO");
        assertThat(environment.path("resultReason").textValue())
                .isEqualTo("Foi identificado ao menos um achado de alta ou crítica gravidade.");
        assertThat(root.path("overallResult").textValue()).isEqualTo("NAO_APROVADO");
        assertThat(root.path("overallReason").textValue())
                .isEqualTo("Ao menos um ambiente possui achado de alta ou crítica gravidade.");
    }

    @Test
    void deveConservarIdentidadesLocaisSemAceitarIdsDaObservacao() throws Exception {
        String document = factory.criar(solicitacao(), execucao(), List.of(observacaoAlta()));

        JsonNode image = objectMapper.readTree(document).path("images").get(0);

        assertThat(image.path("imageId").longValue()).isEqualTo(31L);
        assertThat(image.path("environment").path("id").longValue()).isEqualTo(8L);
        assertThat(image.path("environment").path("name").textValue()).isEqualTo("Banheiro");
        assertThat(image.path("environment").path("category").textValue()).isEqualTo("VISAO_GERAL");
    }

    @Test
    void deveDerivarResultadoDosAchadosSemReceberDecisaoLivre() throws Exception {
        String document = factory.criar(solicitacao(), execucao(), List.of(observacaoAlta()));

        JsonNode root = objectMapper.readTree(document);

        assertThat(root.path("environments").get(0).path("result").textValue())
                .isEqualTo("NAO_APROVADO");
        assertThat(root.path("overallResult").textValue()).isEqualTo("NAO_APROVADO");
    }

    @Test
    void deveDerivarInconclusivoQuandoAImagemForInsuficiente() throws Exception {
        AnaliseVistoriaDocumentFactory.ObservacaoImagem insuficiente =
                new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                        "uploads/banheiro.webp",
                        AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE,
                        "Imagem escura demais para análise.",
                        List.of("Baixa iluminação."),
                        "Refaça a foto com a luz acesa.",
                        List.of());

        String document = factory.criar(solicitacao(), execucao(), List.of(insuficiente));
        JsonNode root = objectMapper.readTree(document);

        assertThat(root.path("environments").get(0).path("result").textValue())
                .isEqualTo("INCONCLUSIVO");
        assertThat(root.path("overallResult").textValue()).isEqualTo("INCONCLUSIVO");
        assertThat(root.path("images").get(0).path("captureGuidance").textValue())
                .isEqualTo("Refaça a foto com a luz acesa.");
    }

    @Test
    void deveDescartarAreaMarcadaForaDosLimitesDaImagem() throws Exception {
        AnaliseVistoriaDocumentFactory.ObservacaoImagem observacao =
                new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                        "uploads/banheiro.webp",
                        AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                        "Mofo aparente na parede.",
                        List.of("Sem medição de umidade."),
                        null,
                        List.of(new AnaliseVistoriaDocumentFactory.ObservacaoAchado(
                                "Integridade aparente da parede",
                                "parede",
                                "UMIDADE_OU_MOFO_APARENTE",
                                "Manchas escuras visíveis.",
                                "Padrão irregular na superfície.",
                                "Pode indicar degradação do revestimento.",
                                AnaliseVistoria.GravidadeAchado.ALTA,
                                AnaliseVistoria.ConfiancaAchado.ALTA,
                                "Avaliar a origem da umidade.",
                                "Parede ao fundo",
                                "Notei um possível sinal de umidade na parede.",
                                // x + width > 1: a IA "alucinou" uma caixa maior que a própria foto.
                                new AnaliseVistoria.AreaMarcada(0.8, 0.1, 0.5, 0.2))));

        String document = factory.criar(solicitacao(), execucao(), List.of(observacao));
        JsonNode finding = objectMapper.readTree(document).path("images").get(0).path("findings").get(0);

        assertThat(finding.path("boundingBox").isNull()).isTrue();
    }

    @Test
    void deveRejeitarObservacaoDeEvidenciaDesconhecida() {
        AnaliseVistoriaDocumentFactory.ObservacaoImagem desconhecida =
                new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                        "uploads/desconhecida.webp",
                        AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                        "Sem achados.", List.of(), null, List.of());

        assertThatThrownBy(() -> factory.criar(solicitacao(), execucao(), List.of(desconhecida)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("A observação referencia uma evidência desconhecida.");
    }

    @Test
    void deveRejeitarEvidenciaSemObservacao() {
        assertThatThrownBy(() -> factory.criar(solicitacao(), execucao(), List.of()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Cada evidência deve possuir exatamente uma observação.");
    }

    @Test
    void deveRejeitarObservacaoDuplicadaDaMesmaEvidencia() {
        assertThatThrownBy(() -> factory.criar(
                solicitacao(), execucao(), List.of(observacaoAlta(), observacaoAlta())))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Cada evidência deve possuir exatamente uma observação.");
    }

    @Test
    void deveRejeitarMetadadoDeExecucaoIncompleto() {
        assertThatThrownBy(() -> new AnaliseVistoriaDocumentFactory.MetadadosExecucao(
                " ", "google.gemini-2.5-flash", "vistoria-visual-v2", "ana-7", Instant.now()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("O provedor da análise é obrigatório.");
    }

    private SolicitacaoAnaliseIa solicitacao() {
        return new SolicitacaoAnaliseIa(12L, List.of(new EvidenciaAnaliseIa(
                31L,
                8L,
                "Banheiro",
                CategoriaEvidencia.VISAO_GERAL,
                "uploads/banheiro.webp",
                "image/webp")));
    }

    private AnaliseVistoriaDocumentFactory.MetadadosExecucao execucao() {
        return new AnaliseVistoriaDocumentFactory.MetadadosExecucao(
                "oci",
                "google.gemini-2.5-flash",
                "vistoria-visual-v2",
                "ana-7",
                Instant.parse("2026-09-30T20:00:00Z"));
    }

    private AnaliseVistoriaDocumentFactory.ObservacaoImagem observacaoAlta() {
        return new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                "uploads/banheiro.webp",
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Mofo aparente na parede.",
                List.of("Sem medição de umidade."),
                null,
                List.of(new AnaliseVistoriaDocumentFactory.ObservacaoAchado(
                        "Integridade aparente da parede",
                        "parede",
                        "UMIDADE_OU_MOFO_APARENTE",
                        "Manchas escuras visíveis.",
                        "Padrão irregular na superfície.",
                        "Pode indicar degradação do revestimento.",
                        AnaliseVistoria.GravidadeAchado.ALTA,
                        AnaliseVistoria.ConfiancaAchado.ALTA,
                        "Avaliar a origem da umidade.",
                        "Parede ao fundo",
                        "Notei um possível sinal de umidade na parede. Pode tocar a região pra ver se está úmida?",
                        new AnaliseVistoria.AreaMarcada(0.2, 0.3, 0.4, 0.25))));
    }

    @Test
    void deveDesserializarObservacaoImagemLegadaSemVersaoPromptNemModelo() throws Exception {
        String jsonLegado = """
                {
                  "storagePath": "uploads/sala.jpg",
                  "qualidade": "SUFICIENTE",
                  "resumo": "Sala em bom estado.",
                  "limitacoes": [],
                  "achados": []
                }
                """;
        AnaliseVistoriaDocumentFactory.ObservacaoImagem obs =
                objectMapper.readValue(jsonLegado, AnaliseVistoriaDocumentFactory.ObservacaoImagem.class);
        assertThat(obs.storagePath()).isEqualTo("uploads/sala.jpg");
        assertThat(obs.versaoPrompt()).isNull();
        assertThat(obs.modelo()).isNull();
    }

    @Test
    void deveDesserializarObservacaoImagemComVersaoPromptEModelo() throws Exception {
        String jsonNovo = """
                {
                  "storagePath": "uploads/sala.jpg",
                  "qualidade": "SUFICIENTE",
                  "resumo": "Sala em bom estado.",
                  "limitacoes": [],
                  "achados": [],
                  "versaoPrompt": "oci-gemini-evidencia-v4",
                  "modelo": "google.gemini-2.5-flash"
                }
                """;
        AnaliseVistoriaDocumentFactory.ObservacaoImagem obs =
                objectMapper.readValue(jsonNovo, AnaliseVistoriaDocumentFactory.ObservacaoImagem.class);
        assertThat(obs.versaoPrompt()).isEqualTo("oci-gemini-evidencia-v4");
        assertThat(obs.modelo()).isEqualTo("google.gemini-2.5-flash");
    }

    @Test
    void devePreservarPerguntaVerificacaoEOpcoesRespostaNaIdaEVoltaFactoryJsonParser() {
        AnaliseVistoriaDocumentFactory.ObservacaoAchado achado = new AnaliseVistoriaDocumentFactory.ObservacaoAchado(
                "Integridade aparente da parede",
                "parede",
                "UMIDADE_OU_MOFO_APARENTE",
                "Manchas escuras visíveis.",
                "Padrão irregular na superfície.",
                "Pode indicar degradação do revestimento.",
                AnaliseVistoria.GravidadeAchado.ALTA,
                AnaliseVistoria.ConfiancaAchado.ALTA,
                "Avaliar a origem da umidade.",
                "Parede ao fundo",
                "Notei um possível sinal de umidade na parede.",
                new AnaliseVistoria.AreaMarcada(0.2, 0.3, 0.4, 0.25),
                "UMIDADE_INFILTRACAO",
                "A mancha está úmida ao toque?",
                List.of(
                        new AnaliseVistoriaDocumentFactory.OpcaoResposta("Está úmida", "CONCORDO", "Está úmida ao toque."),
                        new AnaliseVistoriaDocumentFactory.OpcaoResposta("Não é mancha", "CONTESTO", "Não é uma mancha.")
                )
        );

        AnaliseVistoriaDocumentFactory.ObservacaoImagem obs = new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                "uploads/banheiro.webp",
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Mofo aparente na parede.",
                List.of("Sem medição de umidade."),
                null,
                List.of(achado)
        );

        String json = factory.criar(solicitacao(), execucao(), List.of(obs));

        br.com.vistoriapredial.vistoria.domain.Vistoria vistoria = new br.com.vistoriapredial.vistoria.domain.Vistoria();
        br.com.vistoriapredial.vistoria.domain.AmbienteVistoria ambiente =
                br.com.vistoriapredial.vistoria.domain.AmbienteVistoria.criar(
                        br.com.vistoriapredial.vistoria.domain.TipoAmbiente.BANHEIRO, "Banheiro", 0);
        vistoria.configurarRoteiro(br.com.vistoriapredial.vistoria.domain.TipoImovel.APARTAMENTO, List.of(ambiente));
        org.springframework.test.util.ReflectionTestUtils.setField(ambiente, "id", 8L);
        br.com.vistoriapredial.vistoria.domain.ImagemVistoria imagem =
                new br.com.vistoriapredial.vistoria.domain.ImagemVistoria(
                        vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL,
                        "uploads/banheiro.webp", java.time.LocalDateTime.now());
        imagem.setId(31L);
        vistoria.getImagens().add(imagem);

        PreLaudoParser parser = new PreLaudoParser(objectMapper);
        AnaliseVistoria analise = parser.parse(vistoria, json);

        AnaliseVistoria.AchadoIa achadoParsed = analise.imagens().getFirst().achados().getFirst();
        assertThat(achadoParsed.perguntaVerificacao()).isEqualTo("A mancha está úmida ao toque?");
        assertThat(achadoParsed.opcoesResposta()).hasSize(2);
        assertThat(achadoParsed.opcoesResposta().get(0).rotulo()).isEqualTo("Está úmida");
        assertThat(achadoParsed.opcoesResposta().get(0).decisao()).isEqualTo("CONCORDO");
        assertThat(achadoParsed.opcoesResposta().get(0).contexto()).isEqualTo("Está úmida ao toque.");
        assertThat(achadoParsed.opcoesResposta().get(1).rotulo()).isEqualTo("Não é mancha");
        assertThat(achadoParsed.opcoesResposta().get(1).decisao()).isEqualTo("CONTESTO");
        assertThat(achadoParsed.opcoesResposta().get(1).contexto()).isEqualTo("Não é uma mancha.");
    }

    @Test
    void semComplementosMantemODocumentoV2SemChaveComplements() throws Exception {
        JsonNode root = objectMapper.readTree(factory.criar(solicitacao(), execucao(), List.of(observacaoAlta())));

        assertThat(root.path("version").intValue()).isEqualTo(2);
        assertThat(root.has("complements")).isFalse();
    }

    @Test
    void comComplementosEmiteDocumentoV3ComSnapshotImutavel() throws Exception {
        var complemento = new AnaliseVistoria.ComplementoAnalise(
                java.util.UUID.fromString("00000000-0000-0000-0000-0000000000c1"),
                new ReferenciaAchado(31L, 0, "a".repeat(64)), 32L, false,
                br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao.MESMA_REGIAO,
                br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao.REFORCA_INDICIO,
                List.of(0), List.of("Foto próxima"), "modelo-cmp", "cmp-v1", "{\"respostaAntes\":true}");

        JsonNode root = objectMapper.readTree(
                factory.criar(solicitacao(), execucao(), List.of(observacaoAlta()), List.of(complemento)));

        assertThat(root.path("version").intValue()).isEqualTo(3);
        JsonNode c = root.path("complements").get(0);
        assertThat(c.path("complementId").textValue()).isEqualTo("00000000-0000-0000-0000-0000000000c1");
        assertThat(c.path("origin").path("imageId").longValue()).isEqualTo(31L);
        assertThat(c.path("origin").path("findingIndex").intValue()).isZero();
        assertThat(c.path("origin").path("analysisHash").textValue()).isEqualTo("a".repeat(64));
        assertThat(c.path("detailImageId").longValue()).isEqualTo(32L);
        assertThat(c.path("dismissed").booleanValue()).isFalse();
        assertThat(c.path("correspondence").textValue()).isEqualTo("MESMA_REGIAO");
        assertThat(c.path("result").textValue()).isEqualTo("REFORCA_INDICIO");
        assertThat(c.path("relatedFindings").get(0).intValue()).isZero();
        assertThat(c.path("limitations").get(0).textValue()).isEqualTo("Foto próxima");
        assertThat(c.path("previousResponses").textValue()).contains("respostaAntes");
        // as imagens e achados individuais continuam exatamente como no v2
        assertThat(root.path("images").get(0).path("imageId").longValue()).isEqualTo(31L);
    }
}
