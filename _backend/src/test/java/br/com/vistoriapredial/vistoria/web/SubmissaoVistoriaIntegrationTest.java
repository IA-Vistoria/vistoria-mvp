package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class SubmissaoVistoriaIntegrationTest extends RelatorioIntegrationSupport {
    @Test void completaRetorna202EProcessaSomenteAposCommit() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();
        long first=seedImage(v,0,CategoriaEvidencia.VISAO_GERAL);long second=seedImage(v,1,CategoriaEvidencia.VISAO_GERAL);
        ia.block(id);
        submit(owner,id,false).andExpect(status().isAccepted()).andExpect(jsonPath("$.status").value("AGUARDANDO_IA"));
        await(()->ia.calls(id)==1);
        assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.AGUARDANDO_IA);
        assertThat(ia.observedStatus.get(id)).isEqualTo(VistoriaStatus.AGUARDANDO_IA);
        ia.release(id);await(()->inspections.findById(id).orElseThrow().getStatus()==VistoriaStatus.REVISAO_PENDENTE);
        var stored=inspections.findById(id).orElseThrow();var analysis=mapper.readTree(stored.getPreLaudoIa());
        assertThat(analysis.get("images")).hasSize(2);
        assertThat(analysis.get("images").findValues("imageId").stream().map(n->n.longValue())).containsExactlyInAnyOrder(first,second);
        assertThat(analysis.get("environments")).hasSize(2);
        assertThat(stored.getDataConclusao()).isNotNull();assertThat(ia.calls(id)).isEqualTo(2);
    }
    @Test void parcialExigeOptInEPreservaAmbientesSemFoto() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();seedImage(v,0,CategoriaEvidencia.VISAO_GERAL);
        submit(owner,id,false).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.ambientesAusentes[0]").value("Cozinha"));
        assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);assertThat(ia.calls(id)).isZero();
        submit(owner,id,true).andExpect(status().isAccepted());await(()->inspections.findById(id).orElseThrow().getStatus()==VistoriaStatus.REVISAO_PENDENTE);
        var after=json(read(owner,id));assertThat(after.get("ambientes")).hasSize(2);assertThat(after.get("imagens")).hasSize(1);
        assertThat(ia.calls(id)).isEqualTo(1);
    }
    @Test void detalheNaoSubstituiVisaoGeral() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();seedImage(v,0,CategoriaEvidencia.DETALHE);
        submit(owner,id,false).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.ambientesAusentes.length()").value(2));
        assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);assertThat(ia.calls(id)).isZero();
    }
    @Test void nenhumaEvidenciaNaoViraSucessoMesmoParcial() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();
        submit(owner,id,true).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.status").value(422));
        assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);assertThat(ia.calls(id)).isZero();
    }
    @Test void repeticaoDuranteAnaliseNaoDuplicaEventoNemVersao() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();seedImage(v,0,CategoriaEvidencia.VISAO_GERAL);ia.block(id);
        submit(owner,id,true).andExpect(status().isAccepted());await(()->ia.calls(id)==1);long version=inspections.findById(id).orElseThrow().getVersion();
        submit(owner,id,true).andExpect(status().isAccepted()).andExpect(jsonPath("$.version").value(version));
        ia.release(id);await(()->inspections.findById(id).orElseThrow().getStatus()==VistoriaStatus.REVISAO_PENDENTE);
        assertThat(ia.calls(id)).isEqualTo(1);
    }
    @Test void corridaNaMesmaVersaoTemUm202EUm409SemDuplicarAnalise() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();seedImage(v,0,CategoriaEvidencia.VISAO_GERAL);seedImage(v,1,CategoriaEvidencia.VISAO_GERAL);ia.block(id);
        assertThat(concurrent(owner,id,"submeter")).containsExactlyInAnyOrder(202,409);
        ia.release(id);await(()->inspections.findById(id).orElseThrow().getStatus()==VistoriaStatus.REVISAO_PENDENTE);
        assertThat(ia.calls(id)).isEqualTo(2);assertThat(mapper.readTree(inspections.findById(id).orElseThrow().getPreLaudoIa()).get("images")).hasSize(2);
    }
    @Test void rollbackNaoDisparaAnaliseENaoPersisteTransicao() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();seedImage(v,0,CategoriaEvidencia.VISAO_GERAL);
        new TransactionTemplate(transactions).executeWithoutResult(tx->{ service.submeterVistoria(id,owner,true);tx.setRollbackOnly(); });
        assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);assertThat(ia.calls(id)).isZero();
    }
    @ParameterizedTest @EnumSource(value=VistoriaStatus.class,names={"REVISAO_PENDENTE","RELATORIO_DISPONIVEL"})
    void estadosNaoElegiveisNaoMudam(VistoriaStatus state) throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();mutate(id,s->s.setStatus(state));
        submit(owner,id,true).andExpect(status().isConflict());assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(state);assertThat(ia.calls(id)).isZero();
    }
    @Test void donoRecursoEJwtSaoValidados() throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();
        submit(user(),id,true).andExpect(status().isForbidden());
        submit(owner,Long.MAX_VALUE,true).andExpect(status().isNotFound());
        mvc.perform(post("/api/vistorias/"+id+"/submeter")).andExpect(status().isUnauthorized());
        assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
    }

    @Test void analiseIaExpoePerguntaVerificacaoEOpcoesDaIaSimulada() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        seedImage(v, 0, CategoriaEvidencia.VISAO_GERAL);
        submit(owner, id, true).andExpect(status().isAccepted());
        await(() -> inspections.findById(id).orElseThrow().getStatus() == VistoriaStatus.REVISAO_PENDENTE);

        var response = json(read(owner, id));
        var achado = response.path("analiseIa").path("imagens").get(0).path("achados").get(0);
        assertThat(achado.path("perguntaVerificacao").asText()).isNotEmpty();
        assertThat(achado.path("opcoesResposta").isArray()).isTrue();
        assertThat(achado.path("opcoesResposta").size()).isGreaterThanOrEqualTo(1);
        assertThat(achado.path("opcoesResposta").get(0).path("rotulo").asText()).isNotEmpty();
        assertThat(achado.path("opcoesResposta").get(0).path("decisao").asText()).isIn("CONCORDO", "CONTESTO", "CONTEXTO_ADICIONAL");
    }
}
