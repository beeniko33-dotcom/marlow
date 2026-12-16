import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Avatar, RelativeTime } from "../components/ui";
import { alertSentence, personById, useSocial } from "../lib/store";

export function AlertsPage() {
  const alerts = useSocial((s) => s.alerts);
  const people = useSocial((s) => s.people);
  const markAlertsRead = useSocial((s) => s.markAlertsRead);
  useEffect(() => { markAlertsRead(); }, [markAlertsRead]);
  const ordered = [...alerts].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <>
      <div className="page-head"><h1>Alerts</h1><p>Likes, replies, follows, and reposts.</p></div>
      {ordered.length === 0 ? (
        <div className="empty"><h2>Quiet for now.</h2><p>When the room responds, it will show here.</p></div>
      ) : ordered.map((alert) => {
        const actor = personById(people, alert.actorId);
        if (!actor) return null;
        return (
          <div className="note" key={alert.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <Link to={`/u/${actor.handle}`}><Avatar person={actor} /></Link>
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ margin: 0 }}>{alertSentence(alert.kind, actor.name)}</p>
              <RelativeTime ts={alert.createdAt} />
            </div>
            {!alert.read ? <span className="badge">new</span> : null}
          </div>
        );
      })}
    </>
  );
}
