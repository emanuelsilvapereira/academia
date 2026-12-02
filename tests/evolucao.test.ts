// Testes dos cálculos da aba Evolução (lib/evolucao.ts).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDias } from "../lib/format.ts";
import {
  type Avaliacao,
  calcularImc,
  faixaImc,
  inicioDaSemana,
  massaGorda,
  massaMagra,
  resumirSerie,
  semanasSeguidas,
  serie,
  treinosPorSemana,
} from "../lib/evolucao.ts";

const av = (data: string, peso: number, gordura: number | null = null, cintura: number | null = null): Avaliacao => ({
  id: 1,
  data,
  peso_kg: peso,
  altura_cm: 175,
  gordura_pct: gordura,
  cintura_cm: cintura,
  quadril_cm: null,
  braco_cm: null,
  coxa_cm: null,
});

describe("composição corporal e IMC", () => {
  it("calcula o IMC e a faixa", () => {
    assert.equal(Math.round(calcularImc(80, 180) * 10) / 10, 24.7);
    assert.equal(faixaImc(18.4), "abaixo do peso");
    assert.equal(faixaImc(18.5), "peso adequado");
    assert.equal(faixaImc(24.9), "peso adequado");
    assert.equal(faixaImc(25), "sobrepeso");
    assert.equal(faixaImc(30), "obesidade");
  });

  it("separa massa magra e massa gorda, que somam o peso", () => {
    const a = av("2026-01-01", 80, 25);
    assert.equal(massaGorda(a), 20);
    assert.equal(massaMagra(a), 60);
    assert.equal(massaGorda(av("2026-01-01", 80)), null);
    assert.equal(massaMagra(av("2026-01-01", 80)), null);
  });
});

describe("séries das avaliações", () => {
  it("ignora as avaliações em que a medida não foi anotada", () => {
    const lista = [av("2026-01-01", 80, null, 90), av("2026-02-01", 79, null, null), av("2026-03-01", 78, null, 86)];
    assert.deepEqual(serie(lista, (a) => a.cintura_cm), [
      { data: "2026-01-01", valor: 90 },
      { data: "2026-03-01", valor: 86 },
    ]);
  });

  it("resume mínimo, máximo, variação e ritmo por mês", () => {
    const r = resumirSerie([
      { data: "2026-01-01", valor: 80 },
      { data: "2026-02-01", valor: 77 },
      { data: "2026-03-02", valor: 78 },
    ])!;
    assert.equal(r.minimo.valor, 77);
    assert.equal(r.maximo.valor, 80);
    assert.equal(r.variacao, -2);
    assert.ok(r.porMes !== null && r.porMes < 0 && r.porMes > -1.1);
    assert.equal(resumirSerie([]), null);
  });

  it("não inventa ritmo com uma medida só ou com intervalo curto", () => {
    assert.equal(resumirSerie([{ data: "2026-01-01", valor: 80 }])!.porMes, null);
    assert.equal(resumirSerie([{ data: "2026-01-01", valor: 80 }, { data: "2026-01-05", valor: 79 }])!.porMes, null);
  });
});

describe("treinos por semana", () => {
  // 2026-03-04 é uma quarta-feira.
  const HOJE = "2026-03-04";

  it("a semana começa na segunda-feira", () => {
    assert.equal(inicioDaSemana(HOJE), "2026-03-02");
    assert.equal(inicioDaSemana("2026-03-02"), "2026-03-02");
    assert.equal(inicioDaSemana("2026-03-08"), "2026-03-02");
  });

  it("conta os dias de treino em cada semana, sem repetir o mesmo dia", () => {
    const datas = ["2026-03-02", "2026-03-04", "2026-03-04", addDias("2026-03-02", -7), addDias("2026-03-02", -6), "2025-01-01"];
    const semanas = treinosPorSemana(datas, HOJE, 4);
    assert.equal(semanas.length, 4);
    assert.equal(semanas[3].inicio, "2026-03-02");
    assert.deepEqual(semanas.map((s) => s.treinos), [0, 0, 2, 2]);
  });

  it("a semana atual em andamento não quebra a sequência", () => {
    const base = (t: number[]) => t.map((treinos, i) => ({ inicio: `s${i}`, treinos }));
    assert.equal(semanasSeguidas(base([0, 2, 3, 1])), 3);
    assert.equal(semanasSeguidas(base([0, 2, 3, 0])), 2); // semana atual ainda sem treino
    assert.equal(semanasSeguidas(base([2, 0, 3, 1])), 2); // sequência quebrada por uma semana vazia
    assert.equal(semanasSeguidas(base([0, 0, 0, 0])), 0);
  });
});
