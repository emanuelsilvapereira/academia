// Testes dos números do painel (lib/painel.ts): cálculos puros e consultas com o banco de demonstração.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bancoEmMemoria } from "../lib/banco.ts";
import { addDias, hojeISO } from "../lib/format.ts";
import {
  alunosPorPlano,
  faixaDeAtraso,
  inadimplenciaPorFaixa,
  lerPeriodo,
  matriculasPorMes,
  mediaMovel,
  montarMatriz,
  PERIODO_PADRAO,
  recebidoPorForma,
  resumirEntradas,
  situacaoDosAlunos,
  variacao,
} from "../lib/painel.ts";
import { totaisInadimplencia } from "../lib/consultas.ts";

const HOJE = hojeISO();

describe("período dos gráficos", () => {
  it("aceita só 30, 90 e 180 dias e usa o padrão nos outros casos", () => {
    assert.equal(lerPeriodo("30"), 30);
    assert.equal(lerPeriodo("180"), 180);
    assert.equal(lerPeriodo(["30", "90"]), 30);
    assert.equal(lerPeriodo("7"), PERIODO_PADRAO);
    assert.equal(lerPeriodo("abc"), PERIODO_PADRAO);
    assert.equal(lerPeriodo(undefined), PERIODO_PADRAO);
  });
});

describe("cálculos do painel", () => {
  it("média móvel usa só os dias que já existem no começo", () => {
    assert.deepEqual(mediaMovel([2, 4, 6], 2), [2, 3, 5]);
    assert.deepEqual(mediaMovel([10], 7), [10]);
  });

  it("variação não inventa percentual sem base de comparação", () => {
    assert.equal(variacao(150, 100), 50);
    assert.equal(variacao(50, 100), -50);
    assert.equal(variacao(10, 0), null);
  });

  it("resume as entradas e compara com o período anterior do mesmo tamanho", () => {
    const porDia: Record<string, number> = {
      [HOJE]: 5,
      [addDias(HOJE, -1)]: 3,
      [addDias(HOJE, -3)]: 2, // dentro do período atual (4 dias)
      [addDias(HOJE, -4)]: 4, // período anterior
      [addDias(HOJE, -7)]: 1, // período anterior
      [addDias(HOJE, -8)]: 9, // fora dos dois
    };
    const r = resumirEntradas(porDia, HOJE, 4);
    assert.equal(r.datas.length, 4);
    assert.equal(r.datas[3], HOJE);
    assert.deepEqual(r.atual, [2, 0, 3, 5]);
    assert.equal(r.total, 10);
    assert.equal(r.totalAnterior, 5);
    assert.deepEqual(r.pico, { data: HOJE, n: 5 });
    assert.equal(r.diasSemEntrada, 1);
    assert.equal(r.media, 2.5);
  });

  it("monta a matriz dia da semana × hora e acha o horário mais cheio", () => {
    // 14 dias terminando hoje: cada dia da semana acontece exatamente 2 vezes.
    const linhas = [
      { data: HOJE, h: 18, n: 6 },
      { data: addDias(HOJE, -7), h: 18, n: 4 },
      { data: HOJE, h: 4, n: 99 }, // fora do intervalo de horas mostrado: ignorada
    ];
    const m = montarMatriz(linhas, HOJE, 14);
    assert.ok(m.ocorrencias.every((n) => n === 2));
    assert.equal(m.pico.hora, 18);
    assert.equal(m.pico.media, 5);
    assert.equal(m.totalHora.reduce((s, v) => s + v, 0), 10);
    assert.equal(m.totalDia.reduce((s, v) => s + v, 0), 10);
  });

  it("classifica o atraso nas faixas certas", () => {
    assert.equal(faixaDeAtraso(1), 0);
    assert.equal(faixaDeAtraso(7), 0);
    assert.equal(faixaDeAtraso(8), 1);
    assert.equal(faixaDeAtraso(30), 1);
    assert.equal(faixaDeAtraso(31), 2);
    assert.equal(faixaDeAtraso(61), 3);
    assert.equal(faixaDeAtraso(400), 3);
  });
});

describe("consultas do painel com os dados de demonstração", () => {
  const db = bancoEmMemoria();

  it("a situação dos alunos soma todos os cadastrados", () => {
    const s = situacaoDosAlunos(db, HOJE);
    const total = (db.prepare("SELECT COUNT(*) AS n FROM aluno").get() as { n: number }).n;
    assert.equal(s.ativo + s.pendente + s.vencido + s.inativo, total);
    assert.ok(s.ativo > 0 && s.pendente > 0 && s.vencido > 0 && s.inativo > 0);
  });

  it("alunos por plano só conta quem tem matrícula válida", () => {
    const s = situacaoDosAlunos(db, HOJE);
    const soma = alunosPorPlano(db, HOJE).reduce((acc, p) => acc + p.n, 0);
    assert.equal(soma, s.ativo + s.pendente);
  });

  it("as faixas de atraso fecham com o total de inadimplência", () => {
    const faixas = inadimplenciaPorFaixa(db, HOJE);
    const totais = totaisInadimplencia(db, HOJE);
    assert.equal(faixas.length, 4);
    assert.equal(faixas.reduce((s, f) => s + f.alunos, 0), totais.alunos);
    assert.equal(faixas.reduce((s, f) => s + f.devido, 0), totais.devido);
  });

  it("matrículas por mês devolve 12 meses seguidos terminando no mês atual", () => {
    const meses = matriculasPorMes(db, HOJE, 12);
    assert.equal(meses.length, 12);
    assert.equal(meses[11].mes, HOJE.slice(0, 7));
    assert.ok(meses.every((m) => m.novos >= 0 && m.renovacoes >= 0));
  });

  it("recebido por forma de pagamento vem em ordem decrescente de valor", () => {
    const formas = recebidoPorForma(db, HOJE, 12);
    assert.ok(formas.length > 0);
    for (let i = 1; i < formas.length; i++) assert.ok(formas[i - 1].valor >= formas[i].valor);
  });
});
