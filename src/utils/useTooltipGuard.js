import { useEffect, useRef, useState } from 'react';

/**
 * Evita che il tooltip di Recharts compaia involontariamente al primo ingresso
 * (es. subito dopo il clic su Login con il cursore fermo sopra il grafico).
 * Abilita i tooltip solo dopo che la pagina si è stabilizzata e il mouse si muove.
 */
export function useTooltipGuard() {
  const [ready, setReady] = useState(false);
  const startPosRef = useRef(null);
  const settledRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      settledRef.current = true;
    }, 350);

    const onPointerMove = (e) => {
      if (!settledRef.current) return;
      if (!startPosRef.current) {
        startPosRef.current = { x: e.clientX, y: e.clientY };
        return;
      }
      const dx = Math.abs(e.clientX - startPosRef.current.x);
      const dy = Math.abs(e.clientY - startPosRef.current.y);
      if (dx > 4 || dy > 4) {
        setReady(true);
        window.removeEventListener('pointermove', onPointerMove);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return ready;
}

