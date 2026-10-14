package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.domain.CategoriaAchado;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;

import java.time.Instant;
import java.util.List;

public record AnaliseVistoria(
        int version,
        ExecucaoAnalise execucao,
        List<ImagemAnalise> imagens,
        List<AmbienteResultado> ambientes,
        ResultadoAnalise resultadoGeral,
        String motivoResultadoGeral,
        List<ComplementoAnalise> complementos) {

    public AnaliseVistoria {
        imagens = copia(imagens);
        ambientes = copia(ambientes);
        complementos = copia(complementos);
    }

    public AnaliseVistoria(
            int version,
            ExecucaoAnalise execucao,
            List<ImagemAnalise> imagens,
            List<AmbienteResultado> ambientes,
            ResultadoAnalise resultadoGeral,
            String motivoResultadoGeral) {
        this(version, execucao, imagens, ambientes, resultadoGeral, motivoResultadoGeral, List.of());
    }

    public AnaliseVistoria(int version, List<ImagemAnalise> imagens) {
        this(version, null, imagens, List.of(), null, null);
    }

    /**
     * Snapshot imutável de uma comparação entre foto original e detalhe (documento v3).
     * {@code resultado} e {@code correspondencia} ficam nulos quando o esclarecimento foi
     * dispensado após falha técnica: nesse caso não há comparação a confirmar.
     */
    public record ComplementoAnalise(
            java.util.UUID complementoId,
            ReferenciaAchado origem,
            Long imagemDetalheId,
            boolean dispensado,
            br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao correspondencia,
            br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao resultado,
            List<Integer> indicesAchadosRelacionados,
            List<String> limitacoes,
            String modelo,
            String versaoPrompt,
            String manifestacoesAnteriores) {

        public ComplementoAnalise {
            indicesAchadosRelacionados = copia(indicesAchadosRelacionados);
            limitacoes = copia(limitacoes);
        }
    }

    public record ExecucaoAnalise(
            String provider,
            String modelo,
            String versaoPrompt,
            String identificadorAnalise,
            Instant concluidaEm) {
    }

    public record ImagemAnalise(
            Long imagemId,
            String storagePath,
            String identificadorAnalise,
            AmbienteImagem ambiente,
            String resumoGeral,
            List<String> limitacoes,
            String orientacaoNovaCaptura,
            QualidadeImagem qualidade,
            List<AchadoIa> achados) {

        public ImagemAnalise {
            limitacoes = copia(limitacoes);
            achados = copia(achados);
        }

        public ImagemAnalise(
                Long imagemId,
                String identificadorAnalise,
                String resumoGeral,
                List<String> limitacoes,
                QualidadeImagem qualidade,
                List<AchadoIa> achados) {
            this(imagemId, null, identificadorAnalise, null, resumoGeral,
                    limitacoes, null, qualidade, achados);
        }
    }

    public record AmbienteImagem(
            Long id,
            String nome,
            CategoriaEvidencia categoria) {
    }

    public record AmbienteResultado(
            Long id,
            String nome,
            ResultadoAnalise resultado,
            String motivoResultado) {
    }

    public record QualidadeImagem(
            Boolean utilizavel,
            QualidadeEvidencia nivel,
            List<String> problemas) {

        public QualidadeImagem {
            problemas = copia(problemas);
        }

        public QualidadeImagem(boolean utilizavel, List<String> problemas) {
            this(utilizavel, null, problemas);
        }

        public QualidadeImagem(QualidadeEvidencia nivel, List<String> problemas) {
            this(nivel == QualidadeEvidencia.SUFICIENTE, nivel, problemas);
        }
    }

    public record OpcaoResposta(
            String rotulo,
            String decisao,
            String contexto) {

        public static OpcaoResposta validar(String rotulo, String decisao, String contexto) {
            if (rotulo == null || rotulo.isBlank() || decisao == null || decisao.isBlank()) {
                return null;
            }
            String dec = decisao.trim().toUpperCase(java.util.Locale.ROOT);
            if (!"CONCORDO".equals(dec) && !"CONTESTO".equals(dec) && !"CONTEXTO_ADICIONAL".equals(dec)) {
                return null;
            }
            String lbl = rotulo.trim();
            if (lbl.length() > 30) {
                lbl = lbl.substring(0, 30);
            }
            String ctx = contexto != null ? contexto.trim() : null;
            if (ctx != null && ctx.length() > 120) {
                ctx = ctx.substring(0, 120);
            }
            return new OpcaoResposta(lbl, dec, ctx);
        }
    }

    public record AchadoIa(
            int indice,
            String criterio,
            String area,
            String tipo,
            String descricao,
            String evidencia,
            String impacto,
            String gravidade,
            GravidadeAchado gravidadeNormalizada,
            String confianca,
            ConfiancaAchado confiancaNormalizada,
            String recomendacao,
            String localizacao,
            String mensagemGuiada,
            AreaMarcada areaMarcada,
            String categoriaCodigo,
            String perguntaVerificacao,
            List<OpcaoResposta> opcoesResposta,
            String elementCode,
            String defectCode) {

        public AchadoIa {
            categoriaCodigo = (categoriaCodigo != null && !categoriaCodigo.isBlank())
                    ? CategoriaAchado.normalizar(categoriaCodigo).name()
                    : CategoriaAchado.normalizar(tipo).name();
            opcoesResposta = opcoesResposta == null ? List.of() : List.copyOf(opcoesResposta);
            elementCode = (elementCode != null && !elementCode.isBlank()) ? elementCode.strip() : null;
            defectCode = (defectCode != null && !defectCode.isBlank()) ? defectCode.strip() : null;
        }

        public AchadoIa(
                int indice,
                String area,
                String tipo,
                String descricao,
                String evidencia,
                String gravidade,
                String confianca,
                String recomendacao,
                String localizacao) {
            this(indice, null, area, tipo, descricao, evidencia, null,
                    gravidade, enumOpcional(GravidadeAchado.class, gravidade),
                    confianca, enumOpcional(ConfiancaAchado.class, confianca),
                    recomendacao, localizacao, null, null, null, null, List.of(), null, null);
        }

        public AchadoIa(
                int indice,
                String criterio,
                String area,
                String tipo,
                String descricao,
                String evidencia,
                String impacto,
                GravidadeAchado gravidade,
                ConfiancaAchado confianca,
                String recomendacao,
                String localizacao,
                String mensagemGuiada,
                AreaMarcada areaMarcada) {
            this(indice, criterio, area, tipo, descricao, evidencia, impacto,
                    gravidade == null ? null : gravidade.name(), gravidade,
                    confianca == null ? null : confianca.name(), confianca,
                    recomendacao, localizacao, mensagemGuiada, areaMarcada, null, null, List.of(), null, null);
        }

        public AchadoIa(
                int indice,
                String criterio,
                String area,
                String tipo,
                String descricao,
                String evidencia,
                String impacto,
                GravidadeAchado gravidade,
                ConfiancaAchado confianca,
                String recomendacao,
                String localizacao,
                String mensagemGuiada,
                AreaMarcada areaMarcada,
                String categoriaCodigo) {
            this(indice, criterio, area, tipo, descricao, evidencia, impacto,
                    gravidade == null ? null : gravidade.name(), gravidade,
                    confianca == null ? null : confianca.name(), confianca,
                    recomendacao, localizacao, mensagemGuiada, areaMarcada, categoriaCodigo, null, List.of(), null, null);
        }

        public AchadoIa(
                int indice,
                String criterio,
                String area,
                String tipo,
                String descricao,
                String evidencia,
                String impacto,
                GravidadeAchado gravidade,
                ConfiancaAchado confianca,
                String recomendacao,
                String localizacao,
                String mensagemGuiada,
                AreaMarcada areaMarcada,
                String categoriaCodigo,
                String perguntaVerificacao,
                List<OpcaoResposta> opcoesResposta) {
            this(indice, criterio, area, tipo, descricao, evidencia, impacto,
                    gravidade == null ? null : gravidade.name(), gravidade,
                    confianca == null ? null : confianca.name(), confianca,
                    recomendacao, localizacao, mensagemGuiada, areaMarcada, categoriaCodigo,
                    perguntaVerificacao, opcoesResposta, null, null);
        }

        public AchadoIa(
                int indice,
                String criterio,
                String area,
                String tipo,
                String descricao,
                String evidencia,
                String impacto,
                GravidadeAchado gravidade,
                ConfiancaAchado confianca,
                String recomendacao,
                String localizacao,
                String mensagemGuiada,
                AreaMarcada areaMarcada,
                String categoriaCodigo,
                String perguntaVerificacao,
                List<OpcaoResposta> opcoesResposta,
                String elementCode,
                String defectCode) {
            this(indice, criterio, area, tipo, descricao, evidencia, impacto,
                    gravidade == null ? null : gravidade.name(), gravidade,
                    confianca == null ? null : confianca.name(), confianca,
                    recomendacao, localizacao, mensagemGuiada, areaMarcada, categoriaCodigo,
                    perguntaVerificacao, opcoesResposta, elementCode, defectCode);
        }
    }

    /**
     * Retângulo aproximado de onde o achado está na foto, em coordenadas
     * normalizadas (0 a 1, relativas à largura/altura da imagem, origem no
     * canto superior esquerdo). Sempre opcional: a IA pode não ter confiança
     * suficiente pra localizar, e nesse caso não desenha nada em vez de
     * arriscar marcar o lugar errado.
     */
    public record AreaMarcada(double x, double y, double largura, double altura) {
    }

    public enum ResultadoAnalise {
        APROVADO,
        APROVADO_COM_RESSALVAS,
        NAO_APROVADO,
        INCONCLUSIVO
    }

    public enum QualidadeEvidencia {
        SUFICIENTE,
        INSUFICIENTE
    }

    public enum GravidadeAchado {
        BAIXA,
        MEDIA,
        ALTA,
        CRITICA
    }

    public enum ConfiancaAchado {
        BAIXA,
        MEDIA,
        ALTA
    }

    private static <T> List<T> copia(List<T> valores) {
        return valores == null ? List.of() : List.copyOf(valores);
    }

    private static <T extends Enum<T>> T enumOpcional(Class<T> tipo, String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        try {
            return Enum.valueOf(tipo, valor.strip().toUpperCase());
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }
}
