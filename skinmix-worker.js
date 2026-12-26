// SKINMIX 2.0 - Cloudflare Worker starter
// Cloudflare Worker 환경변수/Secret 설정:
//   MFDS_KEY      : 공공데이터포털 일반 인증키(Decoding)
//   MFDS_URL      : 기능성화장품 보고품목정보 조회 API 요청 URL
//   ALLOW_ORIGIN  : https://<github-id>.github.io
//
// 주의: 이 API는 기능성화장품 보고품목 검색용입니다.
// 일반 화장품 전체 목록이나 제품의 전체 전성분을 보장하지 않습니다.

const json = (body, status = 200, origin = "*") =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });

export default {
  async fetch(request, env) {
    const origin = env.ALLOW_ORIGIN || "*";
    if (request.method === "OPTIONS") return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });

    const url = new URL(request.url);
    if (url.pathname !== "/search") return json({ error: "Not found" }, 404, origin);
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405, origin);

    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    if (!q) return json({ items: [], source: "MFDS_FUNCTIONAL_COSMETICS" }, 200, origin);
    if (!env.MFDS_KEY || !env.MFDS_URL) {
      return json({ error: "Worker 환경변수 MFDS_KEY 또는 MFDS_URL이 설정되지 않았습니다." }, 503, origin);
    }

    try {
      const apiURL = new URL(env.MFDS_URL);
      apiURL.searchParams.set("serviceKey", env.MFDS_KEY);
      apiURL.searchParams.set("type", "json");
      apiURL.searchParams.set("pageNo", "1");
      apiURL.searchParams.set("numOfRows", "30");
      apiURL.searchParams.set("item_name", q);

      const response = await fetch(apiURL.toString());
      const raw = await response.json();
      const body = raw?.body || raw?.response?.body;
      if (!response.ok || !body) {
        return json({ error: "식약처 API 응답을 해석하지 못했습니다." }, 502, origin);
      }

      const rawItems = body.items?.item || body.items || [];
      const rows = Array.isArray(rawItems) ? rawItems : [rawItems];
      const items = rows.map(row => {
        const item = row?.item || row || {};
        return {
          name: item.ITEM_NAME || item.item_name || "",
          company: item.ENTP_NAME || item.entp_name || "",
          source: "MFDS_FUNCTIONAL_COSMETICS"
        };
      }).filter(item => item.name);

      return json({
        items,
        source: "MFDS_FUNCTIONAL_COSMETICS",
        note: "검색 결과는 기능성화장품 보고품목 정보이며 전성분 정보가 아닙니다."
      }, 200, origin);
    } catch (error) {
      return json({ error: "검색 처리 중 오류가 발생했습니다." }, 502, origin);
    }
  }
};
