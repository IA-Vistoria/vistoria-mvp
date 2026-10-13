package br.com.vistoriapredial.vistoria.application.ia;

import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;

import java.util.List;

public record EvidenciaAnaliseIa(
        Long imagemId,
        Long ambienteId,
        String ambienteNome,
        CategoriaEvidencia categoria,
        String storagePath,
        String contentType,
        TipoAmbiente tipoAmbiente,
        TipoImovel tipoImovel,
        List<String> elementosSugeridos,
        List<String> jaFotografados,
        List<String> observacoesAnteriores,
        FotosNoAmbiente fotosNoAmbiente,
        List<String> elementosComFotoAmpla,
        List<String> faltaFotografar,
        String elementoAlvo,
        List<String> elementosDispensados) {

    public record FotosNoAmbiente(int visaoGeral, int detalhe) {
        public static FotosNoAmbiente zero() {
            return new FotosNoAmbiente(0, 0);
        }
    }

    public EvidenciaAnaliseIa {
        if (imagemId == null || ambienteId == null) {
            throw new IllegalArgumentException("Imagem e ambiente devem possuir identidade.");
        }
        ambienteNome = textoObrigatorio(ambienteNome, "O nome do ambiente é obrigatório.");
        if (categoria == null) {
            throw new IllegalArgumentException("A categoria da evidência é obrigatória.");
        }
        storagePath = textoObrigatorio(storagePath, "O caminho da evidência é obrigatório.");
        contentType = textoObrigatorio(contentType, "O tipo de conteúdo é obrigatório.");
        if (elementosSugeridos == null) {
            elementosSugeridos = tipoAmbiente == null
                    ? List.of()
                    : ElementoInspecao.elementosPara(tipoAmbiente).stream().map(Enum::name).toList();
        } else {
            elementosSugeridos = List.copyOf(elementosSugeridos);
        }
        jaFotografados = jaFotografados == null ? List.of() : List.copyOf(jaFotografados);
        observacoesAnteriores = observacoesAnteriores == null ? List.of() : List.copyOf(observacoesAnteriores);
        fotosNoAmbiente = fotosNoAmbiente == null ? FotosNoAmbiente.zero() : fotosNoAmbiente;
        elementosComFotoAmpla = elementosComFotoAmpla == null ? List.of() : List.copyOf(elementosComFotoAmpla);
        faltaFotografar = faltaFotografar == null ? List.of() : List.copyOf(faltaFotografar);
        elementoAlvo = elementoAlvo == null || elementoAlvo.isBlank() ? null : elementoAlvo.strip();
        elementosDispensados = elementosDispensados == null ? List.of() : List.copyOf(elementosDispensados);
    }

    /** Evidência sem tipo de ambiente conhecido; o prompt omite essa linha. */
    public EvidenciaAnaliseIa(Long imagemId, Long ambienteId, String ambienteNome, CategoriaEvidencia categoria,
            String storagePath, String contentType) {
        this(imagemId, ambienteId, ambienteNome, categoria, storagePath, contentType, null, null, null, null, null);
    }

    /** Evidência com tipo de ambiente (prompt v2). */
    public EvidenciaAnaliseIa(Long imagemId, Long ambienteId, String ambienteNome, CategoriaEvidencia categoria,
            String storagePath, String contentType, TipoAmbiente tipoAmbiente) {
        this(imagemId, ambienteId, ambienteNome, categoria, storagePath, contentType, tipoAmbiente, null, null, null, null);
    }

    /** Evidência no padrão do prompt v3/v4 mantendo compatibilidade. */
    public EvidenciaAnaliseIa(
            Long imagemId,
            Long ambienteId,
            String ambienteNome,
            CategoriaEvidencia categoria,
            String storagePath,
            String contentType,
            TipoAmbiente tipoAmbiente,
            TipoImovel tipoImovel,
            List<String> elementosSugeridos,
            List<String> jaFotografados,
            List<String> observacoesAnteriores) {
        this(imagemId, ambienteId, ambienteNome, categoria, storagePath, contentType,
                tipoAmbiente, tipoImovel, elementosSugeridos, jaFotografados, observacoesAnteriores,
                FotosNoAmbiente.zero(), List.of(), List.of(), null, List.of());
    }

    /** Contrato anterior à captura guiada, preservado para integrações e fixtures existentes. */
    public EvidenciaAnaliseIa(
            Long imagemId,
            Long ambienteId,
            String ambienteNome,
            CategoriaEvidencia categoria,
            String storagePath,
            String contentType,
            TipoAmbiente tipoAmbiente,
            TipoImovel tipoImovel,
            List<String> elementosSugeridos,
            List<String> jaFotografados,
            List<String> observacoesAnteriores,
            FotosNoAmbiente fotosNoAmbiente,
            List<String> elementosComFotoAmpla,
            List<String> faltaFotografar) {
        this(imagemId, ambienteId, ambienteNome, categoria, storagePath, contentType,
                tipoAmbiente, tipoImovel, elementosSugeridos, jaFotografados, observacoesAnteriores,
                fotosNoAmbiente, elementosComFotoAmpla, faltaFotografar, null, List.of());
    }

    private static String textoObrigatorio(String valor, String mensagem) {
        if (valor == null || valor.isBlank()) {
            throw new IllegalArgumentException(mensagem);
        }
        return valor.strip();
    }
}
