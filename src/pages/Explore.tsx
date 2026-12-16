import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, FollowButton, NoteList } from "../components/ui";
import { useMe, useSocial } from "../lib/store";

export function ExplorePage() {
  const people = useSocial((s) => s.people);
  const notes = useSocial((s) => s.notes);
  const me = useMe();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const foundPeople = people.filter((p) => p.id !== "me" && (!query || p.name.toLowerCase().includes(query) || p.handle.includes(query) || p.city.toLowerCase().includes(query) || p.role.toLowerCase().includes(query)));
  const foundNotes = notes.filter((n) => !query || n.text.toLowerCase().includes(query)).slice(0, 8);
  return (
    <>
      <div className="page-head"><h1>Explore</h1><p>Find people and notes in the room.</p></div>
      <div style={{ padding: "1rem 1.25rem" }}>
        <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people or notes" aria-label="Search" />
      </div>
      <div style={{ padding: "0 1.25rem 1rem" }}>
        <h2 className="serif" style={{ fontSize: "1.25rem", margin: "0 0 0.75rem" }}>People</h2>
        {foundPeople.map((person) => (
          <div className="person-row" key={person.id}>
            <Link to={`/u/${person.handle}`}><Avatar person={person} /></Link>
            <div className="info">
              <Link to={`/u/${person.handle}`}><strong>{person.name}</strong></Link>
              <span className="tiny muted">@{person.handle} · {person.city}</span>
            </div>
            {me && person.id !== "me" ? <FollowButton id={person.id} /> : null}
          </div>
        ))}
      </div>
      {foundNotes.length > 0 ? (<><div className="page-head"><h1 style={{ fontSize: "1.4rem" }}>Notes</h1></div><NoteList notes={foundNotes} /></>) : null}
    </>
  );
}
