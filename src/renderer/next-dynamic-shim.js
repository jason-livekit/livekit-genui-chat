// Stands in for `next/dynamic`, which the Cloud dashboard's Frame uses to load its dev-only
// debug popover. Same shape: dynamic(() => import(...).then((m) => m.X), { loading }).
import { Suspense, createElement, lazy } from 'react';

export default function dynamic(loader, options = {}) {
  const Lazy = lazy(() => Promise.resolve(loader()).then((m) => ({ default: m && m.default && typeof m !== 'function' && !m.$$typeof ? m.default : m })));
  return function Dynamic(props) {
    return createElement(Suspense, { fallback: options.loading ? createElement(options.loading) : null }, createElement(Lazy, props));
  };
}
