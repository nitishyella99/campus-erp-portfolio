import { useEffect, useRef } from "react";
import type { Session } from "@/config/personas";
import { teams, views, type Team, type Issue } from "@/config/issues";
import { priorities, type Priority } from "@/glyphs";
export function NewIssue({
  session,
  nextId,
  close,
  onCreate,
}: {
  session: Session;
  nextId: number;
  close: () => void;
  onCreate: (i: Issue) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label="New reminder"
      className="m-auto bg-sys-panel text-sys-primary rounded-lg border p-5 w-[460px] shadow-lg"
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const team = data.get("team") as Team;
          onCreate({
            id: "CAM-" + nextId,
            title: String(data.get("title")).trim(),
            detail: String(data.get("detail")),
            team,
            project: views[team],
            estimate: 0,
            cycle: 12,
            status: "Todo",
            priority: data.get("priority") as Priority,
            labels: [],
            assignee: session.displayName,
            date: "Today",
            inbox: false,
          });
        }}
      >
        <h2>New reminder</h2>
        <label>
          Title
          <input name="title" required pattern=".*\S.*" className="field" />
        </label>
        <label>
          Description
          <textarea className="field" name="detail" rows={3} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Team
            <select className="field" name="team">
              {teams.map((t) => (
                <option key={t} value={t}>
                  {views[t]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select className="field" name="priority" defaultValue="Medium">
              {priorities.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex gap-2 justify-end">
          <button className="btn" type="button" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" type="submit">
            Create reminder
          </button>
        </div>
      </form>
    </dialog>
  );
}
