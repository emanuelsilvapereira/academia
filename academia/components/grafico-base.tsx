import { DicaGrafico } from "@/components/dica-grafico";

// Peças comuns dos gráficos do painel (equipe) e da evolução (equipe e portal do aluno).
// Estilos em app/globals.css, bloco "Gráficos do painel".

export const numero = (n: number, casas = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas });
export const porcento = (parte: number, todo: number) => (todo ? Math.round((parte / todo) * 100) : 0);

/** Escolhe um teto "redondo" (1, 2, 5, 10, 20, 50...) com 4 divisões. */
export function escala(max: number): { teto: number; passo: number } {
  const alvo = Math.max(max, 1) / 4;
  const pot = 10 ** Math.floor(Math.log10(alvo));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= alvo) ?? 10 * pot;
  return { teto: passo * 4, passo };
}

export type Delta = { pct: number | null; rotulo: string };
export type Tabela = { colunas: string[]; linhas: (string | number)[][] };

/** Variação percentual com seta e cor (verde sobe, vermelho desce). */
export function Variacao({ delta }: { delta: Delta }) {
  const { pct } = delta;
  if (pct === null) return <span className="g-delta g-delta-neutro">{delta.rotulo}: sem base de comparação</span>;
  const arredondado = Math.round(pct);
  const classe = arredondado > 0 ? "g-delta-alta" : arredondado < 0 ? "g-delta-queda" : "g-delta-neutro";
  const seta = arredondado > 0 ? "▲" : arredondado < 0 ? "▼" : "■";
  return (
    <span className={`g-delta ${classe}`}>
      <span aria-hidden="true">{seta}</span> {arredondado > 0 ? "+" : ""}
      {arredondado}% <span className="g-delta-ref">{delta.rotulo}</span>
    </span>
  );
}

/** Variação em valor absoluto (ex.: −3,2 kg). `melhor` diz se cair é bom, subir é bom ou se tanto faz. */
export function VariacaoAbsoluta({ valor, unidade, melhor, rotulo }: { valor: number; unidade: string; melhor: "menor" | "maior" | "neutro"; rotulo: string }) {
  const arredondado = Math.round(valor * 10) / 10;
  const seta = arredondado > 0 ? "▲" : arredondado < 0 ? "▼" : "■";
  const bom = melhor === "neutro" || arredondado === 0 ? null : melhor === "menor" ? arredondado < 0 : arredondado > 0;
  const classe = bom === null ? "g-delta-neutro" : bom ? "g-delta-alta" : "g-delta-queda";
  return (
    <span className={`g-delta ${classe}`}>
      <span aria-hidden="true">{seta}</span> {arredondado > 0 ? "+" : arredondado < 0 ? "−" : ""}
      {numero(Math.abs(arredondado), 1)} {unidade} <span className="g-delta-ref">{rotulo}</span>
    </span>
  );
}

export function Cartao({
  titulo,
  descricao,
  manchete,
  delta,
  deltaNode,
  legenda,
  estatisticas,
  tabela,
  largo = false,
  children,
}: {
  titulo: string;
  descricao: string;
  manchete?: string;
  delta?: Delta;
  deltaNode?: React.ReactNode;
  legenda?: { classe: string; rotulo: string }[];
  estatisticas?: { rotulo: string; valor: string }[];
  tabela?: Tabela;
  largo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <figure className={largo ? "grafico grafico-largo" : "grafico"}>
      <figcaption className="g-cabeca">
        <div>
          <h2>{titulo}</h2>
          <p>{descricao}</p>
        </div>
        {manchete ? (
          <div className="g-manchete">
            <strong>{manchete}</strong>
            {deltaNode ?? (delta ? <Variacao delta={delta} /> : null)}
          </div>
        ) : null}
      </figcaption>
      {legenda ? (
        <ul className="legenda" aria-label="Legenda">
          {legenda.map((l) => (
            <li key={l.rotulo}>
              <i className={l.classe} /> {l.rotulo}
            </li>
          ))}
        </ul>
      ) : null}
      {children}
      {estatisticas ? (
        <dl className="g-stats">
          {estatisticas.map((e) => (
            <div key={e.rotulo}>
              <dt>{e.rotulo}</dt>
              <dd>{e.valor}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {tabela ? (
        <details className="g-tabela">
          <summary>Ver como tabela</summary>
          <div className="g-tabela-rolagem">
            <table>
              <thead>
                <tr>
                  {tabela.colunas.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tabela.linhas.map((l, i) => (
                  <tr key={i}>
                    {l.map((v, j) => (
                      <td key={j} className="mono">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </figure>
  );
}

export function Grade({ ticks, y, esq, direita, formato }: { ticks: number[]; y: (v: number) => number; esq: number; direita: number; formato: (v: number) => string }) {
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line className="g-grade" x1={esq} x2={direita} y1={y(t)} y2={y(t)} />
          <text className="g-eixo" x={esq - 8} y={y(t) + 3} textAnchor="end">
            {formato(t)}
          </text>
        </g>
      ))}
    </>
  );
}

export type Barra = { rotulo: string; valor: number; dica: string; destaque?: boolean; mostrarRotulo?: boolean };

/** Barras verticais simples, com dica ao passar o mouse e visão em tabela. */
export function GraficoBarras({
  titulo,
  descricao,
  manchete,
  deltaNode,
  estatisticas,
  tabela,
  barras,
  largura,
  altura,
  valorNoTopo = false,
  largo = false,
}: {
  titulo: string;
  descricao: string;
  manchete?: string;
  deltaNode?: React.ReactNode;
  estatisticas?: { rotulo: string; valor: string }[];
  tabela: Tabela;
  barras: Barra[];
  largura: number;
  altura: number;
  valorNoTopo?: boolean;
  largo?: boolean;
}) {
  const esq = 34, dir = 8, topo = 18, base = 26;
  const areaL = largura - esq - dir;
  const areaA = altura - topo - base;
  const max = Math.max(...barras.map((b) => b.valor), 0);
  const { teto, passo } = escala(max);
  const passoX = areaL / barras.length;
  const larguraBarra = Math.min(passoX * 0.62, 26);
  const y = (v: number) => topo + areaA - (v / teto) * areaA;

  return (
    <Cartao titulo={titulo} descricao={descricao} manchete={manchete} deltaNode={deltaNode} estatisticas={estatisticas} tabela={tabela} largo={largo}>
      <DicaGrafico>
        <div className={largo ? "rolagem" : undefined}>
          <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`${titulo}. ${descricao}`}>
            <Grade ticks={[0, 1, 2, 3, 4].map((i) => i * passo)} y={y} esq={esq} direita={largura - dir} formato={(v) => numero(v, 1)} />
            {barras.map((b, i) => {
              const cx = esq + passoX * i + passoX / 2;
              const h = (b.valor / teto) * areaA;
              return (
                <g key={i} className="g-col">
                  <rect className="g-fundo-col" x={cx - passoX / 2} y={topo} width={passoX} height={areaA} />
                  <rect className={b.destaque ? "g-barra g-destaque" : "g-barra"} x={cx - larguraBarra / 2} y={topo + areaA - h} width={larguraBarra} height={Math.max(h, b.valor > 0 ? 1 : 0)} rx={3} />
                  {valorNoTopo && b.valor > 0 ? (
                    <text className="g-valor" x={cx} y={topo + areaA - h - 5} textAnchor="middle">
                      {numero(b.valor, 1)}
                    </text>
                  ) : null}
                  {b.mostrarRotulo !== false ? (
                    <text className="g-eixo" x={cx} y={altura - 7} textAnchor="middle">
                      {b.rotulo}
                    </text>
                  ) : null}
                  <rect className="g-hit" x={cx - passoX / 2} y={topo} width={passoX} height={areaA + base - 6} data-dica={b.dica} />
                </g>
              );
            })}
          </svg>
        </div>
      </DicaGrafico>
    </Cartao>
  );
}
