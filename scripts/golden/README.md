# Conjunto de referência da IA ("golden set")

Sem este conjunto ninguém sabe se a IA acerta: o mock não mede precisão (ver `.specs/features/melhoria-final-ia-checklist-pdf-2026-10-15/`).
Este kit mede o **produto inteiro** (prompt + validação + consolidação) com fotos rotuladas por pessoas.

## O que medir (e por quê)

| Medida | Pergunta que responde | Regra do gate |
|---|---|---|
| **Falsa confirmação em fotos limpas** | O app aponta defeito onde não há? (quebra a confiança) | não pode subir mais de 2 p.p. sobre o baseline |
| **Recall de umidade/mofo/fissura/trinca** | O app deixa de apontar o que existe? | não pode cair mais de 5 p.p. (suporte mínimo de 5 fotos) |
| Precisão e recall por categoria | Onde erra mais? | informativo |
| Abstenção | Quantas fotos o app recusou por qualidade? | informativo |
| Latência (p95) e custo | Dá para usar em campo? | informativo (custo exige dado do provedor) |

## Como montar o conjunto

1. **Fotos**: ≥ 120. Sugestão: 40 **limpas** (sem defeito; inclua armadilhas: sombra, reflexo, textura de massa, tinta retocada, poeira) e 80 com defeito
   distribuídas nas categorias do playbook (umidade/mofo, fissura/trinca, lasca/furo, risco, desalinhamento, falha de acabamento, mancha).
2. **Privacidade**: só fotos do dono ou de voluntários **com consentimento por escrito**; sem rostos, documentos nem placas; sem metadados (EXIF/GPS).
   As fotos **não entram no repositório** (pasta fora do git).
3. **Rótulos** (`rotulos.json`, ver `rotulos.exemplo.json`): uma pessoa que entende de acabamento marca, por foto, as categorias **realmente visíveis**
   (`expected`; `[]` = foto limpa). Use a taxonomia `CategoriaAchado`. Uma segunda pessoa revisa pelo menos 20% — divergência vira discussão, não média.
4. **Não vale** rotular olhando a resposta da IA (viés). Rotule antes de rodar.

## Como rodar

```bash
# 1) mock (só valida o harness; NÃO mede qualidade)
node scripts/golden/run-golden.mjs --base http://127.0.0.1:3000/api --rotulos rotulos.json --fotos ./fotos \
     --provider mock --registrar --out ./resultado --baseline ./baseline.json --fixar-baseline

# 2) depois de mudar prompt, modelo ou playbook: compara com o baseline (exit 1 se regrediu)
node scripts/golden/run-golden.mjs ... --out ./resultado --baseline ./baseline.json
```

`--incluir-baixa` conta também os achados de confiança BAIXA (o que o app guarda, mas o chat não "confirma").

### Provedor real (Gemini/OCI) — exige autorização

Rodar contra provedor real **envia as fotos a um terceiro e consome cota/crédito**. Faça só com autorização explícita do dono, em ambiente
de teste, com a chave nos secrets do ambiente (nunca no repositório). Registre no relatório o modelo e a versão do prompt usados.

## Regras que o harness aplica por você

- Recusa gravar baseline com lote vazio, com falhas de coleta ou sem foto limpa.
- Falha do provedor é **falha**, nunca "foto limpa". Foto insuficiente é **abstenção** (não conta como acerto nem erro de categoria).
- Resultado com poucas fotos por categoria vira **aviso**, não reprovação.

## Testes do kit

```bash
node --test scripts/golden/*.test.mjs
```
(`check-quality.sh` ainda não roda estes testes; incluí-los no gate é uma decisão do projeto.)
