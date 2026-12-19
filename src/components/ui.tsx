import type { ReactNode } from "react";

// ---------------------------------------------------------------------------
// Komponen kecil bersama
// ---------------------------------------------------------------------------

export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-0.5">
      {children}
    </div>
  );
}

export function Divider() {
  return <div className="mx-1 h-6 w-px bg-line" />;
}

export function ToolButton(props: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  wide?: boolean;
  accent?: boolean;
  type?: "button" | "submit";
  children: ReactNode;
}) {
  const base =
    "inline-flex h-9 items-center justify-center gap-2 rounded-xl text-sm font-medium transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";
  const size = props.wide ? "px-3" : "w-9";
  const color = props.accent
    ? "bg-accent text-card shadow-sm shadow-accent/30 hover:brightness-110"
    : "text-ink hover:bg-accent-soft hover:text-accent";
  return (
    <button
      type={props.type ?? "button"}
      title={props.title}
      aria-label={props.title}
      onClick={props.onClick}
      // Jangan curi fokus dari textarea (posisi kursor untuk é tetap terjaga).
      onMouseDown={(e) => e.preventDefault()}
      disabled={props.disabled}
      className={`${base} ${size} ${color}`}
    >
      {props.children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Ikon (inline SVG, stroke mengikuti currentColor)
// ---------------------------------------------------------------------------

export function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4.5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export const IconMinus = () => (
  <Svg>
    <path d="M5 12h14" />
  </Svg>
);
export const IconPlus = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconCopy = () => (
  <Svg>
    <rect x="9" y="9" width="12" height="12" rx="2.5" />
    <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
  </Svg>
);
export const IconImage = () => (
  <Svg>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="9" cy="9" r="1.8" />
    <path d="m21 15-4.5-4.5L6 21" />
  </Svg>
);
export const IconTrash = () => (
  <Svg>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </Svg>
);
export const IconSwap = () => (
  <Svg>
    <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
  </Svg>
);
export const IconCheck = () => (
  <Svg>
    <path d="m5 12 5 5L20 7" />
  </Svg>
);
export const IconAlert = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </Svg>
);
const IconSpark = () => (
  <Svg>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
  </Svg>
);
const IconUpload = () => (
  <Svg>
    <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </Svg>
);
const IconSave = () => (
  <Svg>
    <path d="M12 4v12M7 11l5 5 5-5M4 20h16" />
  </Svg>
);
const IconKey = () => (
  <Svg>
    <circle cx="8" cy="15" r="4" />
    <path d="m10.8 12.2 8.2-8.2M17 6l2 2M14 9l2 2" />
  </Svg>
);
const IconStop = () => (
  <Svg>
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </Svg>
);
const IconRetry = () => (
  <Svg>
    <path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4" />
  </Svg>
);
const IconX = () => (
  <Svg>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
const IconLanguage = () => (
  <Svg>
    <path d="M4 5h9M8.5 3v2M6 5c.5 3 2.5 5.5 5 7M11 5c-.8 3.6-3.4 6.6-7 8M13 21l4-10 4 10M14.4 18h5.2" />
  </Svg>
);
const IconScript = () => (
  <Svg>
    <path d="M4 7V5h16v2M9 19h6M12 5v14" />
  </Svg>
);

export { IconSpark, IconUpload, IconSave, IconKey, IconStop, IconRetry, IconX, IconLanguage, IconScript };
