import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...props }: Props, children: React.ReactNode) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export const MapIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z" />
      <path d="M9 4v13M15 6.5v13" />
    </>
  ));

export const DocIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </>
  ));

export const BookmarkIcon = (p: Props) =>
  base(p, <path d="M6 4h12v17l-6-4-6 4V4Z" />);

export const ChartIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ));

export const ChatIcon = (p: Props) =>
  base(p, <path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z" />);

export const UserIcon = (p: Props) =>
  base(p, (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </>
  ));

export const BuildingIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M4 21V6l7-3v18M11 21h9V10l-9-3" />
      <path d="M14.5 12.5v0M14.5 16v0M7.5 9.5v0M7.5 13v0M7.5 16.5v0" />
    </>
  ));

export const BellIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6Z" />
      <path d="M10.3 20a2 2 0 0 0 3.4 0" />
    </>
  ));

export const PlusIcon = (p: Props) => base(p, <path d="M12 5v14M5 12h14" />);
export const CloseIcon = (p: Props) => base(p, <path d="M6 6l12 12M18 6 6 18" />);
export const CheckIcon = (p: Props) => base(p, <path d="M4 12.5 9.5 18 20 6.5" />);
export const ChevronRightIcon = (p: Props) => base(p, <path d="m9 5 7 7-7 7" />);
export const ChevronDownIcon = (p: Props) => base(p, <path d="m5 9 7 7 7-7" />);

export const SearchIcon = (p: Props) =>
  base(p, (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ));

export const SlidersIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M4 7h11M19 7h1M4 17h5M13 17h7" />
      <circle cx="17" cy="7" r="2" />
      <circle cx="11" cy="17" r="2" />
    </>
  ));

export const ListIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <circle cx="3.5" cy="6" r="1.2" fill="currentColor" />
      <circle cx="3.5" cy="12" r="1.2" fill="currentColor" />
      <circle cx="3.5" cy="18" r="1.2" fill="currentColor" />
    </>
  ));

export const PinIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M12 21c4.5-5.4 7-9 7-11.6C19 5.9 15.9 3 12 3s-7 2.9-7 6.4C5 12 7.5 15.6 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ));

export const TargetIcon = (p: Props) =>
  base(p, (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ));

export const SparklesIcon = (p: Props) =>
  base(p, (
    <>
      <path d="M12 3.5 13.6 8 18 9.5 13.6 11 12 15.5 10.4 11 6 9.5 10.4 8 12 3.5Z" />
      <path d="M18.5 15.5 19.2 17.6 21 18.5 19.2 19.4 18.5 21.5 17.8 19.4 16 18.5 17.8 17.6 18.5 15.5Z" />
    </>
  ));

export const ClockIcon = (p: Props) =>
  base(p, (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ));

export const BriefcaseIcon = (p: Props) =>
  base(p, (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2" />
      <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3 12.5h18" />
    </>
  ));

export const SendIcon = (p: Props) =>
  base(p, <path d="M4.5 12 20 4.5 15 20l-3.5-6L4.5 12Z" />);

export const ShieldIcon = (p: Props) =>
  base(p, <path d="M12 3.5 19 6v6c0 4.5-3 7.5-7 8.5-4-1-7-4-7-8.5V6l7-2.5Z" />);

export const FlagIcon = (p: Props) =>
  base(p, <path d="M6 21V4h11l-1.5 4L17 12H6" />);

export const EditIcon = (p: Props) =>
  base(p, <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3ZM14.5 6.5l3 3" />);

export const ArrowLeftIcon = (p: Props) => base(p, <path d="M19 12H5m6-7-7 7 7 7" />);

export const GlobeIcon = (p: Props) =>
  base(p, (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" />
    </>
  ));

export const MenuIcon = (p: Props) => base(p, <path d="M4 7h16M4 12h16M4 17h16" />);
