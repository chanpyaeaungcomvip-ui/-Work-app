import { useSearchParams } from 'react-router-dom';

function readPage(params, key) {
  const n = Number(params.get(key) || 1);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** List page kept in the URL so a reload stays on the same page. */
export function usePageParam(key = 'page') {
  const [params, setParams] = useSearchParams();
  const page = readPage(params, key);

  function setPage(next) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        const value = typeof next === 'function' ? next(readPage(p, key)) : next;
        const n = Math.max(1, Number(value) || 1);
        if (n <= 1) p.delete(key);
        else p.set(key, String(n));
        return p;
      },
      { replace: true }
    );
  }

  return [page, setPage];
}
