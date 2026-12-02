// Números do painel: consultas e cálculos usados pelos gráficos.
// Os cálculos puros (sem banco) ficam separados das consultas para serem testados à parte.
import type Database from "better-sqlite3";
import { CTE_ALUNOS } from "./consultas.ts";
import { addDias, addMeses, diaDaSemana } from "./format.ts";

/** Períodos que a pessoa pode escolher nos gráficos de frequência (em dias). */
export const PERIODOS = [30, 90, 180] as const;
export const PERIODO_PADRAO = 90;
/** Horas mostradas nos gráficos por horário (das 5h às 22h). */
export const HORA_INICIAL = 5;
export const HORA_FINAL = 22;

export function lerPeriodo(valor: string | string[] | undefined): number {
  const n = Number(Array.isArray(valor) ? valor[0] : valor);
  return (PERIODOS as readonly number[]).includes(n) ? n : PERIODO_PADRAO;
}

// ---------------------------------------------------------------------------------------------
// Cálculos puros
// ---------------------------------------------------------------------------------------------

/** Média móvel simples. Nos primeiros pontos usa só os dias que já existem. */
export function mediaMovel(valores: number[], janela = 7): number[] {
  return valores.map((_, i) => {
    const trecho = valores.slice(Math.max(0, i - janela + 1), i + 1);
    return trecho.reduce((s, v) => s + v, 0) / trecho.length;
  });
}

/** Variação percentual entre dois totais. Sem base de comparação (anterior = 0) devolve null. */
export function variacao(atual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return ((atual - anterior) / anterior) * 100;
}

export type ResumoEntradas = {
  dias: number;
  datas: string[];
  atual: number[];
  anterior: number[];
  mediaAtual: number[];
  mediaAnterior: number[];
  total: number;
  totalAnterior: number;
  media: number;
  pico: { data: string; n: number };
  diasSemEntrada: number;
};

/** Entradas dia a dia no período escolhido (terminando hoje) e no período imediatamente anterior, do mesmo tamanho. */
export function resumirEntradas(porDia: Record<string, number>, hoje: string, dias: number): ResumoEntradas {
  const datas = Array.from({ length: dias }, (_, i) => addDias(hoje, -(dias - 1 - i)));
  const atual = datas.map((d) => porDia[d] ?? 0);
  const anterior = datas.map((d) => porDia[addDias(d, -dias)] ?? 0);
  const total = atual.reduce((s, v) => s + v, 0);
  const totalAnterior = anterior.reduce((s, v) => s + v, 0);
  let pico = { data: datas[0], n: 0 };
  atual.forEach((n, i) => {
    if (n > pico.n) pico = { data: datas[i], n };
  });
  return {
    dias,
    datas,
    atual,
    anterior,
    mediaAtual: mediaMovel(atual),
    mediaAnterior: mediaMovel(anterior),
    total,
    totalAnterior,
    media: total / dias,
    pico,
    diasSemEntrada: atual.filter((n) => n === 0).length,
  };
}

export type MatrizSemanaHora = {
  /** media[dia da semana][hora] = média de entradas naquela hora, nos dias do período com aquele dia da semana. */
  media: number[][];
  /** Quantas vezes cada dia da semana aconteceu no período. */
  ocorrencias: number[];
  /** Total de entradas por dia da semana e por hora (para os gráficos de barras). */
  totalDia: number[];
  totalHora: number[];
  mediaDia: number[];
  pico: { dia: number; hora: number; media: number };
};

/** Monta a matriz dia da semana × hora a partir de (data, hora, n). 0 = segunda ... 6 = domingo. */
export function montarMatriz(linhas: { data: string; h: number; n: number }[], hoje: string, dias: number): MatrizSemanaHora {
  const horas = HORA_FINAL - HORA_INICIAL + 1;
  const ocorrencias = Array(7).fill(0);
  for (let i = 0; i < dias; i++) ocorrencias[diaDaSemana(addDias(hoje, -i))] += 1;

  const soma = Array.from({ length: 7 }, () => Array(horas).fill(0));
  const totalDia = Array(7).fill(0);
  const totalHora = Array(horas).fill(0);
  for (const l of linhas) {
    if (l.h < HORA_INICIAL || l.h > HORA_FINAL) continue;
    const dow = diaDaSemana(l.data);
    soma[dow][l.h - HORA_INICIAL] += l.n;
    totalDia[dow] += l.n;
    totalHora[l.h - HORA_INICIAL] += l.n;
  }
  const media = soma.map((linha, d) => linha.map((v) => (ocorrencias[d] ? v / ocorrencias[d] : 0)));
  const mediaDia = totalDia.map((t, d) => (ocorrencias[d] ? t / ocorrencias[d] : 0));
  let pico = { dia: 0, hora: HORA_INICIAL, media: 0 };
  media.forEach((linha, d) =>
    linha.forEach((v, i) => {
      if (v > pico.media) pico = { dia: d, hora: i + HORA_INICIAL, media: v };
    }),
  );
  return { media, ocorrencias, totalDia, totalHora, mediaDia, pico };
}

/** Faixas de atraso da inadimplência: [rótulo, dias mínimos, dias máximos]. */
export const FAIXAS_ATRASO: [string, number, number][] = [
  ["1 a 7 dias", 1, 7],
  ["8 a 30 dias", 8, 30],
  ["31 a 60 dias", 31, 60],
  ["Mais de 60 dias", 61, Infinity],
];

export function faixaDeAtraso(dias: number): number {
  return FAIXAS_ATRASO.findIndex(([, min, max]) => dias >= min && dias <= max);
}

// ---------------------------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------------------------

export function entradasPorDiaEHora(db: Database.Database, desde: string): { data: string; h: number; n: number }[] {
  return db
    .prepare(
      `SELECT data, CAST(substr(hora, 1, 2) AS INTEGER) AS h, COUNT(*) AS n
       FROM presenca WHERE data >= ? GROUP BY data, h`,
    )
    .all(desde) as { data: string; h: number; n: number }[];
}

export type SituacaoAlunos = { ativo: number; pendente: number; vencido: number; inativo: number };

export function situacaoDosAlunos(db: Database.Database, hoje: string): SituacaoAlunos {
  const linhas = db.prepare(`${CTE_ALUNOS} SELECT situacao, COUNT(*) AS n FROM av GROUP BY situacao`).all({ hoje }) as {
    situacao: keyof SituacaoAlunos;
    n: number;
  }[];
  const r: SituacaoAlunos = { ativo: 0, pendente: 0, vencido: 0, inativo: 0 };
  for (const l of linhas) r[l.situacao] = l.n;
  return r;
}

export type AlunosDoPlano = { plano: string; n: number };

/** Alunos com matrícula válida (em dia ou com parcela atrasada) por plano. */
export function alunosPorPlano(db: Database.Database, hoje: string): AlunosDoPlano[] {
  return db
    .prepare(
      `${CTE_ALUNOS}
       SELECT plano_nome AS plano, COUNT(*) AS n FROM av
       WHERE situacao IN ('ativo', 'pendente') AND plano_nome IS NOT NULL
       GROUP BY plano_nome ORDER BY n DESC, plano_nome`,
    )
    .all({ hoje }) as AlunosDoPlano[];
}

export type MatriculasMes = { mes: string; novos: number; renovacoes: number };

/** Matrículas iniciadas em cada um dos últimos meses: a primeira do aluno conta como novo aluno, as seguintes como renovação. */
export function matriculasPorMes(db: Database.Database, hoje: string, meses = 12): MatriculasMes[] {
  const lista: string[] = [];
  const primeiro = `${hoje.slice(0, 7)}-01`;
  for (let i = meses - 1; i >= 0; i--) lista.push(addMeses(primeiro, -i).slice(0, 7));
  const linhas = db
    .prepare(
      `WITH m AS (
         SELECT inicio, ROW_NUMBER() OVER (PARTITION BY aluno_id ORDER BY inicio, id) AS rn
         FROM matricula WHERE cancelada_em IS NULL
       )
       SELECT substr(inicio, 1, 7) AS mes, SUM(rn = 1) AS novos, SUM(rn > 1) AS renovacoes
       FROM m WHERE inicio >= ? AND inicio <= ? GROUP BY mes`,
    )
    .all(`${lista[0]}-01`, hoje) as MatriculasMes[];
  const por = Object.fromEntries(linhas.map((l) => [l.mes, l]));
  return lista.map((mes) => ({ mes, novos: por[mes]?.novos ?? 0, renovacoes: por[mes]?.renovacoes ?? 0 }));
}

export type RecebidoPorForma = { forma: string; valor: number; n: number };

/** Quanto entrou nos últimos N meses (contando o atual) por forma de pagamento. */
export function recebidoPorForma(db: Database.Database, hoje: string, meses = 12): RecebidoPorForma[] {
  const desde = addMeses(`${hoje.slice(0, 7)}-01`, -(meses - 1));
  return db
    .prepare(
      `SELECT forma, SUM(valor_centavos) AS valor, COUNT(*) AS n
       FROM pagamento WHERE pago_em >= ? AND forma IS NOT NULL
       GROUP BY forma ORDER BY valor DESC`,
    )
    .all(desde) as RecebidoPorForma[];
}

export type AtrasoFaixa = { rotulo: string; alunos: number; devido: number };

/** Inadimplência agrupada pelo tempo do atraso mais antigo de cada aluno. */
export function inadimplenciaPorFaixa(db: Database.Database, hoje: string): AtrasoFaixa[] {
  const alunos = db
    .prepare(`${CTE_ALUNOS} SELECT devido, dias_atraso FROM av WHERE devido > 0`)
    .all({ hoje }) as { devido: number; dias_atraso: number }[];
  const faixas: AtrasoFaixa[] = FAIXAS_ATRASO.map(([rotulo]) => ({ rotulo, alunos: 0, devido: 0 }));
  for (const a of alunos) {
    const i = faixaDeAtraso(a.dias_atraso);
    if (i < 0) continue;
    faixas[i].alunos += 1;
    faixas[i].devido += a.devido;
  }
  return faixas;
}
