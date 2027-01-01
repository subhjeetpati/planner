import { useLayoutEffect, useRef, type ComponentProps, type Ref } from 'react';

/** A text box that grows with what is in it, so nothing is cut off or scrolls inside it. */
export function GrowingText({ ref, ...props }: ComponentProps<'textarea'> & { ref?: Ref<HTMLTextAreaElement> }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (!box.current) return;
    box.current.style.height = 'auto';
    box.current.style.height = `${box.current.scrollHeight}px`;
  });
  return (
    <textarea
      {...props}
      ref={(element) => {
        box.current = element;
        if (typeof ref === 'function') ref(element);
        else if (ref) ref.current = element;
      }}
    />
  );
}
