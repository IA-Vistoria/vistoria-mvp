package br.com.vistoriapredial.vistoria.application.command;

public record RegistrarEvidenciaCommand(
        Long ambienteId,
        String categoria,
        String elementoAlvo
) {
    public RegistrarEvidenciaCommand(Long ambienteId, String categoria) {
        this(ambienteId, categoria, null);
    }
}
