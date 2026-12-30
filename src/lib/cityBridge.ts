import { createClient } from "@supabase/supabase-js";
import { supabase } from "./supabase";

const cityUrl = import.meta.env.VITE_NIKOCITY_SUPABASE_URL;
const cityKey = import.meta.env.VITE_NIKOCITY_SUPABASE_PUBLISHABLE_KEY;

export const cityBridgeConfigured = Boolean(cityUrl && cityKey);
export const citySupabase = createClient(
  cityUrl || "https://missing-city-project.supabase.co",
  cityKey || "missing-city-publishable-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce",
      storageKey: "marlow-nikocity-bridge-auth",
    },
  },
);

export type CitySummary = { id: string; name: string; population: number; credits: number };
export type CitizenSummary = { id: string; display_name: string; occupation: string; district: string; status: string };
export type CityOutboxItem = { id: string; source_action_id: string | null; citizen_id: string | null; content: string; status: string; created_at: string; external_post_id: string | null; external_url: string | null };
export type CityInboxItem = { id: string; actor_label: string | null; content: string; status: string; received_at: string; external_post_id: string | null };

function throwIf(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function connectCityAccount(email: string, password: string) {
  if (!cityBridgeConfigured) throw new Error("Niko City bridge is not configured on this preview.");
  const { data, error } = await citySupabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  throwIf(error);
  if (!data.user) throw new Error("Niko City did not return an authenticated account.");
  const { data: cities, error: cityError } = await citySupabase
    .from("cities")
    .select("id,name,population,credits")
    .order("created_at", { ascending: true });
  throwIf(cityError);
  return { user: data.user, cities: (cities ?? []) as CitySummary[] };
}

export async function restoreCityAccount() {
  const { data, error } = await citySupabase.auth.getSession();
  throwIf(error);
  if (!data.session) return null;
  const { data: cities, error: cityError } = await citySupabase
    .from("cities")
    .select("id,name,population,credits")
    .order("created_at", { ascending: true });
  throwIf(cityError);
  return { user: data.session.user, cities: (cities ?? []) as CitySummary[] };
}

export async function disconnectCityAccount() {
  const { error } = await citySupabase.auth.signOut();
  throwIf(error);
}

export async function loadCityBridgeData(cityId: string) {
  const [citizens, outbox, inbox] = await Promise.all([
    citySupabase.from("citizens").select("id,display_name,occupation,district,status").eq("city_id", cityId).order("display_name"),
    citySupabase.from("marlow_social_outbox").select("id,source_action_id,citizen_id,content,status,created_at,external_post_id,external_url").eq("city_id", cityId).order("created_at", { ascending: false }).limit(50),
    citySupabase.from("marlow_inbox").select("id,actor_label,content,status,received_at,external_post_id").eq("city_id", cityId).order("received_at", { ascending: false }).limit(50),
  ]);
  throwIf(citizens.error);
  throwIf(outbox.error);
  throwIf(inbox.error);
  return {
    citizens: (citizens.data ?? []) as CitizenSummary[],
    outbox: (outbox.data ?? []) as CityOutboxItem[],
    inbox: (inbox.data ?? []) as CityInboxItem[],
  };
}

export async function approveCityUpdate(outboxId: string) {
  const { data, error } = await citySupabase.rpc("niko_ai_approve_marlow_post", {
    p_outbox_id: outboxId,
    p_request_id: crypto.randomUUID(),
  });
  throwIf(error);
  if (!data?.ok || data?.policy?.decision !== "approved") {
    throw new Error(data?.policy?.reason ?? "Niko AI publication policy did not approve this citizen update.");
  }
  return data as { ok: true; approval_id: string; duplicate: boolean; policy: { decision: string; reason: string; engine: string; version: string }; human_approval_required: true; expires_at: string };
}

export async function publishApprovedCityUpdates(cityId: string, marlowUserId: string) {
  const { data: rows, error } = await citySupabase
    .from("marlow_social_outbox")
    .select("id,source_action_id,citizen_id,content")
    .eq("city_id", cityId)
    .eq("status", "approved")
    .order("created_at", { ascending: true })
    .limit(50);
  throwIf(error);
  const citizenIds = [...new Set((rows ?? []).map((row) => row.citizen_id).filter(Boolean))] as string[];
  const { data: cityCitizens, error: citizenError } = citizenIds.length
    ? await citySupabase.from("citizens").select("id,display_name").in("id", citizenIds)
    : { data: [], error: null };
  throwIf(citizenError);
  const citizenNames = new Map((cityCitizens ?? []).map((citizen) => [citizen.id, citizen.display_name]));
  let published = 0;
  for (const row of rows ?? []) {
    if (!row.source_action_id) continue;
    let postId: string | null = null;
    const { data: existing, error: existingError } = await supabase
      .from("posts")
      .select("id")
      .eq("source_kind", "nikocity_citizen")
      .eq("source_city_id", cityId)
      .eq("source_event_id", row.source_action_id)
      .maybeSingle();
    throwIf(existingError);
    postId = existing?.id ?? null;

    if (!postId) {
      const { data: created, error: createError } = await supabase
        .from("posts")
        .insert({
          author_id: marlowUserId,
          body: String(row.content).slice(0, 480),
          visibility: "public",
          source_kind: "nikocity_citizen",
          source_city_id: cityId,
          source_citizen_id: row.citizen_id,
          source_citizen_name: row.citizen_id ? citizenNames.get(row.citizen_id) ?? "Niko City resident" : "Niko City resident",
          source_event_id: row.source_action_id,
        })
        .select("id")
        .single();
      if (createError && createError.code !== "23505") throw new Error(createError.message);
      postId = created?.id ?? null;
      if (!postId) {
        const { data: duplicate, error: duplicateError } = await supabase
          .from("posts")
          .select("id")
          .eq("source_kind", "nikocity_citizen")
          .eq("source_city_id", cityId)
          .eq("source_event_id", row.source_action_id)
          .maybeSingle();
        throwIf(duplicateError);
        postId = duplicate?.id ?? null;
      }
    }
    if (!postId) throw new Error("Marlow post receipt could not be verified.");
    const { error: updateError } = await citySupabase
      .from("marlow_social_outbox")
      .update({
        status: "published",
        external_post_id: postId,
        external_url: window.location.origin + "/?post=" + postId,
        published_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("status", "approved");
    throwIf(updateError);
    published += 1;
  }
  return published;
}

export async function importMarlowPosts(cityId: string) {
  const { data: posts, error } = await supabase
    .from("posts")
    .select("id,author_id,body,created_at,visibility,source_kind")
    .eq("visibility", "public")
    .neq("source_kind", "nikocity_citizen")
    .order("created_at", { ascending: false })
    .limit(100);
  throwIf(error);
  const rows = posts ?? [];
  if (!rows.length) return 0;

  const postIds = rows.map((post) => post.id);
  const authorIds = [...new Set(rows.map((post) => post.author_id))];
  const [profiles, existing] = await Promise.all([
    supabase.from("profiles").select("user_id,display_name,handle").in("user_id", authorIds),
    citySupabase.from("marlow_inbox").select("external_post_id").eq("city_id", cityId).in("external_post_id", postIds),
  ]);
  throwIf(profiles.error);
  throwIf(existing.error);
  const known = new Set((existing.data ?? []).map((item) => item.external_post_id));
  const names = new Map((profiles.data ?? []).map((profile) => [profile.user_id, profile.display_name || profile.handle || "Marlow member"]));
  const fresh = rows.filter((post) => !known.has(post.id));
  if (!fresh.length) return 0;
  const { error: insertError } = await citySupabase.from("marlow_inbox").insert(
    fresh.map((post) => ({
      city_id: cityId,
      external_actor_id: post.author_id,
      actor_label: names.get(post.author_id) ?? "Marlow member",
      content: String(post.body ?? "").slice(0, 2000),
      external_post_id: post.id,
      status: "received",
    })),
  );
  if (insertError && insertError.code !== "23505") throw new Error(insertError.message);
  return fresh.length;
}
