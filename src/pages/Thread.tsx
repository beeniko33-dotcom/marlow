import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Avatar, RelativeTime } from "../components/ui";
import { useSocial } from "../lib/store";

export function ThreadPage() {
  const { handle = "" } = useParams();
  const navigate = useNavigate();
  const people = useSocial((s) => s.people);
  const threads = useSocial((s) => s.threads);
  const sendDirect = useSocial((s) => s.sendDirect);
  const markThreadRead = useSocial((s) => s.markThreadRead);
  const person = people.find((p) => p.handle.toLowerCase() === handle.toLowerCase());
  const thread = person ? threads.find((t) => t.withId === person.id) : undefined;
  const [draft, setDraft] = useState("");
  useEffect(() => { if (person) markThreadRead(person.id); }, [person, markThreadRead]);
  if (!person || person.id === "me") {
    return <div className="empty"><h2>No conversation here.</h2><Link to="/messages">Back to messages</Link></div>;
  }
  const messages = thread?.messages ?? [];
  return (
    <div className="thread">
      <div className="thread-head">
        <button type="button" className="tiny muted" onClick={() => navigate(-1)}>Back</button>
        <Link to={`/u/${person.handle}`} style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
          <Avatar person={person} size="sm" />
          <span style={{ minWidth: 0 }}>
            <strong style={{ display: "block" }}>{person.name}</strong>
            <span className="tiny muted">@{person.handle}</span>
          </span>
        </Link>
      </div>
      <div className="bubbles">
        {messages.length === 0 ? <p className="tiny muted">Nothing yet. Say something worth keeping.</p> : messages.map((m) => {
          const mine = m.fromId === "me";
          return (
            <div key={m.id} className={`bubble ${mine ? "mine" : "theirs"}`}>
              <p style={{ margin: 0 }}>{m.text}</p>
              <div className="tiny" style={{ marginTop: 6, opacity: 0.7 }}><RelativeTime ts={m.createdAt} /></div>
            </div>
          );
        })}
      </div>
      <form className="composer-msg" onSubmit={(e) => { e.preventDefault(); sendDirect(person.id, draft); setDraft(""); }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value.slice(0, 480))} placeholder={`Message ${person.name.split(" ")[0]}`} aria-label={`Message ${person.name}`} />
        <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>Send</button>
      </form>
    </div>
  );
}
