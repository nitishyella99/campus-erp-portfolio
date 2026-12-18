import type { UserRole } from "@/types/roles";
import type { Term } from "@/types/academics";
import { terms } from "@/student/data";
export const academicTerms: Term[] = [
  {
    id: "term-demo",
    name: terms[0],
    startsOn: "2026-07-01",
    endsOn: "2026-12-31",
  },
  {
    id: "term-spring",
    name: terms[1],
    startsOn: "2026-01-01",
    endsOn: "2026-06-30",
  },
];
export interface Session {
  userId: string;
  displayName: string;
  role: UserRole;
  teachingAsHod?: true;
  department: string;
  branch: string;
  semester: number;
  activeTerm: Term;
  demo?: boolean;
  terms?: Term[];
}
export const sessionKey = "campus_session";
