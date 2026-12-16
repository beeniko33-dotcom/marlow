import { NoteList } from "../components/ui";
import { useSocial } from "../lib/store";

export function SavedPage() {
  const notes = useSocial((s) => s.notes);
  const saved = notes.filter((n) => n.savedBy.includes("me"));
  return (
    <>
      <div className="page-head"><h1>Saved</h1><p>Notes you marked to keep.</p></div>
      <NoteList notes={saved} />
    </>
  );
}
