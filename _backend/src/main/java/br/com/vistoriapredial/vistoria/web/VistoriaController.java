package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.application.GrupoListagem;
import br.com.vistoriapredial.vistoria.application.VistoriaService;
import br.com.vistoriapredial.vistoria.application.EvidenceContent;
import br.com.vistoriapredial.vistoria.application.RelatorioPdfDownload;
import br.com.vistoriapredial.vistoria.application.analysis.ImagemAnaliseService;
import br.com.vistoriapredial.vistoria.application.command.RegistrarEvidenciaCommand;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.CacheControl;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.List;

@RestController
@RequestMapping("/api/vistorias")
public class VistoriaController {

    private static final int TAMANHO_MAXIMO_PAGINA = 2000;

    private static final Sort ORDENACAO_VISTORIAS = Sort.by(
            Sort.Order.desc("dataCriacao"),
            Sort.Order.desc("id"));
    private static final Sort ORDENACAO_AGENDADAS = Sort.by(
            Sort.Order.asc("dataVistoria"),
            Sort.Order.asc("id"));

    private final VistoriaService vistoriaService;
    private final UsuarioRepository usuarioRepository;
    private final VistoriaResponseMapper responseMapper;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchadoFactory referenciasAchado;

    public VistoriaController(
            VistoriaService vistoriaService,
            UsuarioRepository usuarioRepository,
            VistoriaResponseMapper responseMapper) {
        this.vistoriaService = vistoriaService;
        this.usuarioRepository = usuarioRepository;
        this.responseMapper = responseMapper;
    }

    private Usuario getUsuario(Authentication authentication) {
        return usuarioRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new IllegalStateException("Usuário logado não encontrado"));
    }

    // --- Fluxo do Cliente ---

    @PostMapping
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> criarVistoria(
            @RequestBody @Valid CriarVistoriaRequestDto request,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria v = vistoriaService.criarVistoria(cliente, request.toCommand());
        return ResponseEntity.status(HttpStatus.CREATED).body(responseMapper.toResponse(v));
    }

    @PutMapping("/{id}/roteiro")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> atualizarRoteiro(
            @PathVariable Long id,
            @RequestBody @Valid AtualizarRoteiroRequestDto request,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria vistoria = vistoriaService.atualizarRoteiro(id, cliente, request.toCommand());
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @PutMapping("/{id}/dados")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> alterarDados(
            @PathVariable Long id,
            @RequestBody @Valid br.com.vistoriapredial.vistoria.web.dto.AlterarDadosVistoriaRequestDto request,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        java.time.LocalDateTime dataUtc = request.dataVistoria() != null
                ? request.dataVistoria().withOffsetSameInstant(java.time.ZoneOffset.UTC).toLocalDateTime()
                : null;
        Vistoria vistoria = vistoriaService.alterarDados(id, cliente, request.version(), request.endereco(), dataUtc);
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @GetMapping("/minhas")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<PaginaResponseDto<VistoriaResponseDto>> listarMinhas(
            Authentication auth,
            @RequestParam(required = false) VistoriaStatus status,
            @RequestParam(required = false) Boolean ativas,
            @RequestParam(required = false) GrupoListagem grupo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        if (page < 0 || size < 1) {
            throw new IllegalArgumentException("Página deve ser não negativa e tamanho deve ser positivo.");
        }
        if (status != null && Boolean.TRUE.equals(ativas)) {
            throw new IllegalArgumentException("Não é permitido combinar os filtros status e ativas.");
        }
        if (grupo != null && (status != null || ativas != null)) {
            throw new IllegalArgumentException("O filtro grupo não pode ser combinado com status ou ativas.");
        }
        Usuario cliente = getUsuario(auth);
        int tamanho = Math.min(size, TAMANHO_MAXIMO_PAGINA);
        Page<Vistoria> minhas;
        if (grupo != null) {
            // Agendadas: a mais próxima primeiro; id desempata para a paginação ser estável.
            Sort ordem = grupo == GrupoListagem.AGENDADA ? ORDENACAO_AGENDADAS : ORDENACAO_VISTORIAS;
            minhas = vistoriaService.listarVistoriasClientePorGrupo(cliente, grupo, PageRequest.of(page, tamanho, ordem));
            return ResponseEntity.ok(PaginaResponseDto.from(minhas, responseMapper::toResponse));
        }
        Pageable paginacao = PageRequest.of(page, tamanho, ORDENACAO_VISTORIAS);
        if (Boolean.TRUE.equals(ativas)) {
            minhas = vistoriaService.listarVistoriasClienteAtivas(cliente, paginacao);
        } else if (status != null) {
            minhas = vistoriaService.listarVistoriasClientePorStatus(cliente, status, paginacao);
        } else {
            minhas = vistoriaService.listarVistoriasCliente(cliente, paginacao);
        }
        return ResponseEntity.ok(PaginaResponseDto.from(minhas, responseMapper::toResponse));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> buscarVistoria(
            @PathVariable Long id,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        Vistoria vistoria = vistoriaService.buscarVistoria(id, usuario);
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<Void> excluirVistoria(
            @PathVariable Long id,
            Authentication auth) {
        vistoriaService.excluirVistoria(id, getUsuario(auth));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/relatorio/pdf")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<byte[]> baixarRelatorioPdf(
            @PathVariable Long id,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        RelatorioPdfDownload download = vistoriaService.gerarRelatorioPdf(id, usuario);
        var responseBuilder = ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"vistoria-" + id + ".pdf\"");
        if (download.sha256() != null && !download.sha256().isBlank()) {
            responseBuilder.header("X-Relatorio-Sha256", download.sha256());
        }
        return responseBuilder.body(download.conteudo());
    }

    @PostMapping("/{id}/imagens")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> uploadImagem(
            @PathVariable Long id,
            @RequestParam(value = "ambienteId", required = false) Long ambienteId,
            @RequestParam(value = "categoria", required = false) String categoria,
            @RequestParam(value = "elementoAlvo", required = false) String elementoAlvo,
            @RequestParam("file") MultipartFile file,
        Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria vistoria = vistoriaService.uploadImagem(
                id,
                cliente,
                new RegistrarEvidenciaCommand(ambienteId, categoria, elementoAlvo),
                file);
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @PutMapping("/{vistoriaId}/ambientes/{ambienteId}/elementos-dispensados")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> dispensarElementos(
            @PathVariable Long vistoriaId,
            @PathVariable Long ambienteId,
            @RequestBody @Valid ElementosDispensadosRequestDto request,
            Authentication auth) {
        Vistoria vistoria = vistoriaService.dispensarElementos(
                vistoriaId, ambienteId, getUsuario(auth), request.elementos());
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @PostMapping("/{id}/submeter")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> submeterVistoria(
            @PathVariable Long id,
            @RequestParam(name = "permitirParcial", defaultValue = "false") boolean permitirParcial,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria v = vistoriaService.submeterVistoria(id, cliente, permitirParcial);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(responseMapper.toResponse(v));
    }

    @PutMapping("/{id}/revisao")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> revisarAchado(
            @PathVariable Long id,
            @RequestBody @Valid RevisarAchadoRequestDto request,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria vistoria = vistoriaService.revisarAchado(id, cliente, request.toCommand());
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @PutMapping("/{id}/revisao/lote")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> revisarLote(
            @PathVariable Long id,
            @RequestBody @Valid RevisarLoteRequestDto request,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria vistoria = vistoriaService.revisarLote(id, cliente, request.toCommand());
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @PostMapping("/{id}/relatorio")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> concluirRelatorio(
            @PathVariable Long id,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria vistoria = vistoriaService.concluirRelatorio(id, cliente);
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @PostMapping("/{id}/reabrir")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<VistoriaResponseDto> reabrirParaNovasFotos(
            @PathVariable Long id,
            Authentication auth) {
        Usuario cliente = getUsuario(auth);
        Vistoria vistoria = vistoriaService.reabrirParaNovasFotos(id, cliente);
        return ResponseEntity.ok(responseMapper.toResponse(vistoria));
    }

    @GetMapping("/{vistoriaId}/imagens/{imagemId}/conteudo")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<Resource> buscarEvidencia(
            @PathVariable Long vistoriaId,
            @PathVariable Long imagemId,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        EvidenceContent content = vistoriaService.buscarEvidencia(vistoriaId, imagemId, usuario);
        return ResponseEntity.ok()
                .contentType(content.mediaType())
                .contentLength(content.length())
                .cacheControl(CacheControl.noStore().cachePrivate())
                .body(content.resource());
    }

    @DeleteMapping("/{vistoriaId}/imagens/{imagemId}")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<Void> removerImagem(
            @PathVariable Long vistoriaId,
            @PathVariable Long imagemId,
            Authentication auth) {
        vistoriaService.removerImagem(vistoriaId, imagemId, getUsuario(auth));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{vistoriaId}/imagens/{imagemId}/reanalise")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<ImagemAnaliseResponseDto> reanalisarImagem(
            @PathVariable Long vistoriaId,
            @PathVariable Long imagemId,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        return ResponseEntity.accepted().body(ImagemAnaliseResponseDto.from(
                vistoriaService.reanalisarImagem(vistoriaId, imagemId, usuario)));
    }

    @GetMapping("/{vistoriaId}/imagens/{imagemId}/analise")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<ImagemAnaliseResponseDto> buscarAnaliseImagem(
            @PathVariable Long vistoriaId,
            @PathVariable Long imagemId,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        ImagemAnaliseService.ResultadoImagemAnalise resultado =
                vistoriaService.buscarAnaliseImagem(vistoriaId, imagemId, usuario);
        return ResponseEntity.ok(ImagemAnaliseResponseDto.from(resultado, imagemId, referenciasAchado));
    }

    public record AnaliseAmbienteResponseDto(Long imagemId, ImagemAnaliseResponseDto analise) {}

    @GetMapping("/{vistoriaId}/ambientes/{ambienteId}/analises")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<List<AnaliseAmbienteResponseDto>> buscarAnalisesAmbiente(
            @PathVariable Long vistoriaId,
            @PathVariable Long ambienteId,
            Authentication auth) {
        List<AnaliseAmbienteResponseDto> lote = vistoriaService
                .buscarAnalisesAmbiente(vistoriaId, ambienteId, getUsuario(auth)).stream()
                .map(item -> new AnaliseAmbienteResponseDto(item.imagemId(), ImagemAnaliseResponseDto.from(item.analise(), item.imagemId(), referenciasAchado)))
                .toList();
        return ResponseEntity.ok(lote);
    }

}
