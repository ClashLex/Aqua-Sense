import type { ReactNode, SVGProps } from "react";
import { BauhausAvatar, type BauhausAvatarProps } from "@winkfold/avatars/bauhaus";

export type AquaIconProps = SVGProps<SVGSVGElement>;

export interface AquaBrandIconProps
  extends Omit<BauhausAvatarProps, "name" | "colors" | "shape"> {
  size?: number | string;
}

interface AquaIconBaseProps extends AquaIconProps {
  children: ReactNode;
}

function AquaIconBase({
  children,
  width = 24,
  height = 24,
  viewBox = "0 0 24 24",
  fill = "none",
  stroke = "currentColor",
  strokeWidth = 1.75,
  strokeLinecap = "round",
  strokeLinejoin = "round",
  role,
  "aria-hidden": ariaHidden,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: AquaIconBaseProps) {
  const hasAccessibleName = Boolean(ariaLabel || ariaLabelledBy);

  return (
    <svg
      width={width}
      height={height}
      viewBox={viewBox}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      role={role ?? (hasAccessibleName ? "img" : undefined)}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-hidden={ariaHidden ?? (hasAccessibleName ? undefined : true)}
      {...props}
    >
      {children}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Brand & Navigation                                                         */
/* -------------------------------------------------------------------------- */

/** AquaSense brand mark powered by @winkfold/avatars (bauhaus/drift, ocean palette). */
export function AquaBrandIcon({
  size = 24,
  motion = "hover",
  className,
  ...props
}: AquaBrandIconProps) {
  return (
    <BauhausAvatar
      name="aqua-sense"
      colors="ocean"
      shape="squircle"
      size={size}
      motion={motion}
      className={className}
      {...props}
    />
  );
}

/** Telemetry pulse waveform floating above a calibrated horizon gauge grid. */
export function OverviewIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M5.8 10.5H8.5L10.3 7.1L12.9 13.1L14.6 10.5H18.2" />
      <path d="M5.8 15.8H18.2" strokeOpacity="0.45" />
      <path d="M8 15.8V17.2M12 15.8V17.6M16 15.8V17.2" strokeOpacity="0.65" />
    </AquaIconBase>
  );
}

/** Calibrated trend axis with historical curve and forecast extension dots. */
export function AnalyticsIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M3.5 4.5V19H20.5" />
      <path d="M3.5 9.2H5.4M3.5 14H5.4M9 19V17.3M14 19V17.3" strokeOpacity="0.5" />
      <path d="M6.4 15.2C7.8 15.2 8.6 10.5 10.4 10.5C11.7 10.5 12.1 12.1 13.2 10.6" />
      <circle cx="13.2" cy="10.6" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="15.8" cy="8.5" r="0.9" fill="currentColor" stroke="none" fillOpacity="0.85" />
      <circle cx="18" cy="6.8" r="0.9" fill="currentColor" stroke="none" fillOpacity="0.62" />
      <circle cx="20.1" cy="5.3" r="0.9" fill="currentColor" stroke="none" fillOpacity="0.4" />
    </AquaIconBase>
  );
}

/** Hydro-acoustic alert bell with symmetrical sonar ping arcs and clapper. */
export function AlertsIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M12 3.1V4.8" />
      <path d="M7.3 11.4a4.7 4.7 0 0 1 9.4 0c0 2.9 1 4.5 2.4 5.5H4.9c1.4-1 2.4-2.6 2.4-5.5Z" />
      <path d="M10.1 19.2a2.05 2.05 0 0 0 3.8 0" />
      <path d="M4.3 10.2a8.2 8.2 0 0 1 2.3-4.6" strokeOpacity="0.65" />
      <path d="M19.7 10.2a8.2 8.2 0 0 0-2.3-4.6" strokeOpacity="0.65" />
    </AquaIconBase>
  );
}

/** Telemetry dialogue aperture framing a continuous wave-node signal. */
export function AssistantIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M6.8 17.2H6.4a3.2 3.2 0 0 1-3.2-3.2V7.4a3.2 3.2 0 0 1 3.2-3.2h11.2a3.2 3.2 0 0 1 3.2 3.2V14a3.2 3.2 0 0 1-3.2 3.2h-7.1L6.8 20.3Z" />
      <path d="M7.3 10.7h1.2c.9 0 1.2-2.7 2.3-2.7s1.3 5.4 2.4 5.4 1.4-2.7 2.3-2.7h1.2" />
      <circle cx="7.1" cy="10.7" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16.9" cy="10.7" r="0.9" fill="currentColor" stroke="none" />
    </AquaIconBase>
  );
}

/** Structured technical folio with spine crease and parallel spec lines. */
export function GuideIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M3.5 5.2a1 1 0 0 1 1.1-1l5.8.8A1.8 1.8 0 0 1 12 6.8v12.6l-7.6-1.3a1.1 1.1 0 0 1-.9-1.1Z" />
      <path d="M20.5 5.2a1 1 0 0 0-1.1-1l-5.8.8A1.8 1.8 0 0 0 12 6.8v12.6l7.6-1.3a1.1 1.1 0 0 0 .9-1.1Z" />
      <path d="M6.2 8.9l3.3.4M6.2 12.2l3.3.4M6.2 15.1l2 .25" strokeOpacity="0.7" />
      <path d="M17.8 8.9l-3.3.4M17.8 12.2l-3.3.4M17.8 15.1l-2 .25" strokeOpacity="0.7" />
    </AquaIconBase>
  );
}

/* -------------------------------------------------------------------------- */
/* Theme & Controls                                                           */
/* -------------------------------------------------------------------------- */

/** Optical sun reticle with eight calibrated cardinal and diagonal rays. */
export function SunIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <circle cx="12" cy="12" r="4.1" />
      <path d="M12 2.2V4.6M12 19.4V21.8M2.2 12H4.6M19.4 12H21.8" />
      <path d="M6.9 6.9L5.4 5.4M17.1 6.9L18.6 5.4M6.9 17.1L5.4 18.6M17.1 17.1L18.6 18.6" />
    </AquaIconBase>
  );
}

/** True dual-arc geometric crescent with subtle orthogonal star-point. */
export function MoonIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M13.6 4.8A8 8 0 1 0 19.2 14.6A6.2 6.2 0 0 1 13.6 4.8Z" />
      <path d="M18.8 3.8V7.0M17.2 5.4H20.4" />
    </AquaIconBase>
  );
}

/** Clean precision diagonal close mark. */
export function CloseIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M6.8 6.8L17.2 17.2M17.2 6.8L6.8 17.2" />
    </AquaIconBase>
  );
}

/** Horizontal instrument key emblem with recessed bow aperture and notched bit. */
export function KeyIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <circle cx="7.8" cy="12" r="4.2" />
      <circle cx="7.8" cy="12" r="1.05" fill="currentColor" stroke="none" />
      <path d="M12 12H20.5" />
      <path d="M16.4 12V15.4M19.6 12V14.3" />
    </AquaIconBase>
  );
}

/** Minimal tapered receptacle with flush lid bar and calibrated inner flutes. */
export function TrashIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M4.2 7.8H19.8" />
      <path d="M9.2 7.8V5.6A1.6 1.6 0 0 1 10.8 4H13.2A1.6 1.6 0 0 1 14.8 5.6V7.8" />
      <path d="M6.2 7.8L7 18.4A2 2 0 0 0 9 20.2H15A2 2 0 0 0 17 18.4L17.8 7.8" />
      <path d="M10.2 11.4V16.4M13.8 11.4V16.4" strokeOpacity="0.7" />
    </AquaIconBase>
  );
}

/** Rounded-square stop control with subtle tinted interior fill. */
export function StopIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <rect
        x="6.2"
        y="6.2"
        width="11.6"
        height="11.6"
        rx="2.8"
        fill="currentColor"
        fillOpacity="0.18"
      />
    </AquaIconBase>
  );
}

/** Crisp upward precision send arrow. */
export function SendUpIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M12 18.8V5.4" />
      <path d="M6.6 10.8L12 5.2L17.4 10.8" />
    </AquaIconBase>
  );
}

/** Dual-segment hydro-rotor arc spinner centered for smooth animate-spin rotation. */
export function SpinnerIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <circle cx="12" cy="12" r="8.2" strokeOpacity="0.2" />
      <path d="M12 3.8A8.2 8.2 0 0 1 19.92 14.12" />
      <path d="M9.88 19.92A8.2 8.2 0 0 1 4.08 14.12" strokeOpacity="0.55" />
    </AquaIconBase>
  );
}

/** Precision warning ring enclosing a calibrated exclamation mark. */
export function AlertCircleIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.4V12.3" />
      <circle cx="12" cy="16.2" r="1" fill="currentColor" stroke="none" />
    </AquaIconBase>
  );
}

/* -------------------------------------------------------------------------- */
/* Table, Sorting & Actions                                                   */
/* -------------------------------------------------------------------------- */

/** Opposed precision chevron pair indicating neutral sortable column state. */
export function SortNeutralIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M8.2 9.8L12 5.9L15.8 9.8" />
      <path d="M8.2 14.2L12 18.1L15.8 14.2" />
    </AquaIconBase>
  );
}

/** Upward precision arrow for ascending sort order. */
export function SortAscIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M12 18.4V5.8" />
      <path d="M7.3 10.6L12 5.8L16.7 10.6" />
    </AquaIconBase>
  );
}

/** Downward precision arrow for descending sort order. */
export function SortDescIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M12 5.6V18.2" />
      <path d="M7.3 13.4L12 18.2L16.7 13.4" />
    </AquaIconBase>
  );
}

/** Crisp single verification check mark. */
export function CheckIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M5.4 12.6L9.9 17.1L18.8 7.6" />
    </AquaIconBase>
  );
}

/** Synchronized double check mark for batch acknowledgement or read status. */
export function CheckAllIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M3.4 12.8L7.5 16.9L15.4 8.2" />
      <path d="M11.4 15.6L12.7 16.9L20.6 8.2" />
    </AquaIconBase>
  );
}

/** Crisp downward chevron indicator. */
export function ChevronDownIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M6.6 9.4L12 14.8L17.4 9.4" />
    </AquaIconBase>
  );
}

/** Crisp upward chevron indicator. */
export function ChevronUpIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M6.6 14.6L12 9.2L17.4 14.6" />
    </AquaIconBase>
  );
}

/* -------------------------------------------------------------------------- */
/* Water Quality Domain Telemetry                                             */
/* -------------------------------------------------------------------------- */

/** Glass pH immersion electrode with meniscus curve and neutral calibration ticks. */
export function PhIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M5.2 4H13" />
      <path d="M6.2 4V15.3a2.9 2.9 0 0 0 5.8 0V4" />
      <path d="M6.3 12.2c1.5-1.15 4.1 1.15 5.6 0" />
      <path d="M9.1 18.2V20.2" />
      <path d="M15.4 7.2H17.8M15.4 11.2H18.9M15.4 15.2H17.8" strokeOpacity="0.7" />
    </AquaIconBase>
  );
}

/** Nephelometric water strata waves interrupted by suspended silt particulates. */
export function TurbidityIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M3.5 7.2c2.7-1.5 5.3-1.5 8.5 0s5.8 1.5 8.5 0" />
      <path d="M3.5 12H7.1M16.9 12H20.5" strokeOpacity="0.6" />
      <circle cx="10" cy="12.9" r="0.95" fill="currentColor" stroke="none" />
      <circle cx="12.1" cy="10.9" r="0.95" fill="currentColor" stroke="none" />
      <circle cx="14.1" cy="12.9" r="0.95" fill="currentColor" stroke="none" />
      <path d="M3.5 16.8c2.7-1.5 5.3-1.5 8.5 0s5.8 1.5 8.5 0" />
    </AquaIconBase>
  );
}

/** Precision hydro thermometer with calibrated column and reference ticks. */
export function TemperatureIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M8.2 14V5.4a2 2 0 1 1 4 0V14a3.6 3.6 0 1 1-4 0Z" />
      <circle cx="10.2" cy="17" r="1.25" fill="currentColor" stroke="none" />
      <path d="M10.2 9.4V15.8" />
      <path d="M15.6 6.8H18.2M15.6 10.2H19.2M15.6 13.6H18.2" strokeOpacity="0.7" />
    </AquaIconBase>
  );
}

/** Rising dissolved-oxygen bubble triad with primary meniscus glint. */
export function OxygenIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <circle cx="8.9" cy="15.1" r="4.6" />
      <path d="M6.9 13.7a2.6 2.6 0 0 1 2.1-1.6" strokeOpacity="0.65" />
      <circle cx="16.7" cy="7.6" r="2.9" />
      <circle cx="17.8" cy="15.8" r="1.5" />
    </AquaIconBase>
  );
}

/** Aqueous cuvette holding dissolved crystalline mineral lattice and ion nodes. */
export function TdsIcon(props: AquaIconProps) {
  return (
    <AquaIconBase {...props}>
      <path d="M5 5.6V16a3.6 3.6 0 0 0 3.6 3.6h6.8A3.6 3.6 0 0 0 19 16V5.6" />
      <path d="M5 9.2c2.6-1.4 4.8-1.4 7 0s4.4 1.4 7 0" />
      <path d="M12 12.2L14.3 14.5L12 16.8L9.7 14.5Z" />
      <circle cx="7.4" cy="12.7" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="16.6" cy="16" r="0.8" fill="currentColor" stroke="none" />
    </AquaIconBase>
  );
}
