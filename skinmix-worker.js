// Cloudflare Worker: 식약처 기능성화장품 보고품목 검색 중계
// Secret: MFDS_KEY (공공데이터포털 "일반 인증키(Decoding)")
// Variable: MFDS_URL (활용신청 상세화면의 "보고품목정보 조회" 요청주소 전체)
// Variable: ALLOW_ORIGIN (예: https://내아이디.github.io)
export default {
  async fetch(request, env) {
    const headers = {
      "Access-Control-Allow-Origin": env.ALLOW_ORIGIN || "*",
      "Content-Type": "application/json; charset=utf-8"
    };
    const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
    const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 50);
    if (!q) return reply({ items: [] });

    try {
      const url = new URL(env.MFDS_URL);
      url.search = new URLSearchParams({
        serviceKey: env.MFDS_KEY, type: "json", pageNo: "1", numOfRows: "30", item_name: q
      }).toString();
      const res = await fetch(url);
      const data = await res.json();
      const body = data.body || data.response?.body;
      if (!res.ok || !body) return reply({ error: "식약처 응답 오류" }, 502);

      const list = [].concat(body.items?.item || body.items || []);
      const items = list.map(row => {
        const r = row.item || row;
        return { name: r.ITEM_NAME || r.item_name || "", company: r.ENTP_NAME || r.entp_name || "" };
      }).filter(x => x.name);
      return reply({ items });
    } catch (error) {
      return reply({ error: "검색 실패" }, 502);
    }
  }
};
