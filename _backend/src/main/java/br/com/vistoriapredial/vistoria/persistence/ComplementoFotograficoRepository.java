package br.com.vistoriapredial.vistoria.persistence;

import br.com.vistoriapredial.vistoria.domain.ComplementoFotografico;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ComplementoFotograficoRepository extends JpaRepository<ComplementoFotografico, String> {

    List<ComplementoFotografico> findByVistoriaIdOrderByDataCriacaoAscIdAsc(Long vistoriaId);

    Optional<ComplementoFotografico> findByVistoriaIdAndSolicitacaoId(Long vistoriaId, String solicitacaoId);

    Optional<ComplementoFotografico> findByImagemDetalheId(Long imagemDetalheId);

    boolean existsByImagemOrigemIdOrImagemDetalheId(Long imagemOrigemId, Long imagemDetalheId);
}
