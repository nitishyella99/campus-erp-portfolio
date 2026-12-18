import type { ReactNode, SVGProps } from "react";
import { priorities, type Priority, type Status } from "@/lib/workflow";

type Props = Omit<SVGProps<SVGSVGElement>, "children"> & { size?: 14 | 16 };

// Each drawing has a native viewport. Keep its line weight when displaying it at the other size.
function glyph(geometry: ReactNode, units: 14 | 16 = 14) {
  return function Glyph({ size = units, className = "", ...props }: Props) {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        className={"campus-icon " + className}
        width={size}
        height={size}
        viewBox={"0 0 " + units + " " + units}
        stroke="currentColor"
        fill="none"
        strokeWidth={(1.5 * units) / size}
        strokeLinejoin="round"
        strokeLinecap="round"
        {...props}
      >
        {geometry}
      </svg>
    );
  };
}
const ring = <circle cx="7" cy="7" r="6" />;
const Draft = glyph(
  <circle
    cx="7"
    cy="7"
    r="6"
    pathLength="20"
    strokeDasharray="1 1"
    strokeLinecap="butt"
  />,
);
const Pending = glyph(ring);
const InReview = glyph(
  <>
    {ring}
    <path d="M7 3A4 4 0 0 1 7 11Z" fill="currentColor" stroke="none" />
  </>,
);
const OnHold = glyph(
  <>
    {ring}
    <path d="M4 7H10" />
  </>,
);
const disc = "M7 0A7 7 0 1 1 7 14A7 7 0 1 1 7 0Z";
const Approved = glyph(
  <path
    fillRule="evenodd"
    stroke="none"
    fill="currentColor"
    d={disc + "M2 7L4 6L6 8L10 4L12 5L6 11Z"}
  />,
);
const Rejected = glyph(
  <path
    fillRule="evenodd"
    stroke="none"
    fill="currentColor"
    opacity=".8"
    d={disc + "M3 5L5 3L7 5L9 3L11 5L9 7L11 9L9 11L7 9L5 11L3 9L5 7Z"}
  />,
);
export const Lock = glyph(
  <>
    <rect x="2" y="6" width="10" height="7" rx="2" />
    <path d="M4 6V4a3 3 0 0 1 6 0V6M7 9v1" />
  </>,
);
export const Undo = glyph(<path d="M5 2L1 6L5 10M2 6H8Q13 6 13 12" />);
const states: Record<Status, ReturnType<typeof glyph>> = {
  Draft,
  Pending,
  "In review": InReview,
  "On hold": OnHold,
  Approved,
  Frozen: Lock,
  Rejected,
  Returned: Undo,
};
export function StatusIcon({ status, ...props }: Props & { status: Status }) {
  const Icon = states[status];
  return <Icon {...props} />;
}
export function PriorityBars({
  priority = "High",
  className = "",
}: {
  priority?: Priority;
  className?: string;
}) {
  return (
    <svg
      className={"campus-icon " + className}
      aria-hidden
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
    >
      {[6, 9, 12].map((height, i) => (
        <rect
          key={height}
          x={2 + i * 5}
          y={14 - height}
          width={3}
          height={height}
          rx={1}
          fillOpacity={i <= priorities.indexOf(priority) ? 1 : 0.4}
        />
      ))}
    </svg>
  );
}

export const CampusBuilding = glyph(
  <path d="M1 6L8 2L15 6ZM3 8V12M8 8V12M13 8V12M1 14H15" />,
  16,
);
export const Inbox = glyph(
  <path d="M1 8L3 2H11L13 8V11Q13 12 12 12H2Q1 12 1 11ZM1 8H5L6 10H8L9 8H13" />,
);
export const Academics = glyph(
  <path d="M7 4Q5 2 1 2V11Q5 11 7 13Q9 11 13 11V2Q9 2 7 4V13" />,
);
const sheet = <path d="M2 1H9L12 4V13H2ZM8 1V5H12" />;
export const Exams = glyph(
  <>
    {sheet}
    <path d="M4 8L6 10L10 7" />
  </>,
);
export const Finance = glyph(
  <path d="M2 13V1H12V13L10 11L7 13L4 11ZM5 4H9M5 7H8" />,
);
export const Engagement = glyph(
  <>
    <path d="M8 3H2Q1 3 1 4V11Q1 12 2 12H12Q13 12 13 11V7M1 4L7 9L10 6" />
    <circle cx="12" cy="3" r="2" stroke="none" fill="currentColor" />
  </>,
);
export const Search = glyph(
  <>
    <circle cx="6" cy="6" r="4" />
    <path d="M9 9L13 13" />
  </>,
);
export const Filter = glyph(<path d="M1 3H13M3 7H11M5 11H9" />);
export const Display = glyph(
  <>
    <path d="M1 4H3M7 4H13M1 10H7M11 10H13" />
    <circle cx="5" cy="4" r="2" />
    <circle cx="9" cy="10" r="2" />
  </>,
);
const panel = <rect x="1" y="2" width="12" height="10" rx="2" />;
export const InspectorToggle = glyph(
  <>
    {panel}
    <path d="M9 2V12" />
    <rect className="pane" x="9" y="3" width="3" height="8" stroke="none" />
  </>,
);
export const SidebarToggle = glyph(
  <>
    {panel}
    <path d="M5 2V12" />
  </>,
);
export const ChevronDown = glyph(<path d="M3 5L7 9L11 5" />);
export const ChevronRight = glyph(<path d="M5 3L9 7L5 11" />);
export const Disclosure = glyph(
  <polygon points="6,4 12,8 6,12" stroke="none" fill="currentColor" />,
  16,
);
export const Compose = glyph(
  <path d="M6 2H3Q1 2 1 4V11Q1 13 3 13H10Q12 13 12 11V8M5 9L6 6L11 1L13 3L8 8Z" />,
);
export const Star = glyph(
  <polygon points="7,1 9,5 13,6 10,9 11,13 7,11 3,13 4,9 1,6 5,5" />,
);
export const Moon = glyph(<path d="M6 1A6 6 0 1 0 13 8Q5 10 6 1Z" />);
export const Sun = glyph(
  <>
    <circle cx="7" cy="7" r="3" />
    <path d="M7 1V2M7 12V13M1 7H2M12 7H13M3 3L4 4M10 10L11 11M3 11L4 10M10 4L11 3" />
  </>,
);
export const Keyboard = glyph(
  <>
    <rect x="1" y="3" width="14" height="10" rx="2" />
    <path d="M4 6H12M4 8H12" strokeLinecap="butt" strokeDasharray="1 2" />
    <path d="M6 11H10" />
  </>,
  16,
);
export const Calendar = glyph(
  <>
    <rect x="1" y="3" width="12" height="10" rx="2" />
    <path d="M4 1V4M10 1V4M1 6H13" />
  </>,
);
export const Person = glyph(
  <>
    <circle cx="7" cy="4" r="3" />
    <path d="M2 13C2 7 12 7 12 13" />
  </>,
);
export const Clock = glyph(
  <>
    {ring}
    <path d="M7 3V7L10 9" />
  </>,
);
export const FileText = glyph(
  <>
    {sheet}
    <path d="M5 7H9M5 10H8" />
  </>,
);
export const Clipboard = glyph(
  <>
    <rect x="5" y="1" width="4" height="3" rx="1" />
    <path d="M5 2H2V13H12V2H9M5 7H9M5 10H8" />
  </>,
);
export const GraduationCap = glyph(
  <path d="M1 6L8 2L15 6L8 10ZM4 8V12Q8 15 12 12V8M15 6V11" />,
  16,
);
export const Percent = glyph(
  <>
    <circle cx="4" cy="4" r="2" />
    <circle cx="10" cy="10" r="2" />
    <path d="M2 12L12 2" />
  </>,
);
export const Notes = glyph(<path d="M2 3H12M2 7H10M2 11H8" />);
export const Alert = glyph(<path d="M7 1L13 12H1ZM7 5V7M7 10V10" />);
export const Printer = glyph(
  <path d="M3 10H1V5H13V10H11M4 5V1H10V5M3 8H11V13H3Z" />,
);
export const X = glyph(<path d="M3 3L11 11M3 11L11 3" />);
export const Plus = glyph(<path d="M7 2V12M2 7H12" />);
export const Check = glyph(<path d="M2 7L5 10L12 3" />);
export const CheckAll = glyph(<path d="M1 8L4 11L11 4M8 10L9 11L15 5" />, 16);
export const Enter = glyph(<path d="M12 3V9H2M5 6L2 9L5 12" />);
export const ArrowRight = glyph(<path d="M1 7H13M8 2L13 7L8 12" />);
export const Home = glyph(<path d="M2 7L8 2L14 7V14H10V9H6V14H2Z" />, 16);
export const Bell = glyph(
  <path d="M2 12H14L13 10V7A5 5 0 0 0 3 7V10ZM7 14Q8 15 9 14" />,
  16,
);
export const Briefcase = glyph(
  <path d="M2 4h12q1 0 1 1v8q0 1-1 1H2q-1 0-1-1V5q0-1 1-1Zm3 0V2h6v2M1 7l7 2 7-2M8 8v2" />,
  16,
);
export const Conversation = glyph(
  <path d="M4 2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4 2v-2a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm1 4h6M5 9h3" />,
  16,
);
export const Report = glyph(
  <path d="M2 2v12h12M5 10l3-4 2 2 4-5m-3 0h3v3" />,
  16,
);
