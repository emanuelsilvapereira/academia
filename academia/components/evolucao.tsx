import { DicaGrafico } from "@/components/dica-grafico";
import { Cartao, Grade, GraficoBarras, numero, VariacaoAbsoluta } from "@/components/grafico-base";
import {
  type Avaliacao,
  type Ponto,
  calcularImc,
  FAIXAS_IMC,
  faixaImc,
  massaGorda,
  massaMagra,
  resumirSerie,
  semanasSeguidas,
  serie,
  treinosPorSemana,
} from "@/lib/evolucao";
import { formatarData } from "@/lib/format";

// Gráficos da aba Evolução, usados no portal do aluno e na ficha do aluno (equipe).
// Tudo é desenhado no servidor; só a dica ao passar o mouse roda no navegador.

const dec = (n: number, casas = 1) => numero(n, casas);
const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

/** Limites "redondos" para o eixo, com folga acima e abaixo e 4 divisões. */
function limites(valores: number[], incluir: number[] = []): { min: number; max: number; passo: number } {
  const todos = [...valores, ...incluir];
  const lo = Math.min(...todos);
  const hi = Math.max(...todos);
  const folga = Math.max((hi - lo) * 0.15, 1);
  const alvo = (hi - lo + 2 * folga) / 4;
  const pot = 10 ** Math.floor(Math.log10(alvo));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= alvo) ?? 10 * pot;
  const min = Math.floor((lo - folga) / passo) * passo;
  return { min, max: min + passo * 4, passo };
}

type Serie = { nome: string; unidade: string; classe: string; pontos: Ponto[] };

/** Linha do tempo com uma ou mais séries na mesma escala. Passar o mouse mostra os valores de cada avaliação. */
function LinhaTempo({
  titulo,
  descricao,
  series,
  manchete,
  deltaNode,
  estatisticas,
  referencias = [],
  largo = false,
  largura = 470,
  altura = 260,
  casas = 1,
}: {
  titulo: string;
  descricao: string;
  series: Serie[];
  manchete?: string;
  deltaNode?: React.ReactNode;
  estatisticas?: { rotulo: string; valor: string }[];
  referencias?: { valor: number; rotulo: string }[];
  largo?: boolean;
  largura?: number;
  altura?: number;
  casas?: number;
}) {
  const multi = series.length > 1;
  const esq = 42, dir = multi ? 74 : 16, topo = 16, base = 30;
  const areaL = largura - esq - dir;
  const areaA = altura - topo - base;
  const datas = [...new Set(series.flatMap((s) => s.pontos.map((p) => p.data)))].sort();
  const valores = series.flatMap((s) => s.pontos.map((p) => p.valor));
  const visiveis = referencias.filter((r) => r.valor >= Math.min(...valores) - 3 && r.valor <= Math.max(...valores) + 3);
  const { min, max, passo } = limites(valores, visiveis.map((r) => r.valor));
  const t0 = Date.parse(datas[0]);
  const t1 = Date.parse(datas[datas.length - 1]);
  const x = (d: string) => (datas.length === 1 ? esq + areaL / 2 : esq + ((Date.parse(d) - t0) / (t1 - t0)) * areaL);
  const y = (v: number) => topo + areaA - ((v - min) / (max - min)) * areaA;
  const caminho = (pts: Ponto[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.data).toFixed(1)},${y(p.valor).toFixed(1)}`).join(" ");

  // Faixa de cada avaliação para a dica: do meio até o vizinho anterior ao meio até o vizinho seguinte.
  const limiteX = datas.map((d, i) => {
    const antes = i === 0 ? esq : (x(datas[i - 1]) + x(d)) / 2;
    const depois = i === datas.length - 1 ? largura - dir : (x(d) + x(datas[i + 1])) / 2;
    return { de: antes, ate: depois };
  });

  // Rótulos diretos no fim das linhas (só com mais de uma série), afastados se ficarem colados.
  const rotulos = multi
    ? series
        .map((s) => ({ nome: s.nome, classe: s.classe, y: y(s.pontos[s.pontos.length - 1].valor) }))
        .sort((a, b) => a.y - b.y)
    : [];
  for (let i = 1; i < rotulos.length; i++) if (rotulos[i].y - rotulos[i - 1].y < 13) rotulos[i].y = rotulos[i - 1].y + 13;

  const ticksX = datas.length <= 4 ? datas : [datas[0], datas[Math.round((datas.length - 1) / 3)], datas[Math.round(((datas.length - 1) * 2) / 3)], datas[datas.length - 1]];
  const unicos = [...new Set(ticksX)];

  return (
    <Cartao
      titulo={titulo}
      descricao={descricao}
      manchete={manchete}
      deltaNode={deltaNode}
      legenda={multi ? series.map((s) => ({ classe: `leg-${s.classe}`, rotulo: s.nome })) : undefined}
      estatisticas={estatisticas}
      tabela={{
        colunas: ["Data", ...series.map((s) => `${s.nome} (${s.unidade})`)],
        linhas: [...datas].reverse().map((d) => [formatarData(d), ...series.map((s) => {
          const p = s.pontos.find((q) => q.data === d);
          return p ? dec(p.valor, casas) : "—";
        })]),
      }}
      largo={largo}
    >
      <DicaGrafico>
        <div className={largo ? "rolagem" : undefined}>
          <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`${titulo}: ${series.map((s) => `${s.nome} de ${dec(s.pontos[0].valor, casas)} para ${dec(s.pontos[s.pontos.length - 1].valor, casas)} ${s.unidade}`).join("; ")}.`}>
            <Grade ticks={[0, 1, 2, 3, 4].map((i) => min + i * passo)} y={y} esq={esq} direita={largura - dir} formato={(v) => dec(v, passo < 1 ? 1 : passo % 1 ? 1 : 0)} />
            {visiveis.map((r) => (
              <g key={r.valor}>
                <line className="g-referencia" x1={esq} x2={largura - dir} y1={y(r.valor)} y2={y(r.valor)} />
                <text className="g-eixo" x={largura - dir - 4} y={y(r.valor) - 5} textAnchor="end">
                  {r.rotulo}
                </text>
              </g>
            ))}
            {series.map((s) => (
              <g key={s.nome} className={s.classe}>
                {!multi && s.pontos.length > 1 ? (
                  <path className="g-area" d={`${caminho(s.pontos)} L${x(s.pontos[s.pontos.length - 1].data).toFixed(1)},${topo + areaA} L${x(s.pontos[0].data).toFixed(1)},${topo + areaA} Z`} />
                ) : null}
                {s.pontos.length > 1 ? <path className="g-ln" d={caminho(s.pontos)} /> : null}
                {s.pontos.map((p, i) => (
                  <circle key={p.data} className={i === s.pontos.length - 1 ? "g-pt g-pt-ult" : "g-pt"} cx={x(p.data)} cy={y(p.valor)} r={i === s.pontos.length - 1 ? 5 : 3.5} />
                ))}
              </g>
            ))}
            {rotulos.map((r) => (
              <text key={r.nome} className="g-rotulo-linha" x={largura - dir + 8} y={r.y + 3}>
                {r.nome}
              </text>
            ))}
            {unicos.map((d, i) => (
              <text key={d} className="g-eixo" x={x(d)} y={altura - 8} textAnchor={unicos.length === 1 ? "middle" : i === 0 ? "start" : i === unicos.length - 1 ? "end" : "middle"}>
                {dataCurta(d)}
              </text>
            ))}
            {datas.map((d, i) => (
              <g key={`h${d}`} className="g-col">
                <rect className="g-fundo-col" x={limiteX[i].de} y={topo} width={Math.max(limiteX[i].ate - limiteX[i].de, 1)} height={areaA} />
                <line className="g-guia" x1={x(d)} x2={x(d)} y1={topo} y2={topo + areaA} />
                {series.map((s) => {
                  const p = s.pontos.find((q) => q.data === d);
                  return p ? <circle key={s.nome} className={`g-marca ${s.classe}`} cx={x(d)} cy={y(p.valor)} r={5} /> : null;
                })}
                <rect
                  className="g-hit"
                  x={limiteX[i].de}
                  y={topo}
                  width={Math.max(limiteX[i].ate - limiteX[i].de, 1)}
                  height={areaA + base - 6}
                  data-dica={[
                    formatarData(d),
                    ...series.flatMap((s) => {
                      const j = s.pontos.findIndex((q) => q.data === d);
                      if (j < 0) return [];
                      const dif = j > 0 ? s.pontos[j].valor - s.pontos[j - 1].valor : null;
                      const txt = dif === null ? "primeira medida" : `${dif > 0 ? "+" : dif < 0 ? "−" : ""}${dec(Math.abs(dif), casas)} desde a anterior`;
                      return [`${multi ? `${s.nome}: ` : ""}${dec(s.pontos[j].valor, casas)} ${s.unidade} (${txt})`];
                    }),
                  ].join("\n")}
                />
              </g>
            ))}
          </svg>
        </div>
      </DicaGrafico>
    </Cartao>
  );
}

function estatisticasDaSerie(pontos: Ponto[], unidade: string, casas = 1) {
  const r = resumirSerie(pontos);
  if (!r) return undefined;
  const lista = [
    { rotulo: "Primeira medida", valor: `${dec(r.primeiro.valor, casas)} ${unidade}` },
    { rotulo: "Menor", valor: `${dec(r.minimo.valor, casas)} ${unidade} · ${dataCurta(r.minimo.data)}` },
    { rotulo: "Maior", valor: `${dec(r.maximo.valor, casas)} ${unidade} · ${dataCurta(r.maximo.data)}` },
  ];
  if (r.porMes !== null) lista.push({ rotulo: "Ritmo", valor: `${r.porMes > 0 ? "+" : r.porMes < 0 ? "−" : ""}${dec(Math.abs(r.porMes), 1)} ${unidade} por mês` });
  return lista;
}

function deltaDaSerie(pontos: Ponto[], unidade: string, melhor: "menor" | "maior" | "neutro") {
  const r = resumirSerie(pontos);
  if (!r || pontos.length < 2) return undefined;
  return <VariacaoAbsoluta valor={r.variacao} unidade={unidade} melhor={melhor} rotulo="desde a 1ª avaliação" />;
}

/** Massa magra e massa gorda de cada avaliação, empilhadas (a soma é o peso). */
function GraficoComposicao({ avaliacoes }: { avaliacoes: Avaliacao[] }) {
  const lista = avaliacoes.filter((a) => a.gordura_pct !== null).slice(-12);
  if (lista.length === 0) return null;
  const largura = 470, altura = 260, esq = 42, dir = 8, topo = 16, base = 30;
  const areaL = largura - esq - dir;
  const areaA = altura - topo - base;
  const maxPeso = Math.max(...lista.map((a) => a.peso_kg));
  const passoGrade = [5, 10, 20, 25, 50].find((p) => maxPeso / p <= 4) ?? 50;
  const teto = passoGrade * 4;
  const passoX = areaL / lista.length;
  const lb = Math.min(passoX * 0.55, 44);
  const y = (v: number) => topo + areaA - (v / teto) * areaA;
  const ultima = lista[lista.length - 1];
  const primeira = lista[0];
  const magraAgora = massaMagra(ultima)!;
  const magraAntes = massaMagra(primeira)!;
  const gordaAgora = massaGorda(ultima)!;
  const gordaAntes = massaGorda(primeira)!;

  return (
    <Cartao
      titulo="Composição corporal"
      descricao="Massa magra e massa gorda em cada avaliação. A soma das duas é o seu peso."
      manchete={`${dec(magraAgora)} kg de massa magra`}
      deltaNode={lista.length > 1 ? <VariacaoAbsoluta valor={magraAgora - magraAntes} unidade="kg" melhor="maior" rotulo="desde a 1ª avaliação" /> : undefined}
      legenda={[
        { classe: "leg-barra", rotulo: "Massa magra" },
        { classe: "leg-segunda", rotulo: "Massa gorda" },
      ]}
      estatisticas={[
        { rotulo: "Massa gorda agora", valor: `${dec(gordaAgora)} kg` },
        ...(lista.length > 1 ? [{ rotulo: "Massa gorda desde o início", valor: `${gordaAgora - gordaAntes > 0 ? "+" : gordaAgora - gordaAntes < 0 ? "−" : ""}${dec(Math.abs(gordaAgora - gordaAntes))} kg` }] : []),
      ]}
      tabela={{
        colunas: ["Data", "Peso (kg)", "Gordura (%)", "Massa magra (kg)", "Massa gorda (kg)"],
        linhas: [...lista].reverse().map((a) => [formatarData(a.data), dec(a.peso_kg), dec(a.gordura_pct!), dec(massaMagra(a)!), dec(massaGorda(a)!)]),
      }}
    >
      <DicaGrafico>
        <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`Composição corporal: massa magra de ${dec(magraAntes)} para ${dec(magraAgora)} kg e massa gorda de ${dec(gordaAntes)} para ${dec(gordaAgora)} kg.`}>
          <Grade ticks={[0, 1, 2, 3, 4].map((i) => i * passoGrade)} y={y} esq={esq} direita={largura - dir} formato={(v) => dec(v, 0)} />
          {lista.map((a, i) => {
            const cx = esq + passoX * i + passoX / 2;
            const magra = massaMagra(a)!;
            const gorda = massaGorda(a)!;
            const hMagra = (magra / teto) * areaA;
            const hGorda = (gorda / teto) * areaA;
            return (
              <g key={a.id} className="g-col">
                <rect className="g-fundo-col" x={cx - passoX / 2} y={topo} width={passoX} height={areaA} />
                <rect className="g-barra" x={cx - lb / 2} y={y(magra)} width={lb} height={hMagra} rx={3} />
                <rect className="g-barra-segunda" x={cx - lb / 2} y={y(magra + gorda)} width={lb} height={Math.max(hGorda - 2, 1)} rx={3} />
                <text className="g-eixo" x={cx} y={altura - 8} textAnchor="middle">
                  {dataCurta(a.data)}
                </text>
                <rect className="g-hit" x={cx - passoX / 2} y={topo} width={passoX} height={areaA + base - 6} data-dica={`${formatarData(a.data)}\nPeso: ${dec(a.peso_kg)} kg\nMassa magra: ${dec(magra)} kg\nMassa gorda: ${dec(gorda)} kg (${dec(a.gordura_pct!)}%)`} />
              </g>
            );
          })}
        </svg>
      </DicaGrafico>
    </Cartao>
  );
}

/** Treinos por semana nas últimas 12 semanas. */
function GraficoFrequenciaSemanal({ presencas, hoje }: { presencas: string[]; hoje: string }) {
  const semanas = treinosPorSemana(presencas, hoje, 12);
  const total = semanas.reduce((s, w) => s + w.treinos, 0);
  const melhor = semanas.reduce((a, w) => (w.treinos > a.treinos ? w : a), semanas[0]);
  const ultimas4 = semanas.slice(-4).reduce((s, w) => s + w.treinos, 0) / 4;
  const anteriores4 = semanas.slice(-8, -4).reduce((s, w) => s + w.treinos, 0) / 4;
  const sequencia = semanasSeguidas(semanas);
  return (
    <GraficoBarras
      titulo="Treinos por semana"
      descricao="Dias em que você treinou em cada semana (segunda a domingo), nas últimas 12 semanas. A barra escura é a semana atual."
      manchete={`${dec(ultimas4)} por semana`}
      deltaNode={anteriores4 > 0 ? <VariacaoAbsoluta valor={ultimas4 - anteriores4} unidade="por semana" melhor="maior" rotulo="vs 4 semanas antes" /> : undefined}
      estatisticas={[
        { rotulo: "Total em 12 semanas", valor: `${total} ${total === 1 ? "treino" : "treinos"}` },
        { rotulo: "Melhor semana", valor: melhor.treinos ? `${melhor.treinos} · semana de ${dataCurta(melhor.inicio).slice(0, 5)}` : "—" },
        { rotulo: "Semanas seguidas", valor: String(sequencia) },
      ]}
      tabela={{ colunas: ["Semana de", "Treinos"], linhas: [...semanas].reverse().map((w) => [formatarData(w.inicio), w.treinos]) }}
      barras={semanas.map((w, i) => ({
        rotulo: dataCurta(w.inicio).slice(0, 5),
        valor: w.treinos,
        dica: `Semana de ${formatarData(w.inicio)}\n${w.treinos} ${w.treinos === 1 ? "treino" : "treinos"}${i === semanas.length - 1 ? " (semana em andamento)" : ""}`,
        destaque: i === semanas.length - 1,
        mostrarRotulo: (semanas.length - 1 - i) % 2 === 0,
      }))}
      largura={980}
      altura={260}
      valorNoTopo
      largo
    />
  );
}

/** Todos os gráficos da aba Evolução. `presencas` são as datas de treino do aluno (últimas 12 semanas ou mais). */
export function PainelEvolucao({ avaliacoes, presencas, hoje }: { avaliacoes: Avaliacao[]; presencas: string[]; hoje: string }) {
  const peso = serie(avaliacoes, (a) => a.peso_kg);
  const gordura = serie(avaliacoes, (a) => a.gordura_pct);
  const imc = serie(avaliacoes, (a) => calcularImc(a.peso_kg, a.altura_cm));
  const medidas: Serie[] = [
    { nome: "Cintura", unidade: "cm", classe: "g-s1", pontos: serie(avaliacoes, (a) => a.cintura_cm) },
    { nome: "Quadril", unidade: "cm", classe: "g-s2", pontos: serie(avaliacoes, (a) => a.quadril_cm) },
    { nome: "Braço", unidade: "cm", classe: "g-s3", pontos: serie(avaliacoes, (a) => a.braco_cm) },
    { nome: "Coxa", unidade: "cm", classe: "g-s4", pontos: serie(avaliacoes, (a) => a.coxa_cm) },
  ].filter((s) => s.pontos.length > 0);

  const imcAgora = imc[imc.length - 1]?.valor;
  const pesoAgora = peso[peso.length - 1];

  return (
    <div className="evolucao-graficos">
      <div className="graficos-dois">
        <LinhaTempo
          titulo="Peso"
          descricao="Seu peso em cada avaliação."
          series={[{ nome: "Peso", unidade: "kg", classe: "g-s1", pontos: peso }]}
          manchete={pesoAgora ? `${dec(pesoAgora.valor)} kg` : undefined}
          deltaNode={deltaDaSerie(peso, "kg", "neutro")}
          estatisticas={estatisticasDaSerie(peso, "kg")}
        />
        {gordura.length > 0 ? (
          <LinhaTempo
            titulo="Gordura corporal"
            descricao="Percentual de gordura em cada avaliação. Cair é bom."
            series={[{ nome: "Gordura", unidade: "%", classe: "g-s2", pontos: gordura }]}
            manchete={`${dec(gordura[gordura.length - 1].valor)}%`}
            deltaNode={deltaDaSerie(gordura, "pontos", "menor")}
            estatisticas={estatisticasDaSerie(gordura, "%")}
          />
        ) : null}
        <GraficoComposicao avaliacoes={avaliacoes} />
        <LinhaTempo
          titulo="IMC"
          descricao="Índice de massa corporal. As linhas tracejadas marcam as faixas: abaixo de 18,5, até 25, até 30 e acima."
          series={[{ nome: "IMC", unidade: "kg/m²", classe: "g-s3", pontos: imc }]}
          manchete={imcAgora ? `${dec(imcAgora)} · ${faixaImc(imcAgora)}` : undefined}
          deltaNode={deltaDaSerie(imc, "pontos", "neutro")}
          estatisticas={estatisticasDaSerie(imc, "kg/m²")}
          referencias={FAIXAS_IMC.slice(0, 3).map((f, i) => ({ valor: f.limite, rotulo: i === 0 ? "18,5" : i === 1 ? "25" : "30" }))}
        />
      </div>
      {medidas.length > 0 ? (
        <div className="evolucao-linha">
          <LinhaTempo
            titulo="Medidas do corpo"
            descricao="Cintura, quadril, braço e coxa em cada avaliação, em centímetros."
            series={medidas}
            largura={980}
            altura={300}
            largo
            estatisticas={medidas.map((s) => {
              const r = resumirSerie(s.pontos)!;
              return { rotulo: s.nome, valor: `${dec(r.ultimo.valor)} cm${s.pontos.length > 1 ? ` (${r.variacao > 0 ? "+" : r.variacao < 0 ? "−" : ""}${dec(Math.abs(r.variacao))})` : ""}` };
            })}
          />
        </div>
      ) : null}
      <div className="evolucao-linha">
        <GraficoFrequenciaSemanal presencas={presencas} hoje={hoje} />
      </div>
    </div>
  );
}
