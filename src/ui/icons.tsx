import type { ReactNode } from 'react';

const icon = (children: ReactNode) => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const BackIcon = () => icon(<path d="M13.5 5 7.5 11l6 6" />);
export const ForwardIcon = () => icon(<path d="m8.5 5 6 6-6 6" />);
export const CloseIcon = () => icon(<path d="m5.5 5.5 11 11M16.5 5.5l-11 11" />);
export const PlusIcon = () => icon(<path d="M11 5v12M5 11h12" />);
export const MinusIcon = () => icon(<path d="M5 11h12" />);
export const GripIcon = () => icon(<path d="M5 8h12M5 14h12" />);
export const SettingsIcon = () => icon(<><path d="M3 7h9M16 7h3M3 15h3M10 15h9" /><circle cx="14" cy="7" r="2.2" /><circle cx="8" cy="15" r="2.2" /></>);
