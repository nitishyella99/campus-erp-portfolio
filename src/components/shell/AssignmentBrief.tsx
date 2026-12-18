import { Download, FileText } from "lucide-react";
import type { assignmentBrief } from "@/services/register";

export function PdfInput({ select }: { select?: (name: string) => void }) {
  const multiple = !select;
  return (
    <label className="block">
      {multiple
        ? "Assignment PDFs (optional)"
        : "Attach PDF, C source, DOCX or ZIP (up to 10 MB)"}
      <input
        className="field w-full"
        type="file"
        name="pdf"
        accept={multiple ? ".pdf,application/pdf" : ".pdf,.c,.docx,.zip"}
        multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.setCustomValidity(
            files.length > 5 ||
              files.some(
                (f) =>
                  !f.size ||
                  !(multiple ? /\.pdf$/i : /\.(pdf|c|zip|docx)$/i).test(f.name),
              ) ||
              files.reduce((n, f) => n + f.size, 0) > 10485760
              ? multiple
                ? "Choose up to 5 PDFs, 10 MB total."
                : "Choose a PDF, C, DOCX or ZIP file up to 10 MB."
              : "",
          );
          select?.(files[0]?.name ?? "");
        }}
      />
      {multiple && (
        <span className="text-xs text-sys-secondary">
          Select up to 5 PDFs, 10 MB total.
        </span>
      )}
    </label>
  );
}

export function AssignmentFields() {
  return (
    <>
      <label className="block">
        Instructions
        <textarea
          name="instructions"
          rows={5}
          maxLength={10000}
          className="field"
          placeholder="Describe the work, what to submit and any formatting requirements."
        />
      </label>
      <PdfInput />
    </>
  );
}

export function AssignmentBrief({
  brief,
}: {
  brief: ReturnType<typeof assignmentBrief>;
}) {
  return (
    <section className="space-y-4 [overflow-wrap:anywhere]">
      <div className="space-y-2">
        <h3 className="font-semibold">Instructions</h3>
        <p className="whitespace-pre-wrap leading-relaxed">
          {brief.instructions || "No additional instructions provided."}
        </p>
      </div>
      {!!brief.materials.length && (
        <div className="space-y-2">
          <h3 className="font-semibold">Assignment materials</h3>
          {brief.materials.map((file) => (
            <div
              key={file.href}
              className="flex items-center gap-3 p-3 rounded-lg border bg-sys-surface"
            >
              <FileText size={18} className="shrink-0 text-sys-secondary" />
              <a
                href={file.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-sys-accent hover:underline"
              >
                {file.name}
              </a>
              <a
                href={file.href + "&download=1"}
                download={file.name}
                aria-label={"Download " + file.name}
                className="btn border bg-sys-panel"
              >
                <Download size={15} />
              </a>
            </div>
          ))}
        </div>
      )}
      {brief.rubric && (
        <div className="space-y-2 border-t pt-4">
          <h3 className="font-semibold">Grading rubric</h3>
          <p className="whitespace-pre-wrap leading-relaxed">{brief.rubric}</p>
        </div>
      )}
    </section>
  );
}
