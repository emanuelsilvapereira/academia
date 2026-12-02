import { DicaGrafico } from "@/components/dica-grafico";
import { Cartao, escala, GraficoBarras, Grade, numero, porcento } from "@/components/grafico-base";
import { brl, diaDaSemana, FORMA_ROTULO, SITUACAO_ROTULO } from "@/lib/format";
import {
  type AlunosDoPlano,
  type AtrasoFaixa,
  type MatrizSemanaHora,
  type MatriculasMes,
  type RecebidoPorForma,
  type ResumoEntradas,
  type SituacaoAlunos,
  HORA_FINAL,
  HORA_INICIAL,
  variacao,
} from "@/lib/painel";

// Gráficos em SVG e HTML puros, desenhados no servidor (sem biblioteca externa).
// A única parte que roda no navegador é a dica ao passar o mouse (components/dica-grafico.tsx).
// Cores e estilos ficam em app/globals.css (bloco "Gráficos do painel").

export const DIAS_SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const DIAS_SEMANA_LONGO = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

const entradas = (n: number) => `${numero(n)} ${n === 1 ? "entrada" : "entradas"}`;
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const brlCurto = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

// ---------------------------------------------------------------------------------------------
// Frequência
// ---------------------------------------------------------------------------------------------

/** Entradas dia a dia, com média móvel de 7 dias e comparação com o período anterior. */
export function GraficoEntradas({ resumo }: { resumo: ResumoEntradas }) {
  const { dias, datas, atual, mediaAtual, mediaAnterior, total, totalAnterior, media, pico, diasSemEntrada } = resumo;
  const largura = 980, altura = 300, esq = 36, dir = 74, topo = 16, base = 28;
  const areaL = largura - esq - dir;
  const areaA = altura - topo - base;
  const { teto, passo } = escala(Math.max(...atual, ...mediaAnterior, ...mediaAtual));
  const passoX = areaL / dias;
  const larguraBarra = Math.min(passoX * 0.66, 18);
  const x = (i: number) => esq + passoX * i + passoX / 2;
  const y = (v: number) => topo + areaA - (v / teto) * areaA;
  const caminho = (vs: number[]) => vs.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const passoRotulo = dias <= 30 ? 5 : dias <= 90 ? 15 : 30;

  // Rótulos diretos no fim das linhas, afastados se ficarem colados.
  const ult = dias - 1;
  let yMedia = y(mediaAtual[ult]);
  let yAnterior = y(mediaAnterior[ult]);
  if (Math.abs(yMedia - yAnterior) < 13) {
    if (yMedia <= yAnterior) yAnterior = yMedia + 13;
    else yMedia = yAnterior + 13;
  }

  return (
    <Cartao
      titulo="Entradas por dia"
      descricao={`Últimos ${dias} dias, comparados com os ${dias} dias anteriores. A barra escura é hoje.`}
      manchete={`${numero(total)} entradas`}
      delta={{ pct: variacao(total, totalAnterior), rotulo: "vs período anterior" }}
      legenda={[
        { classe: "leg-barra", rotulo: "Entradas no dia" },
        { classe: "leg-media", rotulo: "Média dos últimos 7 dias" },
        { classe: "leg-anterior", rotulo: "Média do período anterior" },
      ]}
      estatisticas={[
        { rotulo: "Média por dia", valor: numero(media, 1) },
        { rotulo: "Dia mais cheio", valor: `${diaMes(pico.data)} · ${numero(pico.n)}` },
        { rotulo: "Dias sem entrada", valor: numero(diasSemEntrada) },
        { rotulo: "Período anterior", valor: `${numero(totalAnterior)} entradas` },
      ]}
      tabela={{
        colunas: ["Dia", "Dia da semana", "Entradas", "Média 7 dias", "Média 7 dias (anterior)"],
        linhas: datas.map((d, i) => [diaMes(d), DIAS_SEMANA[diaDaSemana(d)], atual[i], numero(mediaAtual[i], 1), numero(mediaAnterior[i], 1)]).reverse(),
      }}
      largo
    >
      <DicaGrafico>
        <div className="rolagem">
          <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`Entradas por dia nos últimos ${dias} dias: ${numero(total)} no total, média de ${numero(media, 1)} por dia.`}>
            <Grade ticks={[0, 1, 2, 3, 4].map((i) => i * passo)} y={y} esq={esq} direita={largura - dir} formato={(v) => numero(v, 1)} />
            {atual.map((n, i) => (
              <rect
                key={datas[i]}
                className={i === ult ? "g-barra g-destaque" : "g-barra"}
                x={x(i) - larguraBarra / 2}
                y={y(n)}
                width={larguraBarra}
                height={Math.max(topo + areaA - y(n), n > 0 ? 1 : 0)}
                rx={Math.min(larguraBarra / 2, 4)}
              />
            ))}
            <path className="g-linha-anterior" d={caminho(mediaAnterior)} />
            <path className="g-linha-media" d={caminho(mediaAtual)} />
            <text className="g-rotulo-linha" x={largura - dir + 8} y={yMedia + 3}>Média 7d</text>
            <text className="g-rotulo-linha g-rotulo-anterior" x={largura - dir + 8} y={yAnterior + 3}>Anterior</text>
            {datas.map((d, i) =>
              (dias - 1 - i) % passoRotulo === 0 ? (
                <text key={`r${d}`} className="g-eixo" x={x(i)} y={altura - 8} textAnchor="middle">
                  {diaMes(d)}
                </text>
              ) : null,
            )}
            {datas.map((d, i) => (
              <g key={`h${d}`} className="g-col">
                <line className="g-guia" x1={x(i)} x2={x(i)} y1={topo} y2={topo + areaA} />
                <circle className="g-marca g-marca-media" cx={x(i)} cy={y(mediaAtual[i])} r={4} />
                <circle className="g-marca g-marca-anterior" cx={x(i)} cy={y(mediaAnterior[i])} r={4} />
                <rect
                  className="g-hit"
                  x={x(i) - passoX / 2}
                  y={topo}
                  width={passoX}
                  height={areaA}
                  data-dica={`${DIAS_SEMANA[diaDaSemana(d)]}, ${diaMes(d)}\n${entradas(atual[i])}\nMédia 7 dias: ${numero(mediaAtual[i], 1)}\nPeríodo anterior: ${numero(mediaAnterior[i], 1)}`}
                />
              </g>
            ))}
          </svg>
        </div>
      </DicaGrafico>
    </Cartao>
  );
}

/** Mapa de calor: média de entradas por hora em cada dia da semana. */
export function GraficoMapaCalor({ matriz, dias }: { matriz: MatrizSemanaHora; dias: number }) {
  const horas = HORA_FINAL - HORA_INICIAL + 1;
  const largura = 980, esq = 40, dir = 4, topo = 24, celulaA = 30, altura = topo + 7 * celulaA + 4;
  const celulaL = (largura - esq - dir) / horas;
  const max = Math.max(...matriz.media.flat(), 0);
  const nivel = (v: number) => (v <= 0 || max <= 0 ? 0 : 1 + Math.min(3, Math.floor((v / max) * 4)));
  const { pico } = matriz;

  return (
    <Cartao
      titulo="Mapa de movimento"
      descricao={`Média de entradas por hora em cada dia da semana, nos últimos ${dias} dias. Quanto mais escuro, mais movimento.`}
      manchete={max > 0 ? `${DIAS_SEMANA_LONGO[pico.dia]}, ${pico.hora}h` : undefined}
      estatisticas={
        max > 0
          ? [
              { rotulo: "Horário mais cheio", valor: `${DIAS_SEMANA[pico.dia]} às ${pico.hora}h · ${numero(pico.media, 1)} por vez` },
              { rotulo: "Dia mais cheio", valor: DIAS_SEMANA_LONGO[matriz.mediaDia.indexOf(Math.max(...matriz.mediaDia))] },
              { rotulo: "Dia mais vazio", valor: DIAS_SEMANA_LONGO[matriz.mediaDia.indexOf(Math.min(...matriz.mediaDia))] },
            ]
          : undefined
      }
      tabela={{
        colunas: ["Dia", ...Array.from({ length: horas }, (_, i) => `${i + HORA_INICIAL}h`)],
        linhas: matriz.media.map((linha, d) => [DIAS_SEMANA_LONGO[d], ...linha.map((v) => numero(v, 1))]),
      }}
      largo
    >
      <DicaGrafico>
        <div className="rolagem">
          <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`Mapa de movimento por dia da semana e hora. Horário mais cheio: ${DIAS_SEMANA_LONGO[pico.dia]} às ${pico.hora}h.`}>
            {Array.from({ length: horas }, (_, i) => (
              <text key={i} className="g-eixo" x={esq + celulaL * i + celulaL / 2} y={14} textAnchor="middle">
                {i + HORA_INICIAL}h
              </text>
            ))}
            {matriz.media.map((linha, d) => (
              <g key={d}>
                <text className="g-eixo" x={esq - 8} y={topo + celulaA * d + celulaA / 2 + 4} textAnchor="end">
                  {DIAS_SEMANA[d]}
                </text>
                {linha.map((v, i) => (
                  <rect
                    key={i}
                    className={`g-celula g-n${nivel(v)}${max > 0 && d === pico.dia && i + HORA_INICIAL === pico.hora ? " g-pico" : ""}`}
                    x={esq + celulaL * i + 1}
                    y={topo + celulaA * d + 1}
                    width={celulaL - 2}
                    height={celulaA - 2}
                    rx={4}
                    data-dica={`${DIAS_SEMANA_LONGO[d]}, ${i + HORA_INICIAL}h\nMédia de ${numero(v, 1)} ${v === 1 ? "entrada" : "entradas"} por ${DIAS_SEMANA_LONGO[d]}`}
                  />
                ))}
              </g>
            ))}
          </svg>
        </div>
      </DicaGrafico>
      <div className="g-rampa" aria-hidden="true">
        <span>0</span>
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} className={`g-n${n}`} />
        ))}
        <span>{numero(max, 1)} por vez</span>
      </div>
    </Cartao>
  );
}

/** Média de entradas por dia da semana. */
export function GraficoSemana({ matriz, dias }: { matriz: MatrizSemanaHora; dias: number }) {
  const medias = matriz.mediaDia.map((m) => Math.round(m * 10) / 10);
  const maior = Math.max(...medias);
  const total = matriz.totalDia.reduce((s, v) => s + v, 0);
  const fimDeSemana = matriz.totalDia[5] + matriz.totalDia[6];
  return (
    <GraficoBarras
      titulo="Dia da semana"
      descricao={`Média de entradas em cada dia da semana, nos últimos ${dias} dias.`}
      manchete={maior > 0 ? DIAS_SEMANA_LONGO[medias.indexOf(maior)] : undefined}
      estatisticas={[
        { rotulo: "Fim de semana", valor: `${porcento(fimDeSemana, total)}% das entradas` },
        { rotulo: "Mais vazio", valor: DIAS_SEMANA_LONGO[medias.indexOf(Math.min(...medias))] },
      ]}
      tabela={{ colunas: ["Dia", "Média de entradas", "Total no período"], linhas: medias.map((m, i) => [DIAS_SEMANA_LONGO[i], numero(m, 1), matriz.totalDia[i]]) }}
      barras={medias.map((m, i) => ({
        rotulo: DIAS_SEMANA[i],
        valor: m,
        dica: `${DIAS_SEMANA_LONGO[i]}\nMédia de ${numero(m, 1)} entradas\n${entradas(matriz.totalDia[i])} em ${matriz.ocorrencias[i]} dias`,
        destaque: m === maior && m > 0,
      }))}
      largura={470}
      altura={260}
      valorNoTopo
    />
  );
}

/** Entradas por hora do dia. */
export function GraficoHorario({ matriz, dias }: { matriz: MatrizSemanaHora; dias: number }) {
  const total = matriz.totalHora.reduce((s, v) => s + v, 0);
  const maior = Math.max(...matriz.totalHora);
  const iPico = matriz.totalHora.indexOf(maior);
  const manha = matriz.totalHora.slice(0, 12 - HORA_INICIAL).reduce((s, v) => s + v, 0);
  const noite = matriz.totalHora.slice(18 - HORA_INICIAL).reduce((s, v) => s + v, 0);
  return (
    <GraficoBarras
      titulo="Horários de pico"
      descricao={`Total de entradas por hora do dia, nos últimos ${dias} dias.`}
      manchete={maior > 0 ? `${iPico + HORA_INICIAL}h` : undefined}
      estatisticas={[
        { rotulo: "Antes do meio-dia", valor: `${porcento(manha, total)}%` },
        { rotulo: "Depois das 18h", valor: `${porcento(noite, total)}%` },
      ]}
      tabela={{ colunas: ["Hora", "Entradas", "Parte do total"], linhas: matriz.totalHora.map((n, i) => [`${i + HORA_INICIAL}h`, n, `${porcento(n, total)}%`]) }}
      barras={matriz.totalHora.map((n, i) => ({
        rotulo: `${i + HORA_INICIAL}h`,
        valor: n,
        dica: `${String(i + HORA_INICIAL).padStart(2, "0")}h\n${entradas(n)}\n${porcento(n, total)}% do total`,
        destaque: n === maior && n > 0,
        mostrarRotulo: (i + HORA_INICIAL) % 2 === 1,
      }))}
      largura={470}
      altura={260}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Financeiro
// ---------------------------------------------------------------------------------------------

export type ReceitaMesGrafico = { mes: string; rotulo: string; recebido: number; previsto: number; atual: boolean };

/** Receita real (pagamentos recebidos no mês) comparada com a prevista (parcelas que venciam no mês). */
export function GraficoReceita({ meses }: { meses: ReceitaMesGrafico[] }) {
  const largura = 980, altura = 280, esq = 64, dir = 8, topo = 16, base = 28;
  const areaL = largura - esq - dir;
  const areaA = altura - topo - base;
  const max = Math.max(...meses.flatMap((m) => [m.recebido, m.previsto]), 0) / 100;
  const { teto, passo } = escala(max);
  const passoX = areaL / meses.length;
  const lb = Math.min(passoX * 0.3, 22);
  const y = (centavos: number) => topo + areaA - (centavos / 100 / teto) * areaA;
  const reais = (v: number) => `R$ ${v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : v.toLocaleString("pt-BR")}`;
  const totalRecebido = meses.reduce((s, m) => s + m.recebido, 0);
  const totalPrevisto = meses.reduce((s, m) => s + m.previsto, 0);
  const atual = meses[meses.length - 1];
  const anterior = meses[meses.length - 2];
  const melhor = meses.reduce((a, m) => (m.recebido > a.recebido ? m : a), meses[0]);

  return (
    <Cartao
      titulo="Receita por mês"
      descricao={`Recebido (barra cheia) comparado ao previsto pelas parcelas que venciam no mês (contorno). Últimos ${meses.length} meses.`}
      manchete={brlCurto(totalRecebido)}
      delta={anterior ? { pct: variacao(atual.recebido, anterior.recebido), rotulo: "mês atual vs anterior" } : undefined}
      legenda={[
        { classe: "leg-barra", rotulo: "Recebido" },
        { classe: "leg-contorno", rotulo: "Previsto" },
      ]}
      estatisticas={[
        { rotulo: "Recebido do previsto", valor: `${porcento(totalRecebido, totalPrevisto)}%` },
        { rotulo: "Média por mês", valor: brlCurto(totalRecebido / meses.length) },
        { rotulo: "Melhor mês", valor: `${melhor.rotulo} · ${brlCurto(melhor.recebido)}` },
        { rotulo: "Previsto no período", valor: brlCurto(totalPrevisto) },
      ]}
      tabela={{
        colunas: ["Mês", "Recebido", "Previsto", "Recebido do previsto"],
        linhas: meses.map((m) => [m.rotulo, brl(m.recebido), brl(m.previsto), m.previsto ? `${porcento(m.recebido, m.previsto)}%` : "—"]),
      }}
      largo
    >
      <DicaGrafico>
        <div className="rolagem">
          <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`Receita recebida e prevista por mês. Total recebido: ${brlCurto(totalRecebido)}.`}>
            <Grade ticks={[0, 1, 2, 3, 4].map((i) => i * passo * 100)} y={y} esq={esq} direita={largura - dir} formato={(c) => reais(c / 100)} />
            {meses.map((m, i) => {
              const cx = esq + passoX * i + passoX / 2;
              return (
                <g key={m.mes} className="g-col">
                  <rect className="g-fundo-col" x={cx - passoX / 2} y={topo} width={passoX} height={areaA} />
                  <rect className="g-previsto" x={cx - lb - 1} y={y(m.previsto)} width={lb} height={Math.max(0, topo + areaA - y(m.previsto))} rx={3} />
                  <rect className={m.atual ? "g-barra g-destaque" : "g-barra"} x={cx + 1} y={y(m.recebido)} width={lb} height={Math.max(0, topo + areaA - y(m.recebido))} rx={3} />
                  <text className="g-eixo" x={cx} y={altura - 8} textAnchor="middle">
                    {m.rotulo}
                  </text>
                  <rect
                    className="g-hit"
                    x={cx - passoX / 2}
                    y={topo}
                    width={passoX}
                    height={areaA + base - 6}
                    data-dica={`${m.rotulo}\nRecebido: ${brl(m.recebido)}\nPrevisto: ${brl(m.previsto)}${m.previsto ? `\n${porcento(m.recebido, m.previsto)}% do previsto` : ""}`}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </DicaGrafico>
    </Cartao>
  );
}

type Fatia = { chave: string; rotulo: string; valor: number; texto: string; classe: string };

/** Barra única dividida em partes, com a legenda (nome, valor e %) logo abaixo. */
function Pilha({ fatias, rotuloTotal }: { fatias: Fatia[]; rotuloTotal: string }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  if (total === 0) return <p className="g-vazio">Sem dados ainda.</p>;
  return (
    <DicaGrafico>
      <div className="g-pilha" role="img" aria-label={`${rotuloTotal}: ${fatias.map((f) => `${f.rotulo} ${f.texto}`).join(", ")}`}>
        {fatias
          .filter((f) => f.valor > 0)
          .map((f) => (
            <span key={f.chave} className={`g-seg ${f.classe}`} style={{ flexGrow: f.valor }} data-dica={`${f.rotulo}\n${f.texto}\n${porcento(f.valor, total)}% do total`} />
          ))}
      </div>
      <ul className="g-pilha-legenda">
        {fatias.map((f) => (
          <li key={f.chave}>
            <i className={f.classe} />
            <span className="g-pl-nome">{f.rotulo}</span>
            <span className="g-pl-valor mono">{f.texto}</span>
            <span className="g-pl-pct mono">{porcento(f.valor, total)}%</span>
          </li>
        ))}
      </ul>
    </DicaGrafico>
  );
}

const CLASSE_FORMA: Record<string, string> = { pix: "g-cat1", cartao: "g-cat2", dinheiro: "g-cat3", boleto: "g-cat4" };

/** Quanto entrou nos últimos 12 meses, por forma de pagamento. */
export function GraficoForma({ formas }: { formas: RecebidoPorForma[] }) {
  const total = formas.reduce((s, f) => s + f.valor, 0);
  const maior = formas[0];
  return (
    <Cartao
      titulo="Formas de pagamento"
      descricao="O que entrou nos últimos 12 meses, por forma de pagamento."
      manchete={maior ? `${FORMA_ROTULO[maior.forma] ?? maior.forma} lidera` : undefined}
      estatisticas={maior ? [{ rotulo: "Total recebido", valor: brlCurto(total) }, { rotulo: "Pagamentos", valor: numero(formas.reduce((s, f) => s + f.n, 0)) }] : undefined}
      tabela={{ colunas: ["Forma", "Valor", "Pagamentos", "Parte do total"], linhas: formas.map((f) => [FORMA_ROTULO[f.forma] ?? f.forma, brl(f.valor), f.n, `${porcento(f.valor, total)}%`]) }}
    >
      <Pilha
        rotuloTotal="Recebido por forma de pagamento"
        fatias={formas.map((f) => ({ chave: f.forma, rotulo: FORMA_ROTULO[f.forma] ?? f.forma, valor: f.valor, texto: brlCurto(f.valor), classe: CLASSE_FORMA[f.forma] ?? "g-cat1" }))}
      />
    </Cartao>
  );
}

/** Linhas com barra horizontal: nome, barra proporcional e valor. */
function BarrasHorizontais({ itens, rotuloTotal }: { itens: { chave: string; rotulo: string; valor: number; texto: string; detalhe?: string; classe?: string; dica: string }[]; rotuloTotal: string }) {
  const max = Math.max(...itens.map((i) => i.valor), 0);
  if (max === 0) return <p className="g-vazio">Nada por aqui.</p>;
  return (
    <DicaGrafico>
      <ul className="g-hbarras" aria-label={rotuloTotal}>
        {itens.map((i) => (
          <li key={i.chave} data-dica={i.dica}>
            <span className="g-hb-nome">{i.rotulo}</span>
            <span className="g-hb-trilho">
              <span className={`g-hb-barra ${i.classe ?? ""}`} style={{ width: `${Math.max((i.valor / max) * 100, i.valor > 0 ? 1.5 : 0)}%` }} />
            </span>
            <span className="g-hb-valor mono">{i.texto}</span>
            {i.detalhe ? <span className="g-hb-detalhe">{i.detalhe}</span> : null}
          </li>
        ))}
      </ul>
    </DicaGrafico>
  );
}

/** Inadimplência agrupada pelo tempo de atraso. */
export function GraficoAtraso({ faixas }: { faixas: AtrasoFaixa[] }) {
  const alunos = faixas.reduce((s, f) => s + f.alunos, 0);
  const devido = faixas.reduce((s, f) => s + f.devido, 0);
  const graves = faixas[3];
  return (
    <Cartao
      titulo="Atrasos por faixa"
      descricao="Alunos com parcela vencida, pelo atraso mais antigo de cada um."
      manchete={brlCurto(devido)}
      estatisticas={[
        { rotulo: "Alunos em atraso", valor: numero(alunos) },
        { rotulo: "Com mais de 60 dias", valor: `${numero(graves.alunos)} · ${brlCurto(graves.devido)}` },
      ]}
      tabela={{ colunas: ["Faixa", "Alunos", "Valor em atraso"], linhas: faixas.map((f) => [f.rotulo, f.alunos, brl(f.devido)]) }}
    >
      <BarrasHorizontais
        rotuloTotal="Valor em atraso por faixa"
        itens={faixas.map((f, i) => ({
          chave: f.rotulo,
          rotulo: f.rotulo,
          valor: f.devido,
          texto: brlCurto(f.devido),
          detalhe: `${numero(f.alunos)} ${f.alunos === 1 ? "aluno" : "alunos"}`,
          classe: i === 3 ? "g-critico" : "g-serio",
          dica: `${f.rotulo}\n${brl(f.devido)} em atraso\n${numero(f.alunos)} ${f.alunos === 1 ? "aluno" : "alunos"}`,
        }))}
      />
    </Cartao>
  );
}

// ---------------------------------------------------------------------------------------------
// Alunos
// ---------------------------------------------------------------------------------------------

const CLASSE_SITUACAO: Record<keyof SituacaoAlunos, string> = { ativo: "g-st-bom", pendente: "g-st-aviso", vencido: "g-st-serio", inativo: "g-st-neutro" };

/** Situação de todos os alunos cadastrados. */
export function GraficoSituacao({ situacao }: { situacao: SituacaoAlunos }) {
  const total = situacao.ativo + situacao.pendente + situacao.vencido + situacao.inativo;
  const chaves = ["ativo", "pendente", "vencido", "inativo"] as const;
  return (
    <Cartao
      titulo="Situação dos alunos"
      descricao="Todos os alunos cadastrados, hoje."
      manchete={`${numero(total)} alunos`}
      estatisticas={[
        { rotulo: "Em dia", valor: `${porcento(situacao.ativo, total)}%` },
        { rotulo: "Precisam de contato", valor: numero(situacao.pendente + situacao.vencido) },
      ]}
      tabela={{ colunas: ["Situação", "Alunos", "Parte do total"], linhas: chaves.map((c) => [SITUACAO_ROTULO[c], situacao[c], `${porcento(situacao[c], total)}%`]) }}
    >
      <Pilha rotuloTotal="Alunos por situação" fatias={chaves.map((c) => ({ chave: c, rotulo: SITUACAO_ROTULO[c], valor: situacao[c], texto: numero(situacao[c]), classe: CLASSE_SITUACAO[c] }))} />
    </Cartao>
  );
}

/** Alunos com matrícula válida em cada plano. */
export function GraficoPlanos({ planos }: { planos: AlunosDoPlano[] }) {
  const total = planos.reduce((s, p) => s + p.n, 0);
  return (
    <Cartao
      titulo="Alunos por plano"
      descricao="Alunos com matrícula válida em cada plano."
      manchete={planos[0] ? planos[0].plano : undefined}
      estatisticas={[{ rotulo: "Com matrícula válida", valor: numero(total) }, { rotulo: "Planos em uso", valor: numero(planos.length) }]}
      tabela={{ colunas: ["Plano", "Alunos", "Parte do total"], linhas: planos.map((p) => [p.plano, p.n, `${porcento(p.n, total)}%`]) }}
    >
      <BarrasHorizontais
        rotuloTotal="Alunos por plano"
        itens={planos.map((p) => ({ chave: p.plano, rotulo: p.plano, valor: p.n, texto: numero(p.n), detalhe: `${porcento(p.n, total)}%`, dica: `${p.plano}\n${numero(p.n)} alunos\n${porcento(p.n, total)}% do total` }))}
      />
    </Cartao>
  );
}

/** Matrículas que começaram em cada mês: alunos novos e renovações. */
export function GraficoMatriculas({ meses }: { meses: (MatriculasMes & { rotulo: string })[] }) {
  const largura = 980, altura = 260, esq = 34, dir = 8, topo = 16, base = 28;
  const areaL = largura - esq - dir;
  const areaA = altura - topo - base;
  const { teto, passo } = escala(Math.max(...meses.map((m) => m.novos + m.renovacoes), 0));
  const passoX = areaL / meses.length;
  const lb = Math.min(passoX * 0.5, 40);
  const y = (v: number) => topo + areaA - (v / teto) * areaA;
  const novos = meses.reduce((s, m) => s + m.novos, 0);
  const renovacoes = meses.reduce((s, m) => s + m.renovacoes, 0);
  const atual = meses[meses.length - 1];
  const anterior = meses[meses.length - 2];
  const melhor = meses.reduce((a, m) => (m.novos > a.novos ? m : a), meses[0]);

  return (
    <Cartao
      titulo="Matrículas por mês"
      descricao="Alunos novos e renovações que começaram em cada mês."
      manchete={`${numero(novos)} alunos novos`}
      delta={anterior ? { pct: variacao(atual.novos, anterior.novos), rotulo: "mês atual vs anterior" } : undefined}
      legenda={[
        { classe: "leg-barra", rotulo: "Alunos novos" },
        { classe: "leg-segunda", rotulo: "Renovações" },
      ]}
      estatisticas={[
        { rotulo: "Renovações", valor: numero(renovacoes) },
        { rotulo: "Melhor mês para novos", valor: melhor.novos ? `${melhor.rotulo} · ${numero(melhor.novos)}` : "—" },
        { rotulo: "Média de novos por mês", valor: numero(novos / meses.length, 1) },
      ]}
      tabela={{ colunas: ["Mês", "Alunos novos", "Renovações"], linhas: meses.map((m) => [m.rotulo, m.novos, m.renovacoes]) }}
      largo
    >
      <DicaGrafico>
        <div className="rolagem">
          <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`Matrículas por mês: ${numero(novos)} alunos novos e ${numero(renovacoes)} renovações em ${meses.length} meses.`}>
            <Grade ticks={[0, 1, 2, 3, 4].map((i) => i * passo)} y={y} esq={esq} direita={largura - dir} formato={(v) => numero(v, 1)} />
            {meses.map((m, i) => {
              const cx = esq + passoX * i + passoX / 2;
              const hNovos = topo + areaA - y(m.novos);
              const hRenov = topo + areaA - y(m.renovacoes);
              return (
                <g key={m.mes} className="g-col">
                  <rect className="g-fundo-col" x={cx - passoX / 2} y={topo} width={passoX} height={areaA} />
                  {m.novos > 0 ? <rect className={i === meses.length - 1 ? "g-barra g-destaque" : "g-barra"} x={cx - lb / 2} y={y(m.novos)} width={lb} height={hNovos} rx={3} /> : null}
                  {m.renovacoes > 0 ? <rect className="g-barra-segunda" x={cx - lb / 2} y={y(m.novos + m.renovacoes)} width={lb} height={Math.max(hRenov - (m.novos > 0 ? 2 : 0), 1)} rx={3} /> : null}
                  <text className="g-eixo" x={cx} y={altura - 8} textAnchor="middle">
                    {m.rotulo}
                  </text>
                  <rect className="g-hit" x={cx - passoX / 2} y={topo} width={passoX} height={areaA + base - 6} data-dica={`${m.rotulo}\n${numero(m.novos)} ${m.novos === 1 ? "aluno novo" : "alunos novos"}\n${numero(m.renovacoes)} ${m.renovacoes === 1 ? "renovação" : "renovações"}`} />
                </g>
              );
            })}
          </svg>
        </div>
      </DicaGrafico>
    </Cartao>
  );
}
