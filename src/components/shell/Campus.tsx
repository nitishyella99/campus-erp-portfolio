"use client";
import { QRCodeSVG } from "qrcode.react";
import { choicesByField } from "@/services/office-workflows";
import { reportCsv } from "@/lib/report-csv";
import { HostelDesk } from "./HostelDesk";
import { RoomAssignment } from "./RoomAssignment";
import { StudentActions } from "@/student/StudentActions";
import { TeachingLoad, AffectedClasses } from "./TeachingLoad";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  ChevronRight,
  Building2,
  Bus,
  Library,
  Megaphone,
  Briefcase,
  Wrench,
  Layers,
} from "lucide-react";
import {
  Grid,
  Heading,
  DetailLines,
  useDemo,
  SectionPicker,
} from "@/student/ui";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { useSubmission } from "./Operations";
import type { CampusData } from "@/services/campus";
import { useSession } from "@/context/SessionContext";
type Form = CampusData["forms"][number];
type RecordItem = CampusData["records"][number];
function href(area: string) {
  return "/campus?area=" + encodeURIComponent(area);
}
export function Campus({ data }: { data: CampusData }) {
  const { session } = useSession();
  const query = useSearchParams();
  const [selected, inspect] = useState<RecordItem>();
  const area = query.get("area") ?? (query.has("action") ? data.areas[0] : "");
  const icons: Record<string, typeof Layers> = {
    Hostel: Building2,
    Transport: Bus,
    Library,
    Communication: Megaphone,
    Placements: Briefcase,
    Facilities: Wrench,
  };
  const options = [
    ["Overview", "/campus"],
    ...data.areas.map((a) => [a, href(a)]),
  ];
  return (
    <>
      {session?.role === "student" && (
        <SectionPicker
          label="Services"
          options={options}
          current={area ? href(area) : "/campus"}
        />
      )}
      <nav
        className="strip service-tabs sticky top-0 z-10 bg-sys-panel flex items-center overflow-x-auto gap-2 px-2 h-[48px] border-b"
        aria-label="University services"
      >
        <Link
          href="/campus"
          className="btn"
          aria-current={!area ? "page" : undefined}
        >
          Overview
        </Link>
        {data.areas.map((a) => (
          <Link
            key={a}
            href={href(a)}
            ref={(el) => {
              if (el && area === a && el.parentElement)
                el.parentElement.scrollLeft = Math.max(0, el.offsetLeft - 32);
            }}
            aria-current={area === a ? "page" : undefined}
            className={
              "btn " + (a === area ? "text-sys-primary" : "text-sys-secondary")
            }
          >
            {a === "Faculty & HR" && session?.role === "faculty"
              ? "Leave & Workload"
              : a}
          </Link>
        ))}
      </nav>
      {!area ? (
        <div className="p-5 space-y-5">
          <Heading title="Campus services" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.areas.map((a) => {
              const rows = data.records.filter((r) => r.area === a),
                Icon = icons[a] ?? Layers;
              const pending = rows.filter(
                (r) => displayStage(r) === "Pending",
              ).length;
              return (
                <section
                  key={a}
                  className="border rounded-xl p-4 space-y-3 min-w-0"
                >
                  <Link
                    href={href(a)}
                    className="flex items-center gap-3 font-semibold hover:text-sys-accent"
                  >
                    <Icon size={18} className="text-sys-accent" />
                    {a}
                    <ChevronRight size={16} className="ml-auto" />
                  </Link>
                  <p className="text-xs text-sys-secondary">
                    {a === "Faculty & HR" &&
                      data.faculty.length > 0 &&
                      data.faculty.length + " staff · "}
                    {rows.length} {rows.length === 1 ? "record" : "records"} ·{" "}
                    {pending} pending
                  </p>
                  {rows
                    .slice(-2)
                    .reverse()
                    .map((r) => (
                      <button
                        key={r.id}
                        onClick={() => inspect(r)}
                        className="flex w-full gap-2 border-t py-2 text-left"
                      >
                        <span className="truncate flex-1">{r.label}</span>
                        <span className="text-xs text-sys-secondary truncate max-w-[45%]">
                          {r.status}
                        </span>
                      </button>
                    ))}
                  {data.forms
                    .filter(
                      (f) => f.area === a && (!f.source || f.targets.length),
                    )
                    .slice(0, 2)
                    .map((f) => (
                      <Link
                        key={f.kind}
                        href={href(a) + "&action=" + encodeURIComponent(f.kind)}
                        className="btn border mr-1 text-sys-accent"
                      >
                        <Plus size={13} />
                        {f.title}
                      </Link>
                    ))}
                </section>
              );
            })}
          </div>
          {selected && (
            <Detail row={selected} close={() => inspect(undefined)} />
          )}
        </div>
      ) : data.areas.includes(area) ? (
        <Area
          key={[
            area,
            session?.activeTerm.id,
            query.get("action"),
            query.get("resident"),
            query.get("record"),
          ].join("/")}
          area={area}
          data={data}
        />
      ) : (
        <p className="p-5" role="alert">
          This service is unavailable for your role. Select another service
          above.
        </p>
      )}
    </>
  );
}
function displayStage(row: RecordItem) {
  return row.progress && !row.progress.complete ? "Pending" : row.stage;
}
function recordDetails(r: RecordItem, rows: RecordItem[], data: CampusData) {
  const v = r.values;
  const related = (kind: string) =>
    rows.filter((x) => x.kind === kind && x.target === r.id);
  const fields = (...values: (string | undefined)[]) =>
    values.filter(Boolean).join(" · ");
  switch (r.kind) {
    case "facility":
      return fields("Room " + v.name, "Capacity " + v.capacity);
    case "bus":
      return fields("Capacity " + v.capacity, v.times, v.service);
    case "graduate":
      return fields(
        "Class of " + v.year,
        v.preference || "Preference unknown",
        "Last engagement " +
          (related("contact")
            .map((x) => x.values.day)
            .sort()
            .at(-1) || "none"),
      );
    case "evidenceRequest":
      return fields(
        v.criterion,
        data.accountLabels[v.faculty] || v.faculty,
        "Due " + v.deadline,
        r.progress?.updated && "Updated " + r.progress.updated,
      );
    case "attendanceFollowUp":
      return fields(v.student, v.faculty, "Contact by " + v.deadline, v.reason);
    case "project":
      return fields(
        data.accountLabels[v.faculty],
        v.funding,
        v.milestone,
        v.deadline,
      );
    case "launchCheck":
    case "drillPlan":
      return fields(
        v.name,
        v.deadline,
        v.contact,
        r.progress?.updated && "Updated " + r.progress.updated,
      );
    case "purchaseOrder":
      return fields(
        v.vendorName || v.vendor,
        rows.find((x) => x.id === r.target && x.kind.endsWith("Purchase"))
          ?.label,
        "₹" + Number(v.amount).toLocaleString("en-IN"),
        v.deadline,
      );
    case "asset":
      return fields(
        v.location,
        v.order && "Order " + v.order,
        related("checkout").find((x) => x.release)?.owner,
      );
    case "admission":
      return fields(
        v.programme,
        "Documents " + v.documents,
        related("matriculation")[0]?.values.student,
      );
    case "drive":
      return fields(
        "Apply by " + v.end,
        v.eligibility,
        !data.forms.some((f) => f.kind === "drive")
          ? undefined
          : related("candidacy").length + " visible applications",
      );
    case "serviceReview":
      return fields(
        v.resolution,
        "Opened " + r.created,
        v.deadline && "Follow up " + v.deadline,
      );
    default:
      return fields(r.owner, ...Object.values(v)).slice(0, 100);
  }
}
function Area({ area, data }: { area: string; data: CampusData }) {
  const { session } = useSession(),
    { records } = useDemo();
  const params = useSearchParams();
  const action = params.get("action");
  const [day, setDay] = useState(data.today);
  const [drive, selectDrive] = useState("");
  const [load, setLoad] = useState("All staff");
  const [query, set] = useState(""),
    [form, start] = useState<Form | undefined>(() =>
      data.forms.find((f) => f.area === area && f.kind === action),
    ),
    [selected, inspect] = useState<RecordItem | undefined>(() =>
      data.records.find(
        (r) => !action && r.area === area && r.id === params.get("record"),
      ),
    ),
    [state, filter] = useState("All states"),
    [page, go] = useState(0);
  const [category, choose] = useState("");
  const [admin, showAdmin] = useState(false);
  const person =
    area === "Faculty & HR" && session?.role === "faculty"
      ? data.faculty.find((p) => p.id === session.userId)
      : undefined;
  const forms = data.forms.filter((f) => f.area === area);
  const unavailable =
    area === "Facilities" &&
    forms.length > 0 &&
    forms.every((f) => f.source && !f.targets.length);
  const due =
    area === "Library" &&
    data.records
      .filter(
        (r) =>
          r.kind === "loan" &&
          r.stage === "Completed" &&
          r.values.end &&
          !r.status.startsWith("Returned"),
      )
      .map((r) => r.values.end)
      .sort()[0];
  const rows = data.records.filter((r) => r.area === area).reverse();
  const matches = (values: string[]) =>
    values.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const list = rows.filter(
    (r) =>
      (!drive || (r.target === drive && r.kind === "candidacy")) &&
      (!category || category === r.kind) &&
      (state === "All states" || displayStage(r) === state) &&
      matches([
        r.label,
        r.title,
        r.owner ?? "",
        r.status,
        ...Object.values(r.values),
      ]),
  );
  const shown = list.slice(page * 20, page * 20 + 20);
  const directory = data.faculty.filter(
    (p) =>
      (load === "All staff" ||
        (load === "Unassigned"
          ? p.courses.length === 0
          : parseInt(p.workload) >= Number(load))) &&
      matches([p.id, p.name, p.designation, ...p.courses]),
  );
  const drawers = (
    <>
      {form && (
        <Create
          form={form}
          data={data}
          close={() => {
            start(undefined);
            if (action) window.history.replaceState(null, "", href(area));
          }}
        />
      )}
      {selected && <Detail row={selected} close={() => inspect(undefined)} />}
    </>
  );
  if (person && session && !admin)
    return (
      <>
        <TeachingLoad
          person={person}
          term={session.activeTerm}
          rows={rows.filter((r) => r.owner === person.id)}
          forms={forms}
          start={start}
          inspect={inspect}
          manage={
            forms.some((f) => f.kind === "staffProfile") ||
            rows.some((r) => r.owner !== person.id) ||
            data.faculty.length > 1
              ? () => showAdmin(true)
              : undefined
          }
        />
        {drawers}
      </>
    );
  return (
    <div className="p-4 sm:p-5 space-y-5">
      {person && (
        <button className="btn border" onClick={() => showAdmin(false)}>
          My leave &amp; workload
        </button>
      )}
      {area === "Hostel" && data.hostel && (
        <HostelDesk
          hostel={data.hostel}
          records={rows}
          inspect={(id) => inspect(rows.find((r) => r.id === id))}
        />
      )}
      <Heading
        title={
          area === "Hostel" && data.hostel
            ? "Rooms & request history"
            : area +
              " · " +
              (session?.role === "office"
                ? session.department
                : session?.branch)
        }
      >
        {(rows.length > 0 ||
          (area === "Faculty & HR" && data.faculty.length > 0)) && (
          <div className="flex flex-wrap gap-2">
            <input
              className="field max-w-52"
              type="search"
              aria-label={"Search " + area}
              placeholder="Search records…"
              value={query}
              onChange={(e) => {
                set(e.target.value);
                go(0);
              }}
            />
            {rows.some((r) => r.request || r.progress) && (
              <select
                aria-label="Workflow status"
                className="btn border bg-sys-panel"
                value={state}
                onChange={(e) => {
                  filter(e.target.value);
                  go(0);
                }}
              >
                {[
                  "All states",
                  "Pending",
                  "Completed",
                  "Rejected",
                  "Withdrawn",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
            <button
              className="btn"
              disabled={
                !drive &&
                load === "All staff" &&
                !query &&
                state === "All states" &&
                !category &&
                page === 0
              }
              onClick={() => {
                set("");
                filter("All states");
                selectDrive("");
                setLoad("All staff");
                choose("");
                go(0);
              }}
            >
              Reset
            </button>
          </div>
        )}
      </Heading>
      {area === "Placements" &&
        session?.role === "office" &&
        rows.some((r) => r.kind === "drive") && (
          <label>
            Applicants by drive
            <select
              className="field max-w-sm"
              value={drive}
              onChange={(e) => {
                selectDrive(e.target.value);
                choose("");
                go(0);
              }}
            >
              <option value="">All drives and applications</option>
              {rows
                .filter((r) => r.kind === "drive")
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} · {r.values.position}
                  </option>
                ))}
            </select>
          </label>
        )}
      {area === "Facilities" && session?.role === "office" && (
        <label>
          Room schedule date
          <input
            className="field max-w-56"
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
      )}
      {session?.role === "office" &&
        rows.length > 0 &&
        !drive &&
        new Set(rows.map((r) => r.kind)).size > 1 && (
          <label>
            Record type
            <select
              className="field max-w-xs"
              value={category}
              onChange={(e) => {
                choose(e.target.value);
                go(0);
              }}
            >
              <option value="">All records</option>
              {Array.from(new Map(rows.map((r) => [r.kind, r.title]))).map(
                ([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ),
              )}
            </select>
          </label>
        )}
      {area === "Faculty & HR" && data.faculty.length > 0 && (
        <section className="space-y-2">
          <h3>Staff and teaching assignments</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="field max-w-52"
              aria-label="Teaching workload"
              value={load}
              onChange={(e) => setLoad(e.target.value)}
            >
              <option>All staff</option>
              <option>Unassigned</option>
              {[5, 10, 15, 20].map((n) => (
                <option value={n} key={n}>
                  {n}+ hours per week
                </option>
              ))}
            </select>
            {forms
              .filter((f) => f.kind === "staffProfile")
              .map((f) => (
                <button
                  key={f.kind}
                  className="btn border"
                  onClick={() => start(f)}
                >
                  {f.title}
                </button>
              ))}
          </div>
          <Grid
            heads={[
              "Employee",
              "ID",
              "Designation",
              "Assigned batches",
              session?.demo
                ? "Teaching time · demo week"
                : "Weekly teaching time",
              "Courses",
            ]}
            rows={directory.map((p) => [
              p.name,
              p.id,
              p.designation,
              p.courses.length,
              p.workload,
              p.courses.join(", ") || "Unassigned",
            ])}
          />
        </section>
      )}
      {area === "Registrar" && (
        <Link
          className="btn text-sys-accent"
          href="/inbox?kind=document&scope=Assigned"
        >
          Review document requests
        </Link>
      )}
      {due && <p>Next return date · {due}</p>}
      {area === "Communication" && records && (
        <p>
          Department messages appear here.{" "}
          <Link className="text-sys-accent" href="/notifications">
            View official announcements
          </Link>
        </p>
      )}
      {area === "Placements" && records && (
        <div className="flex gap-2 flex-wrap">
          {[
            ["", "All"],
            ["drive", "Recruitment drives"],
            ["candidacy", "My applications"],
          ].map(([kind, label]) => (
            <button
              className="btn aria-pressed:bg-sys-active"
              key={kind}
              aria-pressed={kind === category}
              onClick={() => {
                choose(kind);
                go(0);
              }}
            >
              {label} · {rows.filter((r) => !kind || r.kind === kind).length}
            </button>
          ))}
        </div>
      )}
      {records &&
        !rows.length &&
        ["Hostel", "Transport", "Library", "Facilities"].includes(area) && (
          <Link
            className="btn text-sys-accent"
            href="/engagement?tab=work&action=grievance"
          >
            Contact campus support
          </Link>
        )}
      {area === "Hostel" && records && (
        <p>
          Current room · {records.room ?? "No allocation recorded"}{" "}
          <Link className="btn text-sys-accent" href="/finance?tab=hostel">
            Hostel fees
          </Link>
        </p>
      )}
      {area === "Transport" && records && (
        <p>Current pass · {records.transport ?? "No active pass"}</p>
      )}
      {area === "Hostel" && (
        <p className="text-sys-secondary">
          Allocations are for the selected term. A new allocation replaces the
          previous room. Fee changes require separate review by Accounts.
        </p>
      )}
      {area === "Placements" && records && (
        <Link
          className="btn text-sys-accent"
          href="/engagement?tab=work&action=placement"
        >
          Other placement and internship applications
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        {session?.role === "student" && !unavailable && (
          <StudentActions
            forms={forms.filter((f) => !f.source || f.targets.length)}
            start={start}
          />
        )}
        {!unavailable &&
          forms
            .filter(
              (f) => !data.hostel || !["room", "assignRoom"].includes(f.kind),
            )
            .filter((f) => f.kind !== "staffProfile" || !data.faculty.length)
            .map((f) =>
              f.source && !f.targets.length ? (
                <span className="text-xs text-sys-secondary py-2" key={f.kind}>
                  {f.title} ·{" "}
                  {f.kind === "certificate"
                    ? "No sanctioned bonafide requests awaiting issue"
                    : f.kind === "matriculation"
                      ? "No accepted applications awaiting linkage"
                      : f.kind === "publication"
                        ? "Register a project first"
                        : f.kind === "contact"
                          ? "Add a graduate record first"
                          : "No eligible records available"}
                </span>
              ) : session?.role === "student" ? null : (
                <button
                  className="btn text-sys-accent"
                  key={f.kind}
                  onClick={() => start(f)}
                >
                  <Plus size={14} />
                  {f.title}
                </button>
              ),
            )}
      </div>
      {session?.role !== "student" && list.length > 0 && (
        <a
          className="btn border"
          download={area + ".csv"}
          href={reportCsv([
            ["Type", "Record", "State", "Created", "Updated", "Reference"],
            ...list.map((r) => [
              r.title,
              r.label,
              r.status,
              r.created,
              r.updated ?? "",
              r.id,
            ]),
          ])}
        >
          Export {list.length} records
        </a>
      )}
      {rows.length > 0 && (
        <h3 aria-live="polite">
          {list.length} {list.length === 1 ? "record" : "records"} ·{" "}
          {list.filter((x) => displayStage(x) === "Pending").length} pending
        </h3>
      )}
      <Grid
        heads={["Record", "Reference", "State or next step", "Details"]}
        onInspect={(i) => inspect(shown[i])}
        empty={
          rows.length
            ? "No matches. Reset filters to view all records."
            : ((
                {
                  Hostel:
                    "No rooms or accommodation requests are visible for this term.",
                  Transport:
                    "No routes or pass requests are visible for this term.",
                  Library: "No catalogue or loan records are available here.",
                  Placements:
                    "No placement drives or applications are visible for this term.",
                  Facilities:
                    "No facilities are listed for this term. Booking and maintenance need a listed facility.",
                  Inventory:
                    "No assets or stock movements are recorded for this term.",
                  Accreditation:
                    "No evidence has been recorded for this department and term.",
                  Research:
                    "No projects or publications are visible for this term.",
                  Alumni:
                    "No alumni records or activities are visible for this term.",
                  Admissions:
                    "No applications or admission decisions are visible for this term.",
                  "Faculty & HR":
                    "No staff requests or appointment changes for this term.",
                  Communication:
                    "No announcements for this department and term.",
                } as Record<string, string>
              )[area] ?? "No entries for this department and term.")
        }
        rows={shown.map((r) => [
          <button
            key={r.id}
            className="text-sys-accent"
            onClick={() => inspect(r)}
          >
            {r.label}
          </button>,
          r.values.code || r.id.slice(0, 8),
          r.kind === "facility" && session?.role === "office" ? (
            <span key={r.id}>
              {
                rows.filter(
                  (x) =>
                    x.kind === "repair" &&
                    x.target === r.id &&
                    x.stage === "Pending",
                ).length
              }{" "}
              open repairs
              <br />
              {rows
                .filter(
                  (x) =>
                    x.kind === "booking" &&
                    x.target === r.id &&
                    x.stage === "Completed" &&
                    x.values.day === day,
                )
                .map((x) => x.values.from + "–" + x.values.to)
                .join(", ") || "No confirmed bookings listed"}
            </span>
          ) : (
            r.status
          ),
          recordDetails(r, rows, data),
        ])}
      />
      {list.length > 20 && (
        <div className="flex gap-3 items-center">
          <button disabled={!page} className="btn" onClick={() => go(page - 1)}>
            Previous
          </button>
          Page {page + 1} of {Math.ceil(list.length / 20)}
          <button
            className="btn"
            disabled={(page + 1) * 20 >= list.length}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {drawers}
    </div>
  );
}
function Create({
  form,
  data,
  close,
}: {
  form: Form;
  data: CampusData;
  close: () => void;
}) {
  const { send, busy, error, term, owner } = useSubmission();
  const { session } = useSession();
  const recordId = useSearchParams().get("record");
  const [routeId, setRouteId] = useState(recordId ?? "");
  const [expiry, setExpiry] = useState("");
  const [validation, setValidation] = useState("");
  const [lengthError, setLengthError] = useState(false);
  const [range, setRange] = useState({ start: "", end: "" });
  if (form.kind === "assignRoom" && data.hostel)
    return (
      <RoomAssignment
        form={form}
        data={data}
        hostel={data.hostel}
        close={close}
      />
    );
  const affected =
    data.faculty
      .find((a) => a.id + "/" === owner)
      ?.sessions.filter((t) => t.date >= range.start && t.date <= range.end) ??
    [];
  return (
    <InspectorDrawer title={form.title} close={close}>
      <form
        className="space-y-4"
        onInvalidCapture={(e) => {
          const field = e.target as HTMLInputElement;
          setValidation(
            (form.fields.find(([k]) => k === field.name)?.[1] ?? "Selection") +
              " · " +
              field.validationMessage,
          );
        }}
        onInput={() => setValidation("")}
        onChange={
          form.kind === "staffLeave"
            ? (e) => {
                const fields = new FormData(e.currentTarget);
                setRange({
                  start: String(fields.get("start")),
                  end: String(fields.get("end")),
                });
              }
            : undefined
        }
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const fields = Object.fromEntries(
            form.fields.map(([key]) => [key, f.get(key)]),
          );
          if (
            form.area === "Faculty & HR" &&
            typeof fields.reason === "string"
          ) {
            // Campus records store a single line, including any proposed cover.
            const cover = String(f.get("cover") ?? "").trim();
            fields.reason = [
              fields.reason.trim(),
              cover && "Cover arrangements · " + cover,
            ]
              .filter(Boolean)
              .join(" · ")
              .replace(/[\r\n]+/g, " ");
            if (fields.reason.length > 500) {
              setLengthError(true);
              return;
            }
            setLengthError(false);
          }
          void send(
            {
              kind: form.kind,
              target: f.get("target"),
              fields,
              password: f.get("initialPassword"),
            },
            href(form.area),
          );
        }}
      >
        {form.kind === "campusNotice" && (
          <p role="status">
            Visible to the selected audience after registrar approval through{" "}
            {expiry || "the selected expiry date"}.
          </p>
        )}
        {form.kind === "campusNotice" && (
          <label>
            Use a saved template
            <select
              className="field"
              defaultValue=""
              onChange={(e) => {
                const template = data.records.find(
                  (r) => r.id === e.target.value && r.kind === "noticeTemplate",
                );
                const form = e.currentTarget.form;
                if (!template || !form) return;
                for (const key of ["name", "body"]) {
                  const field = form.elements.namedItem(key);
                  if (
                    field instanceof HTMLInputElement ||
                    field instanceof HTMLTextAreaElement
                  )
                    field.value = template.values[key];
                }
              }}
            >
              <option value="">Start blank</option>
              {data.records
                .filter((r) => r.kind === "noticeTemplate")
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
            </select>
          </label>
        )}
        {form.kind === "serviceReview" && (
          <p>
            Use a new referral ID and the existing anonymous case reference.
            Omit personal details.
          </p>
        )}
        {form.kind === "appealReview" && (
          <p>
            Enter a new referral ID and the appeal’s existing reference. The
            signatory will review it independently.
          </p>
        )}
        {form.source && (
          <label>
            {(
              {
                accommodation: "Building and room",
                pass: "Bus route",
                loan: "Book copy",
                checkout: "Asset",
              } as Record<string, string>
            )[form.kind] ?? "Related record"}
            <select
              name="target"
              className="field"
              required
              onChange={(e) => setRouteId(e.target.value)}
              defaultValue={
                form.targets.find((t) => t.id === recordId)?.id ?? ""
              }
            >
              <option disabled value="">
                Select a record
              </option>
              {form.targets.map((t) => (
                <option
                  key={t.id}
                  value={t.id}
                  disabled={
                    t.available !== undefined &&
                    t.available <= 0 &&
                    !form.fields.some(([k]) => k === "waitlist")
                  }
                >
                  {t.label}
                  {t.available !== undefined
                    ? " · " + t.available + " available"
                    : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {form.kind === "enrolApplicant" && (
          <label>
            Initial password
            <input
              type="password"
              name="initialPassword"
              autoComplete="new-password"
              minLength={12}
              maxLength={256}
              className="field"
              required
            />
          </label>
        )}
        {form.fields.map(([key, label, type, optional]) => (
          <label key={key}>
            {key === "reason" && form.kind === "staffLeave"
              ? "Reason for leave"
              : label}
            {optional ? " (optional)" : ""}
            {key === "batch" && session?.role === "student" ? (
              <select className="field" required name="batch" defaultValue="">
                <option value="">Choose a course</option>
                {data.batches.map((b) => (
                  <option value={b.id} key={b.id}>
                    {b.name} · {b.id}
                  </option>
                ))}
              </select>
            ) : Object.hasOwn(choicesByField, key) ? (
              <select
                name={key}
                required={!optional}
                className="field"
                defaultValue=""
              >
                <option value="">Select</option>
                {choicesByField[key].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ) : key === "audience" && form.kind === "campusNotice" ? (
              <select name={key} className="field">
                <option>All</option>
                <option value="student">Students</option>
                <option value="faculty">Faculty</option>
                <option value="hod">Heads of department</option>
              </select>
            ) : key === "stop" && ["pass", "staffPass"].includes(form.kind) ? (
              <select
                key={routeId}
                name={key}
                required
                className="field"
                defaultValue=""
              >
                <option value="">Choose a stop</option>
                {Array.from(
                  new Set(form.targets.find((t) => t.id === routeId)?.stops),
                ).map((stop) => (
                  <option key={stop}>{stop}</option>
                ))}
              </select>
            ) : key === "section" && form.kind === "enrolApplicant" ? (
              <select name={key} required className="field" defaultValue="">
                <option value="">Select section</option>
                {data.sections.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.programme} · {x.name}
                  </option>
                ))}
              </select>
            ) : key === "verified" && form.kind === "admission" ? (
              <input type="checkbox" required name={key} value="Verified" />
            ) : key === "programme" &&
              form.kind === "admission" &&
              data.sections.length ? (
              <select name={key} className="field" required defaultValue="">
                <option value="">Choose a programme</option>
                {Array.from(new Set(data.sections.map((x) => x.programme))).map(
                  (p) => (
                    <option key={p}>{p}</option>
                  ),
                )}
              </select>
            ) : key === "decision" ? (
              <select name={key} className="field" required defaultValue="">
                <option disabled value="">
                  Select decision
                </option>
                <option>No-Go</option>
                <option>Go</option>
              </select>
            ) : key === "direction" ? (
              <select name={key} className="field" required defaultValue="">
                <option disabled value="">
                  Choose effect on fees
                </option>
                <option value="Credit">Credit · reduce fees</option>
                <option value="Debit">Debit · increase fees</option>
              </select>
            ) : key === "vendor" && form.kind === "purchaseOrder" ? (
              <select name={key} required className="field">
                <option>V001</option>
              </select>
            ) : key === "purchase" && form.kind === "purchaseOrder" ? (
              <select name={key} required defaultValue="" className="field">
                <option value="">Select an approved purchase request</option>
                {data.records
                  .filter(
                    (x) =>
                      x.kind.endsWith("Purchase") &&
                      x.stage === "Completed" &&
                      !data.records.some(
                        (o) =>
                          o.kind === "purchaseOrder" &&
                          o.target === x.id &&
                          ["Pending", "Completed"].includes(o.stage),
                      ),
                  )
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.branch} · {x.label} · ₹{x.values.amount}
                    </option>
                  ))}
              </select>
            ) : key === "resolution" && form.kind === "serviceReview" ? (
              <select className="field" name={key} required defaultValue="">
                <option value="">Choose category</option>
                {[
                  "Resolved",
                  "Referred",
                  "Duplicate",
                  "Withdrawn",
                  "Other",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ) : ["requestCode", "plan", "requirement", "order"].includes(
                key,
              ) ? (
              <select name={key} className="field" defaultValue="">
                <option value="">No linked record</option>
                {data.records
                  .filter(
                    (r) =>
                      r.kind ===
                        (
                          {
                            requestCode: "evidenceRequest",
                            plan: "drillPlan",
                            requirement: "launchCheck",
                            order: "purchaseOrder",
                          } as Record<string, string>
                        )[key] && r.stage === "Completed",
                  )
                  .map((r) => (
                    <option key={r.id} value={r.values.code}>
                      {r.label} · {r.values.criterion || r.values.name}
                    </option>
                  ))}
              </select>
            ) : key === "reason" && form.area === "Faculty & HR" ? (
              <textarea
                name={key}
                className="field min-h-24"
                rows={4}
                required
                maxLength={500}
              />
            ) : type === "student" || type === "faculty" ? (
              <select name={key} required className="field" defaultValue="">
                <option disabled value="">
                  Choose an account
                </option>
                {(type === "student"
                  ? data.student
                  : ["staffProfile", "staffRoll", "leaveBalance"].includes(
                        form.kind,
                      )
                    ? data.faculty.map((a) => a.id)
                    : data.instructors
                )
                  .filter(
                    (id) =>
                      type === "student" ||
                      !["evidenceRequest", "attendanceFollowUp"].includes(
                        form.kind,
                      ) ||
                      data.accountLabels[id]?.endsWith("FACULTY"),
                  )
                  .map((id) => (
                    <option key={id} value={id}>
                      {data.accountLabels[id]} · {id}
                    </option>
                  ))}
              </select>
            ) : (
              <input
                className="field"
                name={key}
                required={!optional}
                onChange={
                  form.kind === "campusNotice" && key === "end"
                    ? (e) => setExpiry(e.target.value)
                    : undefined
                }
                maxLength={500}
                type={type ?? "text"}
                min={
                  type === "date"
                    ? form.kind === "staffLeave" && key === "end" && range.start
                      ? range.start
                      : term?.startsOn
                    : type === "number"
                      ? 1
                      : undefined
                }
                max={type === "date" ? term?.endsOn : undefined}
              />
            )}
          </label>
        ))}
        {form.kind === "staffLeave" && range.start && range.end && (
          <div className="rounded border p-3 text-sm" role="status">
            {range.end < range.start ? (
              "Choose an end date on or after the first day."
            ) : (
              <>
                <h3>Affected classes · {affected.length}</h3>
                {affected.length === 0 && (
                  <p className="mt-1 text-sys-secondary">
                    No classes scheduled during these dates.
                  </p>
                )}
                <AffectedClasses sessions={affected} />
                {affected.length > 0 && (
                  <label className="mt-3">
                    Proposed cover arrangements
                    <textarea
                      className="field"
                      name="cover"
                      maxLength={400}
                      placeholder="Substitute or rescheduling plan"
                    />
                    <span className="text-xs">
                      Approval does not reassign classes.
                    </span>
                  </label>
                )}
              </>
            )}
          </div>
        )}
        {session?.demo && (
          <p className="text-xs text-sys-secondary">
            Shared demo. Use synthetic information and references only.
          </p>
        )}
        {validation && (
          <p role="alert" className="text-tone-danger">
            {validation}
          </p>
        )}
        {lengthError && (
          <p role="alert">
            Shorten the reason or cover arrangements. The combined details must
            fit in 500 characters.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Saving…" : form.title}
        </button>
      </form>
    </InspectorDrawer>
  );
}
function Detail({ row, close }: { row: RecordItem; close: () => void }) {
  const { send, busy, error } = useSubmission();
  return (
    <InspectorDrawer
      title={row.kind === "staffLeave" ? "Leave request" : row.label}
      close={close}
    >
      <DetailLines
        items={[
          ...(row.area === "Hostel" && row.owner
            ? [["Student", row.owner] as [string, string]]
            : []),
          ["Reference", row.id],
          ["State", row.status],
          ...row.columns
            .filter(([key]) => row.values[key])
            .map(([key, label]): [string, string] => [label, row.values[key]]),
        ]}
      />
      {row.kind === "certificate" &&
        row.stage === "Completed" &&
        row.printable && (
          <Link className="btn border" href={"/print/certificate/" + row.id}>
            Print certificate
          </Link>
        )}
      {row.kind === "asset" && (
        <div>
          <QRCodeSVG value={row.values.code} size={128} />
          <p>{row.values.code}</p>
          <button
            className="btn border print:hidden"
            onClick={() => window.print()}
          >
            Print asset tag
          </button>
        </div>
      )}
      {row.kind === "resourceLink" &&
        row.values.url?.startsWith("https://") && (
          <a
            href={row.values.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn border"
          >
            Open resource
          </a>
        )}
      {row.reads !== undefined && <p>Marked as read by {row.reads} accounts</p>}
      {row.values.letter && row.kind === "candidacy" && (
        <p>
          Annual pay ₹{row.values.salary} · Offer letter {row.values.letter}
        </p>
      )}
      {(row.manage || row.respond) &&
        (row.manage
          ? ["Extend deadline", "Close record"]
          : ["Accept offer", "Decline offer"]
        ).map((action) => (
          <form
            className="space-y-2"
            key={action}
            onSubmit={(event) => {
              event.preventDefault();
              void send({
                id: row.id,
                revision: row.revision,
                action,
                value: new FormData(event.currentTarget).get("value"),
              });
            }}
          >
            <label>
              {action === "Extend deadline"
                ? "New deadline"
                : action + " · reason or confirmation"}
              <input
                className="field"
                required
                name="value"
                type={action === "Extend deadline" ? "date" : "text"}
              />
            </label>
            <button className="btn border" disabled={busy}>
              {action}
            </button>
          </form>
        ))}
      {(row.manage || row.respond) && error && <p role="alert">{error}</p>}
      {row.progress?.response && (
        <Link
          className="btn border"
          href={"/inbox?id=" + row.progress.response}
        >
          View linked response
        </Link>
      )}
      <Link className="btn text-sys-accent" href={"/inbox?id=" + row.id}>
        View history{row.request ? " and review" : ""}
      </Link>
      {row.release && (
        <form
          className="space-y-3 mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send({
              id: row.id,
              revision: row.revision,
              action: row.release,
              value: new FormData(e.currentTarget).get("note"),
            });
          }}
        >
          <label>
            Reason or return reference
            <input className="field" required name="note" />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="btn primary">
            {row.release}
          </button>
        </form>
      )}
    </InspectorDrawer>
  );
}
