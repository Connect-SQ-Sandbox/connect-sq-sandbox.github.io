import {useEffect, useRef} from 'react';

export function Modal({title, sub, onClose, children, footer, wide = false}) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className={wide ? 'wide' : ''} aria-label={title}
      onCancel={event => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}>
      <header className="dialogHead">
        <div>{sub && <small>{sub}</small>}<h2>{title}</h2></div>
        <button type="button" className="close" title="닫기" aria-label="닫기" onClick={onClose}>×</button>
      </header>
      <div className="dialogBody">{children}</div>
      {footer && <footer>{footer}</footer>}
    </dialog>
  );
}
