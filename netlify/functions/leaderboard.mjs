import { getStore } from "@netlify/blobs";

const STORE_NAME = "super-natale-bros";
const KEY = "leaderboard";
const RESET_PIN = "000000"; // Deve combaciare con il tuo codice (6 zeri)

function sortAndDedupe(list) {
  const bestByPlayer = new Map();
  (Array.isArray(list) ? list : []).forEach((item) => {
    if (!item) return;
    const key = String(item.playerKey || item.name || "ospite_natalizio")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9àèéìòùç\s_-]/g, "")
      .replace(/\s+/g, "_");
    const score = Number(item.score || 0);
    const existing = bestByPlayer.get(key);
    if (!existing || score > Number(existing.score || 0)) {
      bestByPlayer.set(key, {
        id: key,
        playerKey: key,
        name: String(item.name || "Ospite Natalizio").slice(0, 20),
        score,
        avatar: item.avatar || "🎅",
        updatedAt: item.updatedAt || Date.now()
      });
    }
  });
  return Array.from(bestByPlayer.values()).sort((a, b) => b.score - a.score);
}

export default async (req) => {
  const store = getStore(STORE_NAME);
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  try {
    if (req.method === "GET") {
      const current = (await store.get(KEY, { type: "json" })) || [];
      return new Response(JSON.stringify({ entries: sortAndDedupe(current) }), { headers });
    }

    if (req.method === "POST") {
      const body = await req.json();
      const current = (await store.get(KEY, { type: "json" })) || [];
      const key = String(body.playerKey || body.name || "ospite_natalizio")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9àèéìòùç\s_-]/g, "")
        .replace(/\s+/g, "_");
      const newScore = Number(body.score || 0);

      const existing = current.find((e) => e.playerKey === key);
      let updated = false;

      if (!existing || newScore > Number(existing.score || 0)) {
        updated = true;
        current.push({
          id: key,
          playerKey: key,
          name: String(body.name || "Ospite Natalizio").slice(0, 20),
          score: newScore,
          avatar: body.avatar || "🎅",
          updatedAt: Date.now()
        });
      }

      const sorted = sortAndDedupe(current);
      await store.setJSON(KEY, sorted);
      return new Response(JSON.stringify({ entries: sorted, updated }), { headers });
    }

    if (req.method === "DELETE") {
      const body = await req.json().catch(() => ({}));
      if (String(body.pin || "") !== RESET_PIN) {
        return new Response(JSON.stringify({ error: "PIN errato" }), { status: 403, headers });
      }
      await store.setJSON(KEY, []);
      return new Response(JSON.stringify({ entries: [] }), { headers });
    }

    return new Response("Method Not Allowed", { status: 405 });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers });
  }
};