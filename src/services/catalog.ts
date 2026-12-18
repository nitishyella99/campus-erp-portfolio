import "server-only";
import { officeWorkflows } from "./office-workflows";
export const offices = [
  "campus_admin",
  "placement_admin",
  "registrar",
  "support_admin",
  "admissions_officer",
  "hostel_warden",
  "librarian",
  "transport_officer",
  "hr_officer",
  "facilities_manager",
  "inventory_officer",
  "accreditation_officer",
  "research_officer",
  "alumni_officer",
] as const;
export type Office = (typeof offices)[number];
export const pilotDuties = [
  "implementation_lead",
  "backup_nominee",
  "signatory",
  "dean",
  "finance_head",
  "purchasing",
  "communications",
  "student_services",
  "accountant",
  "cashier",
] as const;
export type PilotDuty = (typeof pilotDuties)[number];
const assignedOffices: Record<string, readonly string[]> = {
  implementation_lead: ["implementation_lead"],
  backup_nominee: ["backup_nominee"],
  signatory: ["signatory"],
  registrar: ["registrar"],
  dean: ["dean"],
  finance_head: ["finance_head"],
  student_services: ["campus_admin", "student_services"],
  cashier: ["cashier"],
  accountant: ["accountant"],
  hr_manager: ["hr_officer"],
  librarian: ["librarian"],
  caseworker: ["support_admin"],
  admissions: ["admissions_officer"],
  warden: ["hostel_warden"],
  transport_officer: ["transport_officer"],
  estates_manager: ["facilities_manager"],
  stores_officer: ["inventory_officer"],
  purchasing: ["purchasing"],
  placement_officer: ["placement_admin"],
  research_officer: ["research_officer"],
  alumni_coordinator: ["alumni_officer"],
  quality_lead: ["accreditation_officer"],
  communications: ["communications"],
};
export function holdsOffice(s: { role: string; branch: string }, duty: string) {
  return (
    s.role === "office" && assignedOffices[s.branch]?.includes(duty) === true
  );
}
export type Access =
  "exam_controller" | Office | PilotDuty | "faculty" | "hod" | "student";
type FieldType =
  "text" | "date" | "number" | "student" | "faculty" | "email" | "time" | "url";
export type Field = [string, string, FieldType?, boolean?];
export type Definition = {
  area: string;
  title: string;
  author: Access;
  fields: Field[];
  steps?: [Access, string][];
  source?: string;
  audience?: Access[];
  release?: string;
};
const name: Field = ["name", "Name"],
  code: Field = ["code", "Reference"],
  capacity: Field = ["capacity", "Capacity", "number"];
const request: Field = ["reason", "Details"];
export const catalog: Record<string, Definition> = {
  ...(process.env.CAMPUS_XYZ_PASSWORDS === "true"
    ? ({
        ...officeWorkflows,
        admissionEnquiry: {
          area: "Admissions",
          title: "Record admission enquiry",
          author: "admissions_officer",
          fields: [
            ["code", "Enquiry ID"],
            ["name", "Applicant"],
            ["email", "Contact email", "email"],
            ["programme", "Requested programme"],
            ["deadline", "Follow-up by", "date"],
          ],
        },
        hostelRepair: {
          area: "Hostel",
          title: "Report hostel maintenance to Estates",
          author: "student",
          fields: [
            ["location", "Block and room"],
            ["problem", "Maintenance issue"],
          ],
          steps: [
            ["hostel_warden", "Refer to Estates"],
            ["facilities_manager", "Complete hostel repair"],
          ],
        },
        enrolApplicant: {
          area: "Admissions",
          title: "Enrol accepted applicant",
          author: "registrar",
          source: "admission",
          audience: ["admissions_officer"],
          fields: [
            ["login", "New student and login ID"],
            ["section", "Section"],
            ["amount", "Admission fee in INR", "number"],
            ["day", "Fee due date", "date"],
          ],
        },
        hostelCharge: {
          area: "Hostel",
          title: "Assess hostel charge",
          author: "hostel_warden",
          source: "accommodation",
          fields: [
            code,
            ["amount", "Amount in INR", "number"],
            ["day", "Payment due", "date"],
            request,
          ],
          steps: [["finance_head", "Post hostel charge"]],
        },
        transportCharge: {
          area: "Transport",
          title: "Assess transport charge",
          author: "transport_officer",
          source: "pass",
          fields: [
            code,
            ["amount", "Amount in INR", "number"],
            ["day", "Payment due", "date"],
            request,
          ],
          steps: [["finance_head", "Post transport charge"]],
        },
        libraryCharge: {
          area: "Library",
          title: "Assess library fine",
          author: "librarian",
          source: "loan",
          fields: [
            code,
            ["amount", "Amount in INR", "number"],
            ["day", "Payment due", "date"],
            request,
          ],
          steps: [["finance_head", "Post library fine"]],
        },
        hostelFeeCheck: {
          area: "Hostel",
          title: "Request allocation fee review",
          author: "hostel_warden",
          source: "accommodation",
          fields: [["reason", "Reason for fee review"]],
          steps: [["finance_head", "Record fee review"]],
        },
        examPeriod: {
          area: "Examination planning",
          title: "Propose end-term exam period",
          author: "exam_controller",
          fields: [
            ["start", "First exam date", "date"],
            ["end", "Last exam date", "date"],
            ["reason", "Reason for suspending regular classes"],
          ],
          steps: [
            ["registrar", "Approve exam period and suspend regular classes"],
          ],
        },
        gradingScale: {
          area: "Examination planning",
          title: "Submit term grading scale",
          author: "exam_controller",
          fields: [
            code,
            [
              "bands",
              "Descending percentage / grade / points (e.g. 90/O/10,80/A+/9,60/B/7,40/C/5)",
            ],
            ["minimumFinal", "Minimum final exam score (end-term marks)"],
          ],
          steps: [["dean", "Approve term grading scale"]],
        },
        marksDeadline: {
          area: "Examination planning",
          title: "Set marks submission date",
          author: "exam_controller",
          fields: [
            ["name", "Course batch"],
            ["deadline", "Marks due", "date"],
          ],
        },
        clearanceFollowUp: {
          area: "Fee approvals",
          title: "Request exam fee verification",
          author: "exam_controller",
          fields: [["student", "Student", "student"]],
          steps: [["finance_head", "Record clearance response"]],
        },
        attendanceFollowUp: {
          area: "Academic review",
          title: "Assign attendance follow-up",
          author: "hod",
          fields: [
            ["student", "Student", "student"],
            ["faculty", "Teaching account", "faculty"],
            ["deadline", "Contact by", "date"],
            request,
          ],
        },
        attendanceContact: {
          area: "Academic review",
          title: "Record attendance contact",
          author: "faculty",
          source: "attendanceFollowUp",
          audience: ["hod"],
          fields: [
            ["day", "Contact date", "date"],
            ["reason", "Outcome and next action"],
          ],
        },
        evidenceRequest: {
          area: "Accreditation",
          title: "Request faculty evidence",
          author: "accreditation_officer",
          fields: [
            code,
            ["criterion", "Criterion"],
            ["faculty", "Evidence owner", "faculty"],
            ["deadline", "Due date", "date"],
          ],
        },
        drillPlan: {
          area: "Recovery",
          title: "Schedule recovery drill",
          author: "implementation_lead",
          audience: ["backup_nominee"],
          fields: [
            code,
            ["name", "Recovery objective"],
            ["deadline", "Drill date", "date"],
            ["contact", "Escalation contact"],
          ],
        },
        launchCheck: {
          area: "Pilot",
          title: "Add launch requirement",
          author: "implementation_lead",
          audience: ["signatory"],
          fields: [
            code,
            ["name", "Required acceptance test"],
            ["deadline", "Due date", "date"],
          ],
        },
        recoveryCover: {
          area: "Recovery",
          title: "Request emergency recovery access",
          author: "backup_nominee",
          fields: [code, ["reason", "Incident and reason for access"]],
          steps: [["signatory", "Authorize one hour of recovery access"]],
        },
        launchDecision: {
          area: "Pilot",
          title: "Record launch decision",
          author: "signatory",
          audience: ["implementation_lead"],
          fields: [
            code,
            ["decision", "Launch decision"],
            ["reason", "Conditions and outstanding issues"],
          ],
        },
        readiness: {
          area: "Pilot",
          title: "Submit launch evidence",
          author: "implementation_lead",
          fields: [
            code,
            ["name", "Acceptance test"],
            ["requirement", "Launch requirement ID"],
            ["evidence", "Evidence and unresolved issues"],
          ],
          steps: [["signatory", "Approve pilot launch"]],
        },
        recoveryTest: {
          area: "Recovery",
          title: "Record recovery exercise",
          author: "backup_nominee",
          fields: [
            code,
            ["name", "Restore test"],
            ["plan", "Drill ID"],
            ["result", "Integrity and recovery evidence"],
          ],
          steps: [["implementation_lead", "Verify recovery evidence"]],
        },
        exceptionRequest: {
          area: "Academic review",
          title: "Request academic exception",
          author: "hod",
          fields: [code, ["name", "Exception"], request],
          steps: [["dean", "Decide academic exception"]],
        },
        appealReview: {
          area: "Academic review",
          title: "Refer a conflicted appeal",
          author: "dean",
          fields: [
            ["code", "Referral ID"],
            ["name", "Original appeal reference"],
            request,
            ["deadline", "Response due", "date", true],
          ],
          steps: [["signatory", "Decide appeal"]],
        },
        smallPurchase: {
          area: "Procurement",
          title: "Request purchase up to INR 10,000",
          author: "faculty",
          fields: [
            code,
            ["name", "Item"],
            ["amount", "Amount in INR", "number"],
          ],
          steps: [
            ["inventory_officer", "Check stock"],
            ["finance_head", "Reserve budget"],
            ["hod", "Approve purchase"],
            ["purchasing", "Place order"],
          ],
        },
        mediumPurchase: {
          area: "Procurement",
          title: "Request purchase from INR 10,001 to 50,000",
          author: "faculty",
          fields: [
            code,
            ["name", "Item"],
            ["amount", "Amount in INR", "number"],
            ["quote1", "First quote"],
            ["quote2", "Second quote"],
          ],
          steps: [
            ["inventory_officer", "Check stock"],
            ["finance_head", "Reserve budget"],
            ["dean", "Approve purchase"],
            ["purchasing", "Place order"],
          ],
        },
        largePurchase: {
          area: "Procurement",
          title: "Request purchase over INR 50,000",
          author: "faculty",
          fields: [
            code,
            ["name", "Item"],
            ["amount", "Amount in INR", "number"],
            ["quote1", "First quote"],
            ["quote2", "Second quote"],
          ],
          steps: [
            ["inventory_officer", "Check stock"],
            ["finance_head", "Reserve budget"],
            ["signatory", "Approve purchase"],
            ["purchasing", "Place order"],
          ],
        },
        purchaseOrder: {
          area: "Procurement",
          title: "Record purchase order",
          author: "purchasing",
          fields: [
            code,
            ["name", "Item"],
            ["vendor", "Vendor code"],
            ["approval", "Approval reference"],
            ["purchase", "Approved purchase request"],
            ["budget", "Budget reference", "text", true],
            ["vendorName", "Vendor name", "text", true],
            ["deadline", "Expected delivery", "date", true],
            ["amount", "Amount in INR", "number"],
          ],
          steps: [["inventory_officer", "Confirm delivery"]],
        },
        campusNotice: {
          area: "Communication",
          title: "Draft university notice",
          author: "communications",
          fields: [
            ["name", "Subject"],
            ["body", "English message"],
            ["audience", "Audience", "text", true],
            ["publishOn", "Publish from", "date", true],
            ["end", "Expiry", "date"],
          ],
          steps: [["registrar", "Publish university notice"]],
          audience: ["student", "faculty", "hod"],
        },
        serviceReview: {
          area: "Student support",
          title: "Refer case for closure",
          author: "support_admin",
          fields: [
            ["code", "Closure referral ID"],
            ["name", "Anonymous case reference"],
            ["deadline", "Follow-up date", "date", true],
            ["resolution", "Resolution category only"],
          ],
          steps: [["student_services", "Close case"]],
        },
        adjustmentRequest: {
          area: "Fee approvals",
          title: "Request fee adjustment",
          author: "accountant",
          fields: [
            code,
            ["student", "Student", "student"],
            ["amount", "Amount in INR", "number"],
            ["direction", "Ledger effect"],
            request,
          ],
          steps: [["finance_head", "Approve adjustment"]],
        },
        largeAdjustment: {
          area: "Fee approvals",
          title: "Request adjustment above INR 10,000",
          author: "accountant",
          fields: [
            code,
            ["student", "Student", "student"],
            ["amount", "Amount in INR", "number"],
            ["direction", "Ledger effect"],
            request,
          ],
          steps: [
            ["finance_head", "Review adjustment"],
            ["signatory", "Countersign adjustment"],
          ],
        },
        ledgerClose: {
          area: "Fee approvals",
          title: "Submit reconciliation report",
          author: "accountant",
          fields: [
            code,
            ["name", "Statement period"],
            ["statement", "Statement total in INR"],
            ["report", "Statement reference"],
            ["exception", "Explanation for any variance", "text", true],
          ],
          steps: [["finance_head", "Release close report"]],
        },
      } satisfies Record<string, Definition>)
    : {}),
  certificate: {
    area: "Registrar",
    title: "Issue bonafide certificate",
    ...(process.env.CAMPUS_XYZ_PASSWORDS === "true"
      ? {
          steps: [["signatory", "Authorize certificate issue"]] as [
            Access,
            string,
          ][],
        }
      : {}),
    author: "registrar",
    source: "document",
    fields: [["evidence", "Authorization and fee clearance reference"]],
  },
  admission: {
    area: "Admissions",
    title: "Record application",
    author: "admissions_officer",
    fields: [
      ["code", "Application ID"],
      ["name", "Applicant"],
      ["email", "Contact email", "email"],
      ["programme", "Requested programme"],
      ["documents", "Document register reference"],
      ...(process.env.CAMPUS_XYZ_PASSWORDS === "true"
        ? [
            ["verified", "Document verification"] as Field,
            ["enquiry", "Enquiry ID if applicable", "text", true] as Field,
          ]
        : []),
    ],
    steps: [
      ["registrar", "Offer admission"],
      ["admissions_officer", "Record acceptance evidence"],
    ],
  },
  matriculation: {
    area: "Admissions",
    title: "Link accepted application",
    author: "registrar",
    source: "admission",
    fields: [
      ["student", "Existing student ID", "student"],
      ["evidence", "Enrolment and fee record reference"],
    ],
  },
  staffProfile: {
    area: "Faculty & HR",
    title: "Record staff appointment",
    author: "hr_officer",
    fields: [
      ["faculty", "Employee", "faculty"],
      ["designation", "Designation"],
      ["start", "Appointment date", "date"],
      ["reference", "Appointment reference"],
    ],
  },
  staffSupport: {
    area: "Faculty & HR",
    title: "Request staff support",
    author: "faculty",
    fields: [["name", "Subject"], request],
    steps: [["support_admin", "Resolve staff request"]],
  },
  staffLeave: {
    area: "Faculty & HR",
    title: "Apply for staff leave",
    author: "faculty",
    fields: [
      ["start", "First day", "date"],
      ["end", "Last day", "date"],
      request,
    ],
    steps:
      process.env.CAMPUS_XYZ_PASSWORDS === "true"
        ? [
            ["hod", "Check balance and coverage"],
            ["hr_officer", "Post leave decision"],
          ]
        : [["hod", "Approve staff leave"]],
  },
  room: {
    area: "Hostel",
    title: "Add hostel room",
    author: "hostel_warden",
    audience: ["student"],
    fields: [["code", "Building and room"], capacity],
  },
  assignRoom: {
    area: "Hostel",
    title: "Assign or change room",
    author: "hostel_warden",
    source: "room",
    fields: [["student", "Student", "student"], request],
  },
  accommodation: {
    area: "Hostel",
    title: "Request room allocation or change",
    author: "student",
    source: "room",
    fields: [
      request,
      ...(process.env.CAMPUS_XYZ_PASSWORDS === "true"
        ? [["waitlist", "Join waitlist if full", "text", true] as Field]
        : []),
    ],
    steps: [["hostel_warden", "Allocate room"]],
    release: "Vacate room",
  },
  outpass: {
    area: "Hostel",
    title: "Request outpass",
    author: "student",
    fields: [
      ["guardian", "Guardian contact", "text", true],
      ["consent", "Consent reference", "text", true],
      ["start", "Departure", "date"],
      ["end", "Return", "date"],
      request,
    ],
    steps: [["hostel_warden", "Approve outpass"]],
    release: "Record return",
  },
  hostelComplaint: {
    area: "Hostel",
    title: "Report hostel problem",
    author: "student",
    fields: [request],
    steps: [["hostel_warden", "Resolve hostel complaint"]],
  },
  copy: {
    area: "Library",
    title: "Catalogue book copy",
    author: "librarian",
    audience: ["student"],
    fields: [
      ["code", "Accession number"],
      ["name", "Book title"],
      ["author", "Author"],
    ],
  },
  loan: {
    area: "Library",
    title: "Request book loan",
    author: "student",
    source: "copy",
    fields: [["end", "Proposed return date", "date"]],
    steps: [["librarian", "Issue book"]],
    release: "Record return",
  },
  bus: {
    area: "Transport",
    title: "Add bus route",
    author: "transport_officer",
    audience: ["student", "faculty"],
    fields: [
      ["code", "Bus ID"],
      ["name", "Route stops in order, separated by commas"],
      capacity,
      ["times", "Pickup times in stop order", "text", true],
      ["service", "Service information", "text", true],
    ],
  },
  pass: {
    area: "Transport",
    title: "Request transport pass",
    author: "student",
    source: "bus",
    fields: [["stop", "Boarding stop"]],
    steps: [["transport_officer", "Issue pass"]],
    release: "Cancel pass",
  },
  drive: {
    area: "Placements",
    title: "Open recruitment drive",
    author: "placement_admin",
    audience: ["student"],
    fields: [
      code,
      ["name", "Company"],
      ["position", "Position"],
      ["eligibility", "Eligibility requirements"],
      ["minimumCgpa", "Minimum verified CGPA (0–10)", "text", true],
      ["maxBacklogs", "Maximum backlogs", "text", true],
      ["branches", "Eligible branches, comma separated", "text", true],
      ["end", "Application deadline", "date"],
    ],
  },
  candidacy: {
    area: "Placements",
    title: "Apply to drive",
    author: "student",
    source: "drive",
    fields: [
      ["resume", "Résumé reference"],
      ["profile", "Qualifications"],
    ],
    steps: [
      ["placement_admin", "Shortlist"],
      ["placement_admin", "Record interview"],
      ["placement_admin", "Record offer"],
    ],
  },
  facility: {
    area: "Facilities",
    title: "Add facility",
    author: "facilities_manager",
    audience: ["faculty", "student", "hod"],
    fields: [
      code,
      name,
      capacity,
      ["attributes", "Equipment and accessibility", "text", true],
    ],
  },
  booking: {
    area: "Facilities",
    title: "Request facility booking",
    author: "student",
    source: "facility",
    fields: [
      ["day", "Booking date", "date"],
      ["from", "Start", "time"],
      ["to", "End", "time"],
      request,
    ],
    steps: [["facilities_manager", "Confirm booking"]],
  },
  repair: {
    area: "Facilities",
    title: "Request maintenance",
    author: "student",
    source: "facility",
    fields: [request],
    steps: [["facilities_manager", "Resolve maintenance"]],
  },
  asset: {
    area: "Inventory",
    title: "Register equipment",
    author: "inventory_officer",
    audience: ["faculty"],
    fields: [
      ["code", "Asset tag"],
      name,
      ["location", "Location"],
      ["order", "Delivered purchase order reference", "text", true],
      ["category", "Category", "text", true],
      ["serial", "Serial number", "text", true],
      ["cost", "Acquisition cost in INR", "number", true],
      ["warranty", "Warranty expiry", "date", true],
      ["life", "Useful life in years", "number", true],
    ],
  },
  checkout: {
    area: "Inventory",
    title: "Request equipment",
    author: "faculty",
    source: "asset",
    fields: [request],
    steps: [["inventory_officer", "Allocate equipment"]],
    release: "Return equipment",
  },
  procurement: {
    area: "Inventory",
    title: "Request procurement",
    author: "faculty",
    fields: [["name", "Item"], ["quantity", "Quantity", "number"], request],
    steps: [
      ["hod", "Recommend procurement"],
      ["inventory_officer", "Authorize procurement"],
    ],
  },
  evidence: {
    area: "Accreditation",
    title: "Submit evidence",
    author: "faculty",
    fields: [
      code,
      ["criterion", "Criterion"],
      ["requestCode", "Requested evidence ID", "text", true],
      ["reference", "Evidence reference"],
      ["description", "Description"],
    ],
    steps: [["accreditation_officer", "Accept evidence"]],
  },
  project: {
    area: "Research",
    title: "Register research project",
    author: "research_officer",
    fields: [
      code,
      name,
      ["faculty", "Principal investigator", "faculty"],
      ["funding", "Funding or grant reference"],
      ["milestone", "Next grant milestone", "text", true],
      ["deadline", "Milestone due", "date", true],
    ],
  },
  publication: {
    area: "Research",
    title: "Record publication",
    author: "research_officer",
    source: "project",
    fields: [
      code,
      ["name", "Publication title"],
      ["url", "Publication URL", "url"],
    ],
  },
  graduate: {
    area: "Alumni",
    title: "Add graduate record",
    author: "alumni_officer",
    fields: [
      ["code", "Alumni identifier"],
      name,
      ["programme", "Award"],
      ["year", "Graduation year"],
      ["career", "Career record"],
      ["employer", "Employer", "text", true],
      ["industry", "Industry", "text", true],
      ["city", "City", "text", true],
      ["mentor", "Mentoring availability", "text", true],
      ["preference", "Contact preference", "text", true],
    ],
  },
  contact: {
    area: "Alumni",
    title: "Record alumni engagement",
    author: "alumni_officer",
    source: "graduate",
    fields: [["day", "Activity date", "date"], request],
  },
  bulletin: {
    area: "Communication",
    title: "Publish department bulletin",
    author: "hod",
    audience: ["student", "faculty"],
    fields: [
      ["name", "Subject"],
      ["body", "Announcement"],
    ],
  },
};
