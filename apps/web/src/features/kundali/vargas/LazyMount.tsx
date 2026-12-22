import { type ReactNode, useEffect, useRef, useState } from 'react';

/**
 * Renders its children only once the placeholder comes near the viewport, so a page of sixteen charts draws the ones
 * being read first and the rest as they scroll in. Without IntersectionObserver (old browsers, tests) it renders at
 * once: lazy is an optimisation, never a condition for seeing the content.
 */
export function LazyMount({ children, minBlockSize }: { children: ReactNode; minBlockSize: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (visible || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref} style={visible ? undefined : { minBlockSize }}>
      {visible ? children : null}
    </div>
  );
}
