import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Tone = "ink" | "copper" | "paper";
export type Person = {
  id: string; name: string; handle: string; bio: string; role: string; city: string;
  monogram: string; tone: Tone; followerIds: string[]; followingIds: string[];
};
export type Plate = { kicker: string; line: string; place: string; tone: Tone };
export type Comment = { id: string; authorId: string; text: string; createdAt: number };
export type Note = {
  id: string; authorId: string; text: string; createdAt: number; image?: string; plate?: Plate;
  likedBy: string[]; repostedBy: string[]; savedBy: string[]; comments: Comment[];
};
export type AlertKind = "like" | "reply" | "follow" | "repost";
export type RoomAlert = { id: string; actorId: string; kind: AlertKind; noteId?: string; createdAt: number; read: boolean };
export type DirectMessage = { id: string; fromId: string; text: string; createdAt: number };
export type Thread = { id: string; withId: string; unread: number; messages: DirectMessage[] };
type ProfilePatch = { name: string; handle: string; bio: string; city: string; role: string };
type SocialState = {
  people: Person[]; notes: Note[]; alerts: RoomAlert[]; threads: Thread[];
  publish: (text: string, image?: string) => void;
  toggleLike: (noteId: string) => void; toggleRepost: (noteId: string) => void;
  toggleSave: (noteId: string) => void; addComment: (noteId: string, text: string) => void;
  removeNote: (noteId: string) => void; toggleFollow: (id: string) => void;
  updateMe: (patch: ProfilePatch) => { ok: boolean; handle: string };
  markAlertsRead: () => void; sendDirect: (withId: string, text: string) => void;
  markThreadRead: (withId: string) => void; reset: () => void;
};

const at = (iso: string) => new Date(iso).getTime();
const edges: [string, string][] = [
  ["me","amina"],["me","jules"],["me","hana"],["amina","idris"],["amina","hana"],["amina","mateo"],
  ["jules","amina"],["jules","sable"],["jules","noor"],["mateo","jules"],["mateo","idris"],
  ["idris","amina"],["noor","hana"],["noor","sable"],["hana","noor"],["sable","jules"],
];
const basePeople: Omit<Person,"followerIds"|"followingIds">[] = [
  {id:"me",name:"Alex Hart",handle:"alex",bio:"Collecting quiet sentences. Lagos days, paper evenings.",role:"Editor",city:"Lagos",monogram:"AH",tone:"ink"},
  {id:"amina",name:"Amina Okonkwo",handle:"amina",bio:"Clay, fire, and the patience between them.",role:"Ceramicist",city:"Lagos",monogram:"AO",tone:"copper"},
  {id:"jules",name:"Jules Pembroke",handle:"jules",bio:"Writes late. Arrives later. Keeps the draft.",role:"Essayist",city:"Lisbon",monogram:"JP",tone:"paper"},
  {id:"mateo",name:"Mateo Ruiz",handle:"mateo",bio:"Night markets and the steam above them.",role:"Photographer",city:"Mexico City",monogram:"MR",tone:"ink"},
  {id:"idris",name:"Idris Bello",handle:"idris",bio:"Tomatoes first. Everything else is garnish.",role:"Cook",city:"Accra",monogram:"IB",tone:"copper"},
  {id:"noor",name:"Noor El-Sayed",handle:"noor",bio:"Courtyards, olive trees, long shadows.",role:"Architect",city:"Cairo",monogram:"NE",tone:"paper"},
  {id:"hana",name:"Hana Sato",handle:"hana",bio:"Rain on stone. Studio doors half open.",role:"Designer",city:"Kyoto",monogram:"HS",tone:"ink"},
  {id:"sable",name:"Sable Quinn",handle:"sable",bio:"Margins, footnotes, and the line between.",role:"Publisher",city:"Brooklyn",monogram:"SQ",tone:"copper"},
];
function buildPeople(): Person[] {
  const people = basePeople.map((p) => ({ ...p, followerIds: [] as string[], followingIds: [] as string[] }));
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  for (const [a, b] of edges) { byId[a]?.followingIds.push(b); byId[b]?.followerIds.push(a); }
  return people;
}
const seedNotes: Note[] = [
  {id:"n-kiln",authorId:"amina",text:"Second firing held. One hairline crack from the rim to the foot — it looks intentional now, which is the best kind of accident.",createdAt:at("2026-12-15T06:10:00.000Z"),plate:{kicker:"Studio note",line:"The crack became the composition.",place:"Yaba kiln",tone:"copper"},likedBy:["me","idris","hana"],repostedBy:[],savedBy:["me"],comments:[{id:"c1",authorId:"idris",text:"Bring one to the table next week.",createdAt:at("2026-12-15T07:00:00.000Z")}]},
  {id:"n-cafe",authorId:"jules",text:"A sentence that arrives late is still a sentence. Stop apologizing for the draft and let it sit.",createdAt:at("2026-12-15T05:20:00.000Z"),plate:{kicker:"Field note",line:"Arrive late. Keep the line.",place:"Cais do Sodré",tone:"paper"},likedBy:["me","sable","noor"],repostedBy:["me"],savedBy:[],comments:[]},
  {id:"n-market",authorId:"mateo",text:"Lantern light on wet wood. Nobody was posing. That is the whole job.",createdAt:at("2026-12-14T22:40:00.000Z"),plate:{kicker:"Night roll",line:"Steam above the stalls.",place:"Mercado de la Merced",tone:"ink"},likedBy:["amina","jules"],repostedBy:[],savedBy:["me"],comments:[]},
  {id:"n-tray",authorId:"idris",text:"Heirloom tomatoes, salt, basil, nothing clever. If the fruit is right, the plate is already finished.",createdAt:at("2026-12-14T18:05:00.000Z"),plate:{kicker:"Kitchen",line:"Do less. Taste more.",place:"Osu garden",tone:"copper"},likedBy:["me","amina"],repostedBy:["amina"],savedBy:[],comments:[]},
  {id:"n-court",authorId:"noor",text:"One olive tree in a plaster court is enough architecture for an afternoon.",createdAt:at("2026-12-14T12:30:00.000Z"),plate:{kicker:"Site visit",line:"Shadow as structure.",place:"Zamalek",tone:"paper"},likedBy:["hana","sable"],repostedBy:[],savedBy:[],comments:[]},
  {id:"n-walk",authorId:"hana",text:"Rain on the path behind the studio. Left the door open a hand-width. The room smelled like paper and wet stone.",createdAt:at("2026-12-13T16:15:00.000Z"),plate:{kicker:"Kyoto",line:"Leave the door a little open.",place:"Studio walk",tone:"ink"},likedBy:["me","noor","jules"],repostedBy:[],savedBy:["me"],comments:[]},
  {id:"n-open",authorId:"me",text:"Opening this room for short notes that are worth keeping. No noise, no scoreboard.",createdAt:at("2026-12-13T10:00:00.000Z"),likedBy:["amina","jules","mateo"],repostedBy:["mateo"],savedBy:[],comments:[{id:"c2",authorId:"jules",text:"Finally somewhere quiet.",createdAt:at("2026-12-13T18:10:00.000Z")}]},
];
const seedAlerts: RoomAlert[] = [
  {id:"a1",actorId:"amina",kind:"like",noteId:"n-open",createdAt:at("2026-12-15T06:30:00.000Z"),read:false},
  {id:"a2",actorId:"jules",kind:"reply",noteId:"n-open",createdAt:at("2026-12-13T18:10:00.000Z"),read:false},
  {id:"a3",actorId:"idris",kind:"follow",createdAt:at("2026-12-14T19:00:00.000Z"),read:false},
  {id:"a4",actorId:"mateo",kind:"repost",noteId:"n-open",createdAt:at("2026-12-14T11:00:00.000Z"),read:true},
];
const seedThreads: Thread[] = [
  {id:"t-amina",withId:"amina",unread:1,messages:[{id:"m1",fromId:"amina",text:"The crack held through a second firing. If you are ever in Lagos, the studio door is the blue one.",createdAt:at("2026-12-15T05:40:00.000Z")}]},
  {id:"t-jules",withId:"jules",unread:0,messages:[{id:"m2",fromId:"jules",text:"I tried the late sentence in a draft. It sat down. Then it apologized anyway.",createdAt:at("2026-12-15T04:10:00.000Z")},{id:"m3",fromId:"me",text:"Leave the apology out. It was doing all the talking.",createdAt:at("2026-12-15T04:22:00.000Z")}]},
];
function fresh() {
  return { people: buildPeople(), notes: structuredClone(seedNotes), alerts: structuredClone(seedAlerts), threads: structuredClone(seedThreads) };
}
function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "Y";
}
export function cleanHandle(value: string) { return value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 16); }
function toggleId(list: string[], id: string, on: boolean) {
  if (on) return list.filter((item) => item !== id);
  return list.includes(id) ? list : [...list, id];
}
export function shortTime(ts: number, now = Date.now()) {
  const minutes = Math.floor(Math.max(0, now - ts) / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
export function alertSentence(kind: AlertKind, name: string) {
  switch (kind) {
    case "like": return `${name} liked your note`;
    case "reply": return `${name} replied to your note`;
    case "follow": return `${name} followed you`;
    case "repost": return `${name} reposted your note`;
  }
}
export const useSocial = create<SocialState>()(
  persist(
    (set, get) => ({
      ...fresh(),
      publish: (text, image) => {
        const body = text.trim().slice(0, 480);
        const photo = image?.startsWith("data:image/") ? image : undefined;
        if (!body && !photo) return;
        set((state) => ({ notes: [{ id: uid(), authorId: "me", text: body, createdAt: Date.now(), image: photo, likedBy: [], repostedBy: [], savedBy: [], comments: [] }, ...state.notes] }));
      },
      toggleLike: (noteId) => set((state) => ({ notes: state.notes.map((note) => note.id === noteId ? { ...note, likedBy: toggleId(note.likedBy, "me", note.likedBy.includes("me")) } : note) })),
      toggleRepost: (noteId) => set((state) => ({ notes: state.notes.map((note) => note.id === noteId ? { ...note, repostedBy: toggleId(note.repostedBy, "me", note.repostedBy.includes("me")) } : note) })),
      toggleSave: (noteId) => set((state) => ({ notes: state.notes.map((note) => note.id === noteId ? { ...note, savedBy: toggleId(note.savedBy, "me", note.savedBy.includes("me")) } : note) })),
      addComment: (noteId, text) => {
        const body = text.trim().slice(0, 240);
        if (!body) return;
        const comment: Comment = { id: uid(), authorId: "me", text: body, createdAt: Date.now() };
        set((state) => ({ notes: state.notes.map((note) => note.id === noteId ? { ...note, comments: [...note.comments, comment] } : note) }));
      },
      removeNote: (noteId) => set((state) => ({ notes: state.notes.filter((note) => !(note.id === noteId && note.authorId === "me")) })),
      toggleFollow: (id) => set((state) => {
        if (id === "me") return state;
        const me = state.people.find((person) => person.id === "me");
        if (!me) return state;
        const on = me.followingIds.includes(id);
        return { people: state.people.map((person) => {
          if (person.id === "me") return { ...person, followingIds: toggleId(person.followingIds, id, on) };
          if (person.id === id) return { ...person, followerIds: toggleId(person.followerIds, "me", on) };
          return person;
        }) };
      }),
      updateMe: (patch) => {
        const handle = cleanHandle(patch.handle);
        const taken = get().people.some((person) => person.id !== "me" && person.handle === handle);
        if (!handle || taken) { const current = get().people.find((person) => person.id === "me"); return { ok: false, handle: current?.handle ?? "alex" }; }
        const name = patch.name.trim().slice(0, 40);
        set((state) => ({ people: state.people.map((person) => person.id === "me" ? { ...person, name: name || person.name, handle, bio: patch.bio.trim().slice(0, 160), city: patch.city.trim().slice(0, 32), role: patch.role.trim().slice(0, 40), monogram: initials(name || person.name) } : person) }));
        return { ok: true, handle };
      },
      markAlertsRead: () => set((state) => ({ alerts: state.alerts.map((alert) => (alert.read ? alert : { ...alert, read: true })) })),
      sendDirect: (withId, text) => {
        const body = text.trim().slice(0, 480);
        if (!body || withId === "me") return;
        const message: DirectMessage = { id: uid(), fromId: "me", text: body, createdAt: Date.now() };
        set((state) => {
          const existing = state.threads.find((thread) => thread.withId === withId);
          if (!existing) return { threads: [{ id: uid(), withId, unread: 0, messages: [message] }, ...state.threads] };
          return { threads: state.threads.map((thread) => thread.withId === withId ? { ...thread, unread: 0, messages: [...thread.messages, message] } : thread) };
        });
      },
      markThreadRead: (withId) => set((state) => ({ threads: state.threads.map((thread) => thread.withId === withId && thread.unread > 0 ? { ...thread, unread: 0 } : thread) })),
      reset: () => set(fresh()),
    }),
    {
      name: "marlow-v1", version: 1,
      partialize: (state) => ({ people: state.people, notes: state.notes, alerts: state.alerts, threads: state.threads }),
      merge: (persisted, current) => {
        if (!persisted || typeof persisted !== "object") return current;
        const saved = persisted as Partial<{ people: Person[]; notes: Note[]; alerts: RoomAlert[]; threads: Thread[] }>;
        if (!Array.isArray(saved.people) || !saved.people.some((p) => p?.id === "me")) return current;
        if (!Array.isArray(saved.notes) || !Array.isArray(saved.alerts)) return current;
        return { ...current, people: saved.people, notes: saved.notes, alerts: saved.alerts, threads: Array.isArray(saved.threads) ? saved.threads : current.threads };
      },
    },
  ),
);
export function useMe() { return useSocial((state) => state.people.find((p) => p.id === "me") ?? state.people[0]); }
export function personById(people: Person[], id: string) { return people.find((p) => p.id === id); }
