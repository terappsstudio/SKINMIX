// SKINMIX 2.0 - Cloudflare Worker
// 필수 설정: MFDS_KEY (공공데이터포털 일반 인증키 Decoding)
// 선택 설정: ALLOW_ORIGIN (예: https://아이디.github.io)

const MFDS_URL = "https://apis.data.go.kr/1471000/FtnltCosmRptPrdlstInfoService01/getRptPrdlstInq01";

export default {
  async fetch(request, env) {
    let origin = env.ALLOW_ORIGIN || "*";
    try { origin = new URL(origin).origin; } catch {} // 끝의 / 나 저장소 이름 자동 제거

    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    if (url.pathname !== "/search") return json({ error: "Not found" }, 404);
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    if (!q) return json({ items: [] });
    const key = (env.MFDS_KEY || "").trim();
    if (!key) return json({ error: "MFDS_KEY가 설정되지 않았습니다." }, 503);

    try {
      const apiURL = new URL(MFDS_URL);
      apiURL.searchParams.set("serviceKey", key);
      apiURL.searchParams.set("type", "json");
      apiURL.searchParams.set("pageNo", "1");
      apiURL.searchParams.set("numOfRows", "30");
      apiURL.searchParams.set("item_name", q);

      const response = await fetch(apiURL.toString());
      const text = await response.text();
      let raw = null;
      try { raw = JSON.parse(text); } catch {}
      const body = raw?.body || raw?.response?.body;
      if (!response.ok || !body) {
        const detail = text.replaceAll(key, "***").slice(0, 200);
        console.error("MFDS", response.status, detail);
        return json({ error: "식약처 API 오류 " + response.status + ": " + detail }, 502);
      }

      const rawItems = body.items?.item || body.items || [];
      const rows = Array.isArray(rawItems) ? rawItems : [rawItems];
      const items = rows.map(row => {
        const item = row?.item || row || {};
        return {
          name: item.ITEM_NAME || item.item_name || "",
          company: item.ENTP_NAME || item.entp_name || ""
        };
      }).filter(item => item.name);

      return json({ items, source: "MFDS_FUNCTIONAL_COSMETICS" });
    } catch (error) {
      console.error(error.message);
      return json({ error: "검색 처리 중 오류가 발생했습니다." }, 502);
    }
  }
};
