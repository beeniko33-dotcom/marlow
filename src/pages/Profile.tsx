import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Avatar, FollowButton, NoteList } from "../components/ui";
import { cleanHandle, useSocial } from "../lib/store";

export function ProfilePage() {
  const { handle = "" } = useParams();
  const navigate = useNavigate();
  const people = useSocial((s) => s.people);
  const notes = useSocial((s) => s.notes);
  const updateMe = useSocial((s) => s.updateMe);
  const reset = useSocial((s) => s.reset);
  const person = people.find((p) => p.handle.toLowerCase() === handle.toLowerCase());
  const [edit, setEdit] = useState(false);
  const [armReset, setArmReset] = useState(false);
  const [form, setForm] = useState({ name: "", handle: "", bio: "", city: "", role: "" });
  if (!person) return <div className="empty"><h2>Person not found.</h2><Link to="/explore">Explore the room</Link></div>;
  const mine = person.id === "me";
  const authored = notes.filter((n) => n.authorId === person.id);
  function openEdit() {
    setForm({ name: person!.name, handle: person!.handle, bio: person!.bio, city: person!.city, role: person!.role });
    setEdit(true);
  }
  function save(e: FormEvent) {
    e.preventDefault();
    const result = updateMe(form);
    if (result.ok) {
      setEdit(false);
      if (result.handle !== handle) navigate(`/u/${result.handle}`, { replace: true });
    }
  }
  return (
    <>
      <div className="profile">
        <button type="button" className="tiny muted" onClick={() => navigate(-1)}>Back</button>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginTop: 12 }}>
          <Avatar person={person} size="lg" />
          {mine ? (
            <button type="button" className="btn btn-ghost" onClick={openEdit}>Edit profile</button>
          ) : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
              <Link to={`/messages/${person.handle}`} className="btn btn-ghost">Message</Link>
              <FollowButton id={person.id} />
            </div>
          )}
        </div>
        <h1>{person.name}</h1>
        <p className="muted" style={{ margin: 0 }}>@{person.handle}</p>
        <p style={{ marginTop: 12 }}>{person.bio}</p>
        <p className={'tiny muted'}>{person.role} · {person.city}</p>
        <div className="stats">
          <div><strong>{authored.length}</strong><span>Notes</span></div>
          <div><strong>{person.followerIds.length}</strong><span>Followers</span></div>
          <div><strong>{person.followingIds.length}</strong><span>Following</span></div>
        </div>
        {mine ? (
          <button type="button" className="tiny muted" style={{ marginTop: 12, textDecoration: "underline" }}
            onClick={() => { if (!armReset) { setArmReset(true); return; } reset(); setArmReset(false); navigate("/u/alex"); }}>
            {armReset ? "Tap again to reset the room" : "Reset the room"}
          </button>
        ) : null}
      </div>
      <NoteList notes={authored} />
      {edit ? (
        <div className="modal-backdrop" role="dialog" aria-modal>
          <form className="modal" onSubmit={save}>
            <h2 className="serif" style={{ margin: 0 }}>Edit profile</h2>
            <label htmlFor="name">Name</label>
            <input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <label htmlFor="handle">Handle</label>
            <input id="handle" value={form.handle} onChange={(e) => setForm({ ...form, handle: cleanHandle(e.target.value) })} />
            <label htmlFor="bio">Bio</label>
            <textarea id="bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            <label htmlFor="role">Role</label>
            <input id="role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
            <label htmlFor="city">City</label>
            <input id="city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEdit(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
