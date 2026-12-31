/// <reference types="vite/client" />
declare const __APP_VERSION__: string;

// Lets components pass a design token through `style`.
declare namespace React {
  interface CSSProperties {
    [token: `--${string}`]: string | number | undefined;
  }
}
