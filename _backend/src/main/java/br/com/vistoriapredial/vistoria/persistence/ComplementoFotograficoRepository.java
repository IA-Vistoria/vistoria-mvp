package br.com.vistoriapredial.vistoria.persistence;

import br.com.vistoriapredial.vistoria.domain.ComplementoFotografico;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ComplementoFotograficoRepository extends JpaRepository<ComplementoFotografico, String> {

    List<ComplementoFotografico> findByVistoriaIdOrderByDataCriacaoAscIdAsc(Long vistoriaId);

    Optional<ComplementoFotografico> findByVistoriaIdAndSolicitacaoId(Long vistoriaId, String solicitacaoId);

    Optional<ComplementoFotografico> findByImagemDetalheId(Long imagemDetalheId);

    boolean existsByImagemOrigemIdOrImagemDetalheId(Long imagemOrigemId, Long imagemDetalheId);

    /** Reivindicação atômica PENDENTE -> PROCESSANDO; o token identifica a tentativa dona da resposta. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update ComplementoFotografico c set c.status = br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.PROCESSANDO, "
            + "c.tentativaToken = :token where c.id = :id "
            + "and c.status = br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.PENDENTE")
    int reivindicar(@Param("id") String id, @Param("token") String token);

    /** Linha travada para conferir status e token antes de gravar resposta, falha ou dispensa. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ComplementoFotografico c where c.id = :id")
    Optional<ComplementoFotografico> findByIdParaAtualizacao(@Param("id") String id);
}
