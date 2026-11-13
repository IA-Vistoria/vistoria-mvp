package br.com.vistoriapredial.vistoria.domain;

import br.com.vistoriapredial.vistoria.application.exception.AnalysisRetryLimitException;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "tb_imagem_vistoria")
public class ImagemVistoria {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vistoria_id", nullable = false)
    private Vistoria vistoria;

    @Column(nullable = false)
    private String url;

    @Column(nullable = false, length = 100)
    private String protocoloItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ambiente_id")
    private AmbienteVistoria ambiente;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private CategoriaEvidencia categoria;

    @Enumerated(EnumType.STRING)
    @Column(name = "elemento_alvo", length = 30)
    private ElementoInspecao elementoAlvo;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataUpload;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_analise", nullable = false, length = 20)
    private StatusAnaliseImagem statusAnalise = StatusAnaliseImagem.PENDENTE;

    @JdbcTypeCode(SqlTypes.LONG32VARCHAR)
    @Column(name = "analise_json")
    private String analiseJson;

    @Column(name = "tentativas_reanalise", nullable = false)
    private Integer tentativasReanalise = 0;

    public ImagemVistoria() {
    }

    public ImagemVistoria(Vistoria vistoria, String url, String protocoloItem, LocalDateTime dataUpload) {
        this.vistoria = vistoria;
        this.url = url;
        this.protocoloItem = protocoloItem;
        this.dataUpload = dataUpload;
    }

    public ImagemVistoria(
            Vistoria vistoria,
            AmbienteVistoria ambiente,
            CategoriaEvidencia categoria,
            String url,
            LocalDateTime dataUpload) {
        if (ambiente == null || categoria == null) {
            throw new RoteiroVistoriaInvalidoException(
                    "Ambiente e categoria são obrigatórios para uma evidência nova.");
        }
        if (ambiente.getVistoria() != vistoria) {
            throw new RoteiroVistoriaInvalidoException(
                    "O ambiente da evidência deve pertencer à vistoria.");
        }
        this.vistoria = vistoria;
        this.ambiente = ambiente;
        this.categoria = categoria;
        this.url = url;
        this.protocoloItem = ambiente.getTipo().name() + "_" + categoria.name();
        this.dataUpload = dataUpload;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Vistoria getVistoria() {
        return vistoria;
    }

    public void setVistoria(Vistoria vistoria) {
        this.vistoria = vistoria;
    }

    public String getUrl() {
        return url;
    }

    public void setUrl(String url) {
        this.url = url;
    }

    public String getProtocoloItem() {
        return protocoloItem;
    }

    public void setProtocoloItem(String protocoloItem) {
        this.protocoloItem = protocoloItem;
    }

    public AmbienteVistoria getAmbiente() {
        return ambiente;
    }

    public CategoriaEvidencia getCategoria() {
        return categoria;
    }

    public ElementoInspecao getElementoAlvo() {
        return elementoAlvo;
    }

    public void setElementoAlvo(ElementoInspecao elementoAlvo) {
        this.elementoAlvo = elementoAlvo;
    }

    public LocalDateTime getDataUpload() {
        return dataUpload;
    }

    public void setDataUpload(LocalDateTime dataUpload) {
        this.dataUpload = dataUpload;
    }

    public StatusAnaliseImagem getStatusAnalise() {
        return statusAnalise;
    }

    public String getAnaliseJson() {
        return analiseJson;
    }

    /**
     * Chamado assim que uma thread assume a análise desta imagem (gatilho do
     * upload ou rede de segurança no envio final). Só é permitido a partir de
     * PENDENTE ou FALHOU — se outra thread já estiver processando ou já
     * tiver concluído, o chamador deve verificar o estado antes de chegar
     * aqui (evita sobrescrever um resultado já em andamento ou pronto).
     */
    public void marcarProcessando() {
        if (statusAnalise != StatusAnaliseImagem.PENDENTE && statusAnalise != StatusAnaliseImagem.FALHOU) {
            throw new IllegalStateException("A imagem não está pendente de análise.");
        }
        statusAnalise = StatusAnaliseImagem.PROCESSANDO;
    }

    public void registrarAnaliseIndividual(String analiseJson) {
        if (analiseJson == null || analiseJson.isBlank()) {
            throw new IllegalArgumentException("O resultado da análise da imagem é obrigatório.");
        }
        this.analiseJson = analiseJson;
        this.statusAnalise = StatusAnaliseImagem.CONCLUIDA;
    }

    public void falharAnaliseIndividual() {
        this.analiseJson = null;
        this.statusAnalise = StatusAnaliseImagem.FALHOU;
    }

    /**
     * Usado ao reabrir a vistoria para novas fotos: uma reanálise completa
     * vai gerar índices de achados novos, então o resultado em cache desta
     * imagem não pode conviver com o que vier depois.
     */
    public void resetarAnalise() {
        this.analiseJson = null;
        this.statusAnalise = StatusAnaliseImagem.PENDENTE;
    }

    /**
     * Recupera uma análise que ficou interrompida quando o processo caiu.
     * O estado não é tratado como sucesso: ele volta a ser pendente para uma
     * nova reivindicação atômica e nova tentativa do provedor.
     */
    public void recuperarAnaliseInterrompida() {
        if (statusAnalise != StatusAnaliseImagem.PROCESSANDO) {
            throw new IllegalStateException("A imagem não possui análise interrompida.");
        }
        this.analiseJson = null;
        this.statusAnalise = StatusAnaliseImagem.PENDENTE;
    }

    public Integer getTentativasReanalise() {
        return tentativasReanalise != null ? tentativasReanalise : 0;
    }

    public void setTentativasReanalise(Integer tentativasReanalise) {
        this.tentativasReanalise = tentativasReanalise != null ? tentativasReanalise : 0;
    }

    /**
     * Registra uma tentativa de reanálise da imagem (máximo 3).
     * A partir da 4ª tentativa, lança AnalysisRetryLimitException.
     */
    public void registrarReanalise() {
        if (getTentativasReanalise() >= 3) {
            throw new AnalysisRetryLimitException();
        }
        this.tentativasReanalise = getTentativasReanalise() + 1;
        resetarAnalise();
    }

    @PrePersist
    protected void onCreate() {
        // Quem cria a imagem já informa a data pelo relógio UTC; aqui só cobre a falta dela.
        if (this.dataUpload == null) this.dataUpload = LocalDateTime.now(java.time.ZoneOffset.UTC);
    }
}
