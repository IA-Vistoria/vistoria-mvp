# Precisão da IA e Fluxo do Chatbot Design

## Architecture Overview

O sistema é composto por três subsistemas integrados:
1. **Pipeline Multimodal de Visão da IA (Backend)**: Envio otimizado de imagens e prompt de engenharia avançado para o Gemini 2.5 Flash via OCI GenAI.
2. **Processamento Gráfico e Renderização de Relatório (Backend)**: Correção de orientação EXIF e cálculo geométrico de coordenadas para marcações precisas no PDF.
3. **Interface Conversacional Mobile (Frontend)**: Linha do tempo encadeada e reativa que organiza fotos enviadas e respostas da IA em uma narrativa contínua.

```mermaid
flowchart TD
    subgraph Frontend["Frontend (CapturaScreen.tsx)"]
        UI_CAPTURE["Captura / Seleção da Foto"] --> UI_PHOTO["Balão do Usuário (Foto + Status)"]
        UI_POLL["Polling de Análise"] --> UI_BOT["Balão da IA (Citação da Foto + Próximo Passo)"]
        UI_BOT -.-> UI_CAPTURE
    end

    subgraph Backend_IA["Pipeline de IA (OciGenAiIntegrationService.java)"]
        PRE_IMG["Pré-processamento: EXIF + Redimensionamento 1920px"] --> CALL_OCI["Chamada OCI GenAI (Gemini 2.5 Flash)"]
        CALL_OCI --> PROMPT_V6["Prompt v6 (box_2d [ymin, xmin, ymax, xmax] + CoT visual)"]
        PROMPT_V6 --> PARSE_JSON["Parse box_2d -> AreaMarcada(x, y, w, h)"]
    end

    subgraph Backend_PDF["Relatório PDF (RelatorioPdfService.java)"]
        READ_EXIF["Leitura de Imagem + Auto-rotação EXIF"] --> DRAW_BOX["Queima da borda da área apontada"]
        DRAW_BOX --> GEN_PDF["PDF Formalizado de Alta Fidelidade"]
    end

    UI_CAPTURE -->|Upload Multipart| PRE_IMG
    PARSE_JSON --> UI_POLL
    PARSE_JSON --> DRAW_BOX
```

---

## 1. Engenharia do Prompt da IA (Prompt v6)

### 1.1 Formato Nativo de Coordenadas `box_2d`
O Gemini utiliza nativamente o formato `[ymin, xmin, ymax, xmax]` em números inteiros de 0 a 1000 (tokens espaciais 2D).
O schema JSON do prompt passa a exigir:
```json
"box_2d": [ymin, xmin, ymax, xmax] // Array com 4 inteiros [0, 1000], ou null se não houver certeza absoluta
```

Conversão matemática determinística em `OciGenAiIntegrationService.java`:
```java
if (box2d == null || box2d.size() != 4) {
    return null;
}
int ymin = clamp(box2d.get(0), 0, 1000);
int xmin = clamp(box2d.get(1), 0, 1000);
int ymax = clamp(box2d.get(2), 0, 1000);
int xmax = clamp(box2d.get(3), 0, 1000);
if (xmax <= xmin || ymax <= ymin) {
    return null;
}
double x = xmin / 1000.0;
double y = ymin / 1000.0;
double width = (xmax - xmin) / 1000.0;
double height = (ymax - ymin) / 1000.0;
return new AnaliseVistoria.AreaMarcada(x, y, width, height);
```

### 1.2 Raciocínio Preliminar (`visualAssessment`)
Para forçar o modelo a "pensar" antes de emitir o veredito de defeito, o output JSON conterá:
```json
"visualAssessment": {
  "lighting": "condições de iluminação observadas (direcional, natural, reflexos)",
  "surfaceState": "integridade física da superfície analisada",
  "focalObjects": ["elementos construtivos nítidos e identificáveis"]
}
```

### 1.3 Calibração de Escopo: VISÃO GERAL vs DETALHE
- **VISAO_GERAL**: O prompt instrui explicitamente a ignorar imperfeições micrométricas ou variações distantes de textura. O foco são esquadrias completas, grandes áreas de umidade/infiltração, ausência de espelhos de tomadas e integridade geral de paredes/tetos/pisos.
- **DETALHE**: O modelo analisa trincas, rejunte falho, riscos em vidros e metais, lascas cerâmicas e vedações de silicone.

### 1.4 Exemplos Contrastantes e Princípio da Dúvida Favorável
O prompt inclui diretrizes explícitas:
- *Sombras e Luz*: Sombras diagonais, luz rasante ou reflexos de flash/sol não são manchas, mofo nem umidade.
- *Texturas Manuais*: Marcas suaves de rolo ou textura própria de reboco são características do acabamento e não defeitos.
- *Poeira*: Pó de obra e sujeiras passageiras vão exclusivamente para `LIMPEZA_OBRA`.
- *Princípio da Dúvida*: Na dúvida razoável, classificar a superfície como íntegra e retornar `findings: []`.

---

## 2. Processamento Gráfico e Auto-Rotação EXIF

### 2.1 Leitura e Rotação no Java
Adicionar a biblioteca `com.drewnoakes:metadata-extractor:2.19.0` no `pom.xml`.
Em `RelatorioPdfService` e no pipeline de leitura de imagem:
1. Extrair a tag `ExifIFD0Directory.TAG_ORIENTATION` dos bytes da imagem.
2. Se a orientação for diferente de 1 (Normal):
   - Orientação 6: Rotacionar 90° no sentido horário.
   - Orientação 8: Rotacionar 270° no sentido horário (90° anti-horário).
   - Orientação 3: Rotacionar 180°.
3. Executar a transformação através de `AffineTransformOp` com interpolação bicúbica/bilinear antes de qualquer chamada a `getSubimage` ou desenho de coordenadas.

### 2.2 Supressão de Caixas Imprecisas no PDF
No método `blocoFoto` e `recortarQuadradoCentralizado`:
- Se `areaMarcada` for nula (ou confiança não for alta/inequívoca), a foto é renderizada de forma limpa, centralizada e de alta definição, sem sobreposição de caixas pontilhadas amarelas arbitrárias.

---

## 3. Redimensionamento e Otimização de Imagens para IA

Antes de enviar a foto para a API da OCI GenAI:
1. Carregar os bytes e aplicar a auto-rotação EXIF se aplicável.
2. Se a largura ou altura da imagem exceder 1920 pixels:
   - Redimensionar proporcionalmente para que a maior dimensão seja 1920 pixels.
3. Comprimir a imagem redimensionada em JPEG de alta qualidade (qualidade 0.88).
4. Gerar o Base64 a partir do JPEG otimizado.
Isso reduz o payload de ~9 MB para ~400-800 KB, reduzindo a latência da chamada HTTP na OCI e estabilizando a inferência.

---

## 4. Chatbot Mobile: Fluxo Conversacional e Timeline

### 4.1 Estrutura de Mensagens no `CapturaScreen.tsx`
Refatorar a apresentação do chat para que cada foto e análise componha um diálogo coeso:
- **Card da Foto (Usuário)**:
  - Miniatura da foto com badge visual do status da análise (*"Analisando..."*, *"Análise concluída"*).
  - Ações contextuais (*"Remover"*, *"Substituir"*).
- **Balão do Assistente (IA)**:
  - Quando a análise conclui, o balão da IA é exibido associado à foto com um indicador visual sutil (ex: citação *"Sobre a Foto X"*).
  - O conteúdo traz o `reply` da IA, que resume o apontamento e orienta ativamente a próxima captura.
- **Eliminação de Instrução Duplicada**:
  - A instrução genérica do rodapé só é exibida como mensagem de abertura antes da primeira foto. Uma vez que o fluxo de fotos inicia, a condução passa a ser exclusivamente da IA através dos seus `replies`.

---

## 5. Mitigação de Riscos e Retrocompatibilidade

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Imagem com metadados EXIF ausentes | Exceção de parsing | `MetadataExtractor` em bloco `try-catch`, caindo com segurança para `ImageIO.read` padrão |
| Gemini retornar `box_2d` truncado ou nulo | Falha de desserialização | Validação com `clamp` e tolerância a listas com menos de 4 elementos retornando `null` |
| Fotos antigas já persistidas no banco | Incompatibilidade de coordenadas | `AreaMarcada` mantém os mesmos campos `(x, y, largura, altura)` decimais de 0 a 1 |
