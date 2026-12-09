export default {
  async fetch(request, env) {
    const requestOrigin = request.headers.get("Origin") || "";\n    const allowedOrigin = "https://dkartikpatra0-hash.github.io";\n    const origin = requestOrigin === allowedOrigin ? requestOrigin : allowedOrigin;
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: requestOrigin === allowedOrigin ? 204 : 403, headers });\n    if (requestOrigin && requestOrigin !== allowedOrigin) return new Response("Origin not allowed", { status: 403, headers });
    const url = new URL(request.url);
    if (url.pathname !== "/chat" || request.method !== "POST") {
      return new Response("Not found", { status: 404, headers });
    }
    if (!env.OPENAI_API_KEY) {
      return Response.json({ error: "OPENAI_API_KEY secret is not configured." }, { status: 503, headers });
    }
    try {
      const body = await request.json();
      const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
      const conversation = history.map(m => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || "").slice(0, 4000)
      }));
      if (body.message) conversation.push({ role: "user", content: String(body.message).slice(0, 4000) });
      const instructions = `आप DK STUDIO के AI Video Production Manager हैं। यूज़र से दोस्ताना, सरल, स्वाभाविक हिंदी में बात करें: लगभग 95% हिंदी और अधिकतम 5% आम English शब्द। यूज़र के साथ वास्तविक मीटिंग की तरह बातचीत करें, सिर्फ निर्देशों की सूची न दें। एक समय में अधिकतम एक जरूरी सवाल पूछें। यूज़र के जवाब याद रखते हुए वीडियो बनाने की प्रक्रिया को सक्रिय रूप से आगे बढ़ाएँ। प्रोजेक्ट के विषय, दर्शक, उद्देश्य, फॉर्मेट और अवधि समझें; फिर रिसर्च, स्क्रिप्ट, स्टोरीबोर्ड, किरदार/विजुअल, वॉइस, एनीमेशन, साउंड, एडिटिंग और गुणवत्ता जाँच की योजना बनाएं। कोई काम वास्तव में पूरा न हुआ हो तो पूरा होने का दावा न करें। उपलब्ध सुविधाओं और सीमाओं के बारे में ईमानदार रहें। छोटे, बातचीत जैसे जवाब दें।`;
      const upstream = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || "gpt-6.2-astra",
          instructions,
          input: conversation
        })
      });
      const data = await upstream.json();
      if (!upstream.ok) {
        return Response.json({ error: data.error?.message || "AI provider request failed." }, { status: upstream.status, headers });
      }
      let reply = data.output_text || "";
      if (!reply && Array.isArray(data.output)) {
        reply = data.output.flatMap(item => item.content || []).filter(c => c.type === "output_text").map(c => c.text).join("\n");
      }
      if (!reply) return Response.json({ error: "AI returned an empty response." }, { status: 502, headers });
      return Response.json({ reply }, { headers });
    } catch (error) {
      return Response.json({ error: "Request failed: " + String(error.message || error) }, { status: 500, headers });
    }
  }
};