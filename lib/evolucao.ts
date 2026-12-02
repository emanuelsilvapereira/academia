// Cálculos da aba Evolução (avaliações físicas e frequência do aluno). Sem banco e sem React:
// usados pelo portal do aluno, pela ficha da equipe e pelos testes.
import { addDias, diaDaSemana, diasEntre } from "./format.ts";

export type Avaliacao = {
  id: number;
  data: string;
  peso_kg: number;
  altura_cm: number;
  gordura_pct: number | null;
  cintura_cm: number | null;
  quadril_cm: number | null;
  braco_cm: number | null;
  coxa_cm: number | null;
};

export type Ponto = { data: string; valor: number };

export function calcularImc(pesoKg: number, alturaCm: number): number {
  return pesoKg / (alturaCm / 100) ** 2;
}

/** Faixas do IMC para adultos (Organização Mundial da Saúde). */
export const FAIXAS_IMC: { limite: number; rotulo: string }[] = [
  { limite: 18.5, rotulo: "abaixo do peso" },
  { limite: 25, rotulo: "peso adequado" },
  { limite: 30, rotulo: "sobrepeso" },
  { limite: Infinity, rotulo: "obesidade" },
];

export function faixaImc(imc: number): string {
  return (FAIXAS_IMC.find((f) => imc < f.limite) ?? FAIXAS_IMC[3]).rotulo;
}

export function massaGorda(a: Avaliacao): number | null {
  return a.gordura_pct == null ? null : a.peso_kg * (a.gordura_pct / 100);
}

export function massaMagra(a: Avaliacao): number | null {
  return a.gordura_pct == null ? null : a.peso_kg * (1 - a.gordura_pct / 100);
}

/** Série de uma medida: só as avaliações em que ela foi anotada. */
export function serie(avaliacoes: Avaliacao[], pegar: (a: Avaliacao) => number | null): Ponto[] {
  const r: Ponto[] = [];
  for (const a of avaliacoes) {
    const v = pegar(a);
    if (v !== null && v !== undefined) r.push({ data: a.data, valor: v });
  }
  return r;
}

export type ResumoSerie = {
  primeiro: Ponto;
  ultimo: Ponto;
  minimo: Ponto;
  maximo: Ponto;
  variacao: number;
  /** Variação por mês entre a primeira e a última medida (null com uma medida só ou menos de 15 dias de intervalo). */
  porMes: number | null;
};

export function resumirSerie(pontos: Ponto[]): ResumoSerie | null {
  if (pontos.length === 0) return null;
  const primeiro = pontos[0];
  const ultimo = pontos[pontos.length - 1];
  let minimo = primeiro;
  let maximo = primeiro;
  for (const p of pontos) {
    if (p.valor < minimo.valor) minimo = p;
    if (p.valor > maximo.valor) maximo = p;
  }
  const dias = diasEntre(primeiro.data, ultimo.data);
  return { primeiro, ultimo, minimo, maximo, variacao: ultimo.valor - primeiro.valor, porMes: dias >= 15 ? ((ultimo.valor - primeiro.valor) / dias) * 30.4 : null };
}

/** Segunda-feira da semana de uma data. */
export function inicioDaSemana(iso: string): string {
  return addDias(iso, -diaDaSemana(iso));
}

export type Semana = { inicio: string; treinos: number };

/** Treinos (dias com presença) em cada uma das últimas N semanas, de segunda a domingo; a última é a semana atual. */
export function treinosPorSemana(datas: string[], hoje: string, semanas = 12): Semana[] {
  const atual = inicioDaSemana(hoje);
  const lista: Semana[] = Array.from({ length: semanas }, (_, i) => ({ inicio: addDias(atual, -7 * (semanas - 1 - i)), treinos: 0 }));
  const primeiro = lista[0].inicio;
  for (const d of new Set(datas)) {
    if (d < primeiro || d > hoje) continue;
    const i = Math.floor(diasEntre(primeiro, d) / 7);
    if (lista[i]) lista[i].treinos += 1;
  }
  return lista;
}

/** Semanas seguidas com pelo menos um treino. A semana atual só quebra a sequência quando termina sem treino. */
export function semanasSeguidas(semanas: Semana[]): number {
  let i = semanas.length - 1;
  if (i >= 0 && semanas[i].treinos === 0) i -= 1; // semana atual ainda em andamento
  let n = 0;
  for (; i >= 0 && semanas[i].treinos > 0; i--) n += 1;
  return n;
}
