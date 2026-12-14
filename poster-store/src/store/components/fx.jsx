/** Storefront-only motion and layout helpers. */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { Poster } from './ui';

/** True once the element has scrolled into view. */
function useSeen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { rootMargin: '0px 0px -30px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return [ref, seen];
}

/** Direct children rise in one after another when the group scrolls into view. */
export function Stagger({ children, className, innerRef, as: Tag = 'div', ...rest }) {
  const [ref, seen] = useSeen();
  const attach = (node) => { ref.current = node; if (innerRef) innerRef.current = node; };
  return <Tag ref={attach} className={cn('stagger', seen && 'is-in', className)} {...rest}>{children}</Tag>;
}

/** Compact title band shared by the inner pages. */
export const PageHead = ({ title, sub, children }) => (
  <div className="page-band">
    <div className="wrap py-7 lg:py-9">
      <h1 className="h-title">{title}</h1>
      {sub && <p className="mt-2 max-w-xl text-ink-2">{sub}</p>}
      {children}
    </div>
  </div>
);

/** Three framed prints standing on a shelf. `link` returns a URL when the prints should be clickable. */
export const Ledge = ({ items, link }) => (
  <>
    <div className="ledge">
      {items.map((item) => (
        <div key={item.art}>
          {link
            ? <Link to={link(item)} aria-label={item.name}><Poster item={item} className="framed" /></Link>
            : <Poster item={item} className="framed" />}
        </div>
      ))}
    </div>
    <div className="ledge-shelf" aria-hidden="true" />
  </>
);
