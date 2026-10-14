package br.com.vistoriapredial.vistoria.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Lob;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Segunda foto ligada a um achado de origem. Guarda a referência (imagem, índice
 * e hash da análise), snapshots do que a pessoa viu e respondeu antes do envio e o
 * resultado da comparação. Nunca substitui a foto original, sua análise ou as
 * respostas anteriores.
 */
@Entity
@Table(name = "tb_complemento_foto")
public class ComplementoFotografico {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    /** Chave de idempotência do envio, escolhida pelo cliente (UUID textual). */
    @Column(name = "solicitacao_id", length = 36, nullable = false, updatable = false)
    private String solicitacaoId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vistoria_id", nullable = false, updatable = false)
    private Vistoria vistoria;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ambiente_id", nullable = false, updatable = false)
    private AmbienteVistoria ambiente;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "imagem_origem_id", nullable = false, updatable = false)
    private ImagemVistoria imagemOrigem;

    @Column(name = "indice_achado", nullable = false, updatable = false)
    private int indiceAchado;

    @Column(name = "analise_hash", length = 64, nullable = false, updatable = false)
    private String analiseHash;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "imagem_detalhe_id", nullable = false, updatable = false, unique = true)
    private ImagemVistoria imagemDetalhe;

    @Lob
    @Column(name = "origem_snapshot", columnDefinition = "CLOB", nullable = false, updatable = false)
    private String origemSnapshot;

    @Lob
    @Column(name = "manifestacoes_anteriores", columnDefinition = "CLOB", updatable = false)
    private String manifestacoesAnteriores;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatusAnaliseImagem status = StatusAnaliseImagem.PENDENTE;

    @Lob
    @Column(name = "resultado_json", columnDefinition = "CLOB")
    private String resultadoJson;

    @Column(name = "data_criacao", nullable = false, updatable = false)
    private LocalDateTime dataCriacao;

    @Column(name = "data_conclusao")
    private LocalDateTime dataConclusao;

    @Column(nullable = false)
    private int tentativas;

    /** Fencing do worker: só a tentativa dona deste token grava o resultado. */
    @Column(name = "tentativa_token", length = 36)
    private String tentativaToken;

    /** SHA-256 do arquivo normalizado + referência; detecta reuso da chave com outro conteúdo. */
    @Column(name = "fingerprint_upload", length = 64, nullable = false, updatable = false)
    private String fingerprintUpload;

    /** Preenchido quando a pessoa escolhe seguir sem este esclarecimento após falha técnica. */
    @Column(name = "dispensado_em")
    private LocalDateTime dispensadoEm;

    protected ComplementoFotografico() {
    }

    public ComplementoFotografico(
            UUID id,
            UUID solicitacaoId,
            Vistoria vistoria,
            AmbienteVistoria ambiente,
            ImagemVistoria imagemOrigem,
            int indiceAchado,
            String analiseHash,
            ImagemVistoria imagemDetalhe,
            String origemSnapshot,
            String manifestacoesAnteriores,
            String fingerprintUpload,
            LocalDateTime dataCriacao) {
        if (id == null || solicitacaoId == null || vistoria == null || ambiente == null
                || imagemOrigem == null || imagemDetalhe == null || dataCriacao == null) {
            throw new IllegalArgumentException("Dados obrigatórios do complemento ausentes.");
        }
        if (analiseHash == null || analiseHash.length() != 64) {
            throw new IllegalArgumentException("O hash da análise de origem é obrigatório.");
        }
        if (origemSnapshot == null || origemSnapshot.isBlank()) {
            throw new IllegalArgumentException("O snapshot da origem é obrigatório.");
        }
        if (fingerprintUpload == null || fingerprintUpload.length() != 64) {
            throw new IllegalArgumentException("O fingerprint do envio é obrigatório.");
        }
        if (imagemOrigem.equals(imagemDetalhe)) {
            throw new IllegalArgumentException("O detalhe deve ser uma foto diferente da original.");
        }
        this.id = id.toString();
        this.solicitacaoId = solicitacaoId.toString();
        this.vistoria = vistoria;
        this.ambiente = ambiente;
        this.imagemOrigem = imagemOrigem;
        this.indiceAchado = indiceAchado;
        this.analiseHash = analiseHash;
        this.imagemDetalhe = imagemDetalhe;
        this.origemSnapshot = origemSnapshot;
        this.manifestacoesAnteriores = manifestacoesAnteriores;
        this.fingerprintUpload = fingerprintUpload;
        this.dataCriacao = dataCriacao;
    }

    public UUID getId() {
        return UUID.fromString(id);
    }

    public UUID getSolicitacaoId() {
        return UUID.fromString(solicitacaoId);
    }

    public Vistoria getVistoria() {
        return vistoria;
    }

    public AmbienteVistoria getAmbiente() {
        return ambiente;
    }

    public ImagemVistoria getImagemOrigem() {
        return imagemOrigem;
    }

    public int getIndiceAchado() {
        return indiceAchado;
    }

    public String getAnaliseHash() {
        return analiseHash;
    }

    public ImagemVistoria getImagemDetalhe() {
        return imagemDetalhe;
    }

    public String getOrigemSnapshot() {
        return origemSnapshot;
    }

    public String getManifestacoesAnteriores() {
        return manifestacoesAnteriores;
    }

    public StatusAnaliseImagem getStatus() {
        return status;
    }

    public String getResultadoJson() {
        return resultadoJson;
    }

    public LocalDateTime getDataCriacao() {
        return dataCriacao;
    }

    public LocalDateTime getDataConclusao() {
        return dataConclusao;
    }

    public int getTentativas() {
        return tentativas;
    }

    public String getTentativaToken() {
        return tentativaToken;
    }

    public String getFingerprintUpload() {
        return fingerprintUpload;
    }

    public LocalDateTime getDispensadoEm() {
        return dispensadoEm;
    }

    /** Resultado validado da comparação; só a tentativa em processamento conclui. */
    public void concluir(String resultadoJson, LocalDateTime agora) {
        if (status != StatusAnaliseImagem.PROCESSANDO) {
            throw new IllegalStateException("O esclarecimento não está em processamento.");
        }
        if (resultadoJson == null || resultadoJson.isBlank()) {
            throw new IllegalArgumentException("O resultado da comparação é obrigatório.");
        }
        this.resultadoJson = resultadoJson;
        this.dataConclusao = agora;
        this.status = StatusAnaliseImagem.CONCLUIDA;
    }

    /** Falha técnica: mantém foto e origem; só volta à fila por retry explícito. */
    public void falhar() {
        if (status != StatusAnaliseImagem.PROCESSANDO) {
            throw new IllegalStateException("O esclarecimento não está em processamento.");
        }
        this.resultadoJson = null;
        this.status = StatusAnaliseImagem.FALHOU;
    }

    /** Retry explícito da pessoa: FALHOU (e não dispensado) volta à fila e consome uma tentativa. */
    public void reenfileirar() {
        if (status != StatusAnaliseImagem.FALHOU || dispensadoEm != null) {
            throw new IllegalStateException("Só um esclarecimento que falhou e não foi dispensado pode ser refeito.");
        }
        this.tentativas++;
        this.tentativaToken = null;
        this.resultadoJson = null;
        this.status = StatusAnaliseImagem.PENDENTE;
    }

    /** Processo caiu no meio da chamada: volta à fila sem contar como retry da pessoa. */
    public void recuperarInterrompido() {
        if (status != StatusAnaliseImagem.PROCESSANDO) {
            throw new IllegalStateException("O esclarecimento não possui processamento interrompido.");
        }
        this.tentativaToken = null;
        this.status = StatusAnaliseImagem.PENDENTE;
    }

    /** Seguir sem o esclarecimento após falha técnica; o resultado técnico continua FALHOU. */
    public void dispensar(LocalDateTime agora) {
        if (status != StatusAnaliseImagem.FALHOU) {
            throw new IllegalStateException("Só um esclarecimento que falhou pode ser dispensado.");
        }
        if (dispensadoEm == null) {
            this.dispensadoEm = agora;
        }
    }
}
