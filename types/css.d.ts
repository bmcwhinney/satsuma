// Lets inline styles set CSS custom properties, e.g. style={{ "--d": ".1s" }}
import "react";

declare module "react" {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
