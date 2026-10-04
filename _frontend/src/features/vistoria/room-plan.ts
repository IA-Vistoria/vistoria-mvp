import type { AmbienteRoteiro } from "./types";

export interface RoomPlanInput {
  quartos: number;
  banheiros: number;
  suite: boolean;
  areaServico: boolean;
  sacada: boolean;
  vaga: boolean;
}

// Mesma lógica de geração de ambientes do protótipo (roomNames() em
// docs/spec/joao/prototipo-fonte-extraida.html), mapeada pro TipoAmbiente
// real do backend.
export function buildRoomPlan(input: RoomPlanInput): AmbienteRoteiro[] {
  const rooms: AmbienteRoteiro[] = [
    { tipo: "SALA", nome: "Sala" },
    { tipo: "COZINHA", nome: "Cozinha" },
  ];

  for (let i = 1; i <= input.quartos; i++) {
    rooms.push({ tipo: "QUARTO", nome: input.quartos > 1 ? `Quarto ${i}` : "Quarto" });
  }
  for (let i = 1; i <= input.banheiros; i++) {
    rooms.push({ tipo: "BANHEIRO", nome: input.banheiros > 1 ? `Banheiro ${i}` : "Banheiro" });
  }
  if (input.suite) rooms.push({ tipo: "QUARTO", nome: "Suíte" });
  if (input.areaServico) rooms.push({ tipo: "AREA_SERVICO", nome: "Área de serviço" });
  if (input.sacada) rooms.push({ tipo: "VARANDA", nome: "Sacada" });
  if (input.vaga) rooms.push({ tipo: "GARAGEM", nome: "Garagem" });
  rooms.push({ tipo: "ENTRADA", nome: "Hall de entrada" });

  return rooms;
}
