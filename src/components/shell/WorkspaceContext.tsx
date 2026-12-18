import { createContext, useContext } from "react";
import type { Command } from "./CommandMenu";
import type { Changes, Issue } from "@/config/issues";
export type IssueState = { created: Issue[]; changes: Changes };
export const WorkspaceContext = createContext<{
  open: boolean;
  close: () => void;
  commands: Command[];
  state: IssueState;
  update: React.Dispatch<React.SetStateAction<IssueState>>;
} | null>(null);
export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw Error("Missing workspace");
  return context;
}
