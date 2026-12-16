import { Link } from "react-router-dom";
import { Avatar, RelativeTime } from "../components/ui";
import { personById, useSocial } from "../lib/store";

export function MessagesPage() {
  const threads = useSocial((s) => s.threads);
  const people = useSocial((s) => s.people);
  const ordered = [...threads].sort((a, b) => {
    const lastA = a.messages[a.messages.length - 1]?.createdAt ?? 0;
    const lastB = b.messages[b.messages.length - 1]?.createdAt ?? 0;
    return lastB - lastA;
  });
  return (
    <>
      <div className="page-head"><h1>Messages</h1><p>Short notes, sent to one person.</p></div>
      {ordered.length === 0 ? (
        <div className="empty">
          <h2>No messages yet.</h2>
          <p>Open a profile and say something short.</p>
          <Link to="/explore" className="btn btn-ink" style={{ marginTop: 12 }}>Find people</Link>
        </div>
      ) : ordered.map((thread) => {
        const person = personById(people, thread.withId);
        if (!person) return null;
        const last = thread.messages[thread.messages.length - 1];
        return (
          <Link key={thread.id} to={`/messages/${person.handle}`} className="note" style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <Avatar person={person} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong>{person.name}</strong>
                {last ? <RelativeTime ts={last.createdAt} /> : null}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="tiny muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {last ? (last.fromId === "me" ? `You: ${last.text}` : last.text) : "Say hello"}
                </span>
                {thread.unread > 0 ? <span className="badge" style={{ minWidth: 8, width: 8, height: 8, padding: 0 }} /> : null}
              </div>
            </div>
          </Link>
        );
      })}
    </>
  );
}
