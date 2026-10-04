# Frontend — Vistoria (produto real)

Ainda vazio. Vai receber `app/frontend/`, extraído daqui depois que `app/`
for renomeado pra `app-poc/` (passo seguinte, ainda não feito).

## Estado herdado de `app/frontend/` (depois do merge da branch dos devs)

Já tem redesenho real feito pelos devs, seguindo a direção visual aprovada
("Lente Operacional" — ver
  `../docs/spec/vini/interface-lente-operacional/design.md`): decisão da IA apresentada
por ambiente, layout responsivo (390/768/1440px), relatório pronto pra
impressão/PDF pelo navegador.

## O que ainda vale conferir antes de considerar pronto

- Se o fluxo já é "uma etapa guiada por vez" (como o protótipo em
  `../prototipo/`) ou ainda lista os itens todos numa tela só.
- PWA: manifest, service worker, captura de foto via câmera do navegador —
  não confirmado se já existe.
- Fila local (IndexedDB) pra reenviar fotos tiradas sem sinal.

## Onde rodar

Vai subir na VM já provisionada (`vistoria-mvp-vm`), via Docker, ao lado de
`_backend/` e de um `nginx` — ver `../docs/spec/joao/ansible.md`.
