import {
  ArrowUpRight,
  DoorOpen,
  BadgePercent,
  BookOpenCheck,
  Undo2,
  Users,
  CalendarPlus,
  BriefcaseBusiness,
  MessageSquareWarning,
  ConciergeBell,
  FileUp,
  ClipboardCheck,
  BookOpen,
  GraduationCap,
  ReceiptText,
  Library,
  Bus,
  House,
  Wrench,
  FilePlus2,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  join: Users,
  register: CalendarPlus,
  placement: BriefcaseBusiness,
  grievance: MessageSquareWarning,
  service: ConciergeBell,
  submission: FileUp,
  correction: ClipboardCheck,
  enrol: BookOpen,
  registration: GraduationCap,
  waiver: ReceiptText,
  loan: Library,
  pass: Bus,
  accommodation: House,
  repair: Wrench,
  hostelComplaint: MessageSquareWarning,
  outpass: DoorOpen,
  scholarship: GraduationCap,
  refund: Undo2,
  concession: BadgePercent,
  transcript: ReceiptText,
  revaluation: BookOpenCheck,
  booking: CalendarPlus,
  candidacy: BriefcaseBusiness,
};

export function StudentActions<T extends { kind: string; title: string }>({
  forms,
  start,
}: {
  forms: T[];
  start: (form: T) => void;
}) {
  if (!forms.length) return null;
  return (
    <div className="student-actions">
      {forms.map((form) => {
        const Icon = icons[form.kind] ?? FilePlus2;
        return (
          <button
            className="student-action"
            aria-haspopup="dialog"
            key={form.kind}
            onClick={() => start(form)}
          >
            <span className="action-icon">
              <Icon size={18} />
            </span>
            <span>{form.title}</span>
            <ArrowUpRight size={15} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
