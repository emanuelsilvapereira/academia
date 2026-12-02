"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Envolve um gráfico desenhado no servidor e mostra uma dica flutuante ao passar o mouse (ou tocar)
// em qualquer elemento com o atributo data-dica. A primeira linha da dica vira o título.
//
// Para o movimento ficar fluido, o React só renderiza quando o ALVO muda (o texto da dica).
// A posição é atualizada direto no elemento, uma vez por quadro (requestAnimationFrame), com transform
// (que não recalcula o layout da página).
export function DicaGrafico({ children }: { children: React.ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const alvoAtual = useRef<Element | null>(null);
  const ponteiro = useRef({ x: 0, y: 0 });
  const quadro = useRef(0);
  const [linhas, setLinhas] = useState<string[] | null>(null);

  function posicionar() {
    quadro.current = 0;
    const el = caixa.current;
    const ref = area.current?.getBoundingClientRect();
    if (!el || !ref) return;
    const largura = el.offsetWidth;
    const altura = el.offsetHeight;
    // Mantém a dica dentro da área do gráfico; abre para baixo quando não há espaço em cima.
    const x = Math.min(Math.max(ponteiro.current.x - ref.left - largura / 2, 0), Math.max(ref.width - largura, 0));
    const emCima = ponteiro.current.y - ref.top - altura - 14;
    const y = emCima >= 0 ? emCima : ponteiro.current.y - ref.top + 18;
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  function agendar() {
    if (!quadro.current) quadro.current = requestAnimationFrame(posicionar);
  }

  function mover(e: React.PointerEvent<HTMLDivElement>) {
    ponteiro.current = { x: e.clientX, y: e.clientY };
    const alvo = (e.target as Element).closest?.("[data-dica]") ?? null;
    if (alvo !== alvoAtual.current) {
      alvoAtual.current = alvo;
      setLinhas(alvo ? (alvo.getAttribute("data-dica") ?? "").split("\n") : null);
    }
    agendar();
  }

  function esconder() {
    alvoAtual.current = null;
    setLinhas(null);
  }

  // Depois que o texto novo é desenhado, mede de novo (o tamanho da caixa pode ter mudado).
  useLayoutEffect(() => {
    if (linhas) posicionar();
  }, [linhas]);

  useEffect(() => () => cancelAnimationFrame(quadro.current), []);

  return (
    <div ref={area} className="dica-area" onPointerMove={mover} onPointerDown={mover} onPointerLeave={esconder}>
      {children}
      {linhas ? (
        <div ref={caixa} className="dica" aria-hidden="true">
          <strong>{linhas[0]}</strong>
          {linhas.slice(1).map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
