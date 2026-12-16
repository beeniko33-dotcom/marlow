import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Composer } from "../components/Composer";
import { Avatar, NoteList } from "../components/ui";
import { useMe, useSocial } from "../lib/store";

function RoomStrip() {
  const me = useMe();
  const people = useSocial((s) => s.people);
  if (!me) return null;
  const room = people.filter((p) => p.id !== "me" && me.followingIds.includes(p.id));
  if (room.length === 0) return null;
  return (
    <div className="room-strip" aria-label="In the room">
      {room.map((person) => (
        <Link key={person.id} to={`/u/${person.handle}`} className="room-chip">
          <Avatar person={person} /><span>{person.name.split(" ")[0]}</span>
        </Link>
      ))}
    </div>
  );
}

export function HomePage() {
  const me = useMe();
  const notes = useSocial((s) => s.notes);
  const [tab, setTab] = useState<"for-you" | "following">("for-you");
  const following = useMemo(() => {
    if (!me) return [];
    const set = new Set(me.followingIds);
    return notes.filter((n) => set.has(n.authorId) || n.authorId === "me");
  }, [me, notes]);
  return (
    <>
      <div className="page-head"><h1>Notes, not noise.</h1><p>A quiet room for short things worth keeping.</p></div>
      <div className="tabs">
        <button type="button" className={`tab ${tab === "for-you" ? "on" : ""}`} onClick={() => setTab("for-you")}>For you</button>
        <button type="button" className={`tab ${tab === "following" ? "on" : ""}`} onClick={() => setTab("following")}>Following</button>
      </div>
      <RoomStrip /><Composer />
      <NoteList notes={tab === "for-you" ? notes : following} />
    </>
  );
}
