import { useT } from "../i18n/Language";
import type { ReactNode } from "react";

const icon = (paths: ReactNode, size = 18) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {paths}
  </svg>
);

export const MicIcon = () => icon(<><rect x="6.500" y="2" width="5" height="9" rx="2.500" /><path d="M3.500 8.500a5.500 5.500 0 0 0 11 0M9 14v2" /></>, 20);
export const PictureIcon = () => icon(<><rect x="2" y="3" width="14" height="12" rx="2" /><path d="m3 13 4-4 3 3 2-2 3 3" /><circle cx="11.500" cy="6.500" r="1" /></>);
export const UndoIcon = () => icon(<><path d="M6 4 2.500 7.500 6 11" /><path d="M3 7.500h8a4 4 0 0 1 0 8H9" /></>);
export const RedoIcon = () => icon(<><path d="m12 4 3.500 3.500L12 11" /><path d="M15 7.500H7a4 4 0 0 0 0 8h2" /></>);
export const DesktopIcon = () => icon(<><rect x="2" y="3" width="14" height="9" rx="1.500" /><path d="M6.500 15.500h5M9 12v3.500" /></>);
export const TabletIcon = () => icon(<><rect x="4" y="2" width="10" height="14" rx="1.500" /><path d="M8 13.500h2" /></>);
export const PhoneIcon = () => icon(<><rect x="5.500" y="2" width="7" height="14" rx="2" /><path d="M8 13.500h2" /></>);
export const MoreIcon = () => icon(<path d="M4 9h.01M9 9h.01M14 9h.01" />);
export const CloseIcon = () => icon(<path d="m5 5 8 8M13 5l-8 8" />, 16);

const LogoMark = () => (
  <span className="logo-mark" aria-hidden="true">
    <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M3 7v4M7 3v12M11 6v6M15 8v2" />
    </svg>
  </span>
);

export function Logo({ onClick }: { onClick?: () => void }) {
  const t = useT();
  const inside = (
    <>
      <LogoMark />
      <span className="logo-name">keepup</span>
    </>
  );
  return onClick ? (
    <button type="button" className="logo" onClick={onClick} aria-label={t("Keepup home")}>{inside}</button>
  ) : (
    <span className="logo">{inside}</span>
  );
}

export function Wave() {
  return (
    <span className="wave" aria-hidden="true">
      {[10, 18, 14, 22, 12].map((height, i) => (
        <i key={height} style={{ height, animationDelay: `${i * 0.11}s` }} />
      ))}
    </span>
  );
}
