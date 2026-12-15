// Natija brand mark: the Urdu letter noon (ن) drawn as an open vial, with its
// dot as a green drop. Styles and animations live in styles.css (.natija-*).

const NAVY = "#0f1b2d";
const GREEN = "#12875f";

/**
 * The mark on its own.
 * animate: "intro" (noon draws, then the drop falls and bounces once),
 *          "loop" (noon stays, the drop keeps bouncing) or false.
 */
export function NatijaMark({ size = 40, onDark = false, animate = false, title }) {
  const stroke = onDark ? "#ffffff" : NAVY;
  return (
    <svg
      className={`natija-mark${animate ? ` natija-mark--${animate}` : ""}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path
        className="natija-noon"
        d="M10 21a14 14 0 0 0 28 0"
        fill="none"
        stroke={stroke}
        strokeWidth="6.5"
        strokeLinecap="round"
        pathLength="1"
      />
      <circle className="natija-drop" cx="24" cy="9" r="5" fill={GREEN} />
    </svg>
  );
}

/**
 * Mark plus the "natija" wordmark.
 * animated: plays the intro once (noon, then the word slides in beside it,
 * then the drop falls from above and bounces).
 */
export function NatijaLogo({ size = 40, onDark = false, animated = false, className = "" }) {
  return (
    <span
      className={`natija-logo${animated ? " natija-logo--intro" : ""}${onDark ? " natija-logo--dark" : ""} ${className}`}
      style={{ "--natija-size": `${size}px` }}
      aria-label="Natija"
      role="img"
    >
      <NatijaMark size={size} onDark={onDark} animate={animated ? "intro" : false} />
      <span className="natija-wordmark" aria-hidden="true">natija</span>
    </span>
  );
}

/** Loading state: the noon with its drop bouncing, and an optional caption. */
export function NatijaLoader({ text = "Loading…", size = 56, fullPage = false }) {
  return (
    <div className={`natija-loader${fullPage ? " natija-loader--page" : ""}`} role="status" aria-live="polite">
      <NatijaMark size={size} animate="loop" />
      {text && <span className="natija-loader-text">{text}</span>}
    </div>
  );
}
