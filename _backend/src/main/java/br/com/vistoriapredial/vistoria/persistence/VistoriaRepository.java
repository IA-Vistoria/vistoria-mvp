package br.com.vistoriapredial.vistoria.persistence;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface VistoriaRepository extends JpaRepository<Vistoria, Long> {

    /*
     * Sem @EntityGraph aqui de propósito: combinar fetch join de coleção com
     * Pageable faz o Hibernate paginar em memória (carrega a tabela toda e
     * pagina em Java), anulando o índice e o LIMIT/OFFSET no banco. As
     * imagens de cada página são carregadas depois via findByIdIn.
     */
    Page<Vistoria> findByStatus(VistoriaStatus status, Pageable pageable);

    List<Vistoria> findByStatus(VistoriaStatus status);

    /** Serializa mutações da mesma vistoria (ex.: dois complementos para a mesma origem) dentro da transação. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from Vistoria v where v.id = :id")
    Optional<Vistoria> findByIdParaAtualizacao(@Param("id") Long id);

    Page<Vistoria> findByCliente(Usuario cliente, Pageable pageable);

    Page<Vistoria> findByClienteAndStatus(
            Usuario cliente,
            VistoriaStatus status,
            Pageable pageable);

    Page<Vistoria> findByClienteAndStatusNot(
            Usuario cliente,
            VistoriaStatus status,
            Pageable pageable);

    @EntityGraph(attributePaths = "imagens")
    List<Vistoria> findByIdIn(List<Long> ids);

    @EntityGraph(attributePaths = "ambientes")
    /** Rascunhos sem fotos com data de vistoria depois de {@code agora}. */
    @Query(value = """
            select v from Vistoria v
            where v.cliente = :cliente and v.status = :rascunho and v.dataVistoria > :agora
              and not exists (select i.id from ImagemVistoria i where i.vistoria = v)
            """,
            countQuery = """
            select count(v) from Vistoria v
            where v.cliente = :cliente and v.status = :rascunho and v.dataVistoria > :agora
              and not exists (select i.id from ImagemVistoria i where i.vistoria = v)
            """)
    Page<Vistoria> findAgendadasDoCliente(
            @Param("cliente") Usuario cliente,
            @Param("rascunho") VistoriaStatus rascunho,
            @Param("agora") LocalDateTime agora,
            Pageable pageable);

    /** Não formalizadas que não são agendadas (complemento exato de {@link #findAgendadasDoCliente}). */
    @Query(value = """
            select v from Vistoria v
            where v.cliente = :cliente and v.status <> :formalizada
              and (v.status <> :rascunho or v.dataVistoria is null or v.dataVistoria <= :agora
                   or exists (select i.id from ImagemVistoria i where i.vistoria = v))
            """,
            countQuery = """
            select count(v) from Vistoria v
            where v.cliente = :cliente and v.status <> :formalizada
              and (v.status <> :rascunho or v.dataVistoria is null or v.dataVistoria <= :agora
                   or exists (select i.id from ImagemVistoria i where i.vistoria = v))
            """)
    Page<Vistoria> findEmAndamentoDoCliente(
            @Param("cliente") Usuario cliente,
            @Param("formalizada") VistoriaStatus formalizada,
            @Param("rascunho") VistoriaStatus rascunho,
            @Param("agora") LocalDateTime agora,
            Pageable pageable);

    @Query("select v from Vistoria v where v.id in :ids")
    List<Vistoria> findWithAmbientesByIdIn(@Param("ids") List<Long> ids);

    @Override
    @EntityGraph(attributePaths = "imagens")
    Optional<Vistoria> findById(Long id);

    @EntityGraph(attributePaths = "imagens")
    List<Vistoria> findAllByCliente(Usuario cliente);
}
