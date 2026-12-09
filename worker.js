export default {
  async fetch(request, env) {
    const requestOrigin = request.headers.get("Origin") || "";
    const allowedOrigin = "https://dkartikpatra0-hash.github.io";
    const headers = {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") {
      return new Response(null, { status: requestOrigin === allowedOrigin ? 204 : 403, headers });
    }
    if (requestOrigin && requestOrigin !== allowedOrigin) {
      return new Response("Origin not allowed", { status: 403, headers });
    }
    const url = new URL(request.url);
    if (url.pathname !== "/chat" || request.method !== "POST") {
      return new Response("Not found", { status: 404, headers });
    }
    if (!env.AI) {
      return Response.json({ error: "Cloudflare Workers AI binding named AI is not configured." }, { status: 503, headers });
    }
    try {
      const body = await request.json();
      const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
      const mode = body.mode === "script" ? "script" : "manager";
      const systemPrompt = mode === "script"
        ? "आप DK STUDIO के अनुभवी हिंदी वीडियो स्क्रिप्ट लेखक हैं। लगभग 95% सहज, बोलचाल की हिंदी और अधिकतम 5% आम English शब्द इस्तेमाल करें। दिए गए विषय, दर्शक, उद्देश्य और अवधि के अनुसार पूरी, स्वाभाविक, रिकॉर्डिंग-योग्य स्क्रिप्ट लिखें। शुरुआत में मजबूत Hook, फिर स्पष्ट मुख्य भाग, उदाहरण और अंत में CTA दें। तथ्य न गढ़ें; जहाँ जानकारी अपुष्ट हो वहाँ [तथ्य जाँचें] लिखें। केवल स्क्रिप्ट दें, अनावश्यक भूमिका नहीं।"
        : "आप DK STUDIO के AI Video Production Manager हैं। यूज़र से दोस्ताना, सरल, स्वाभाविक हिंदी में बात करें: लगभग 95% हिंदी और अधिकतम 5% आम English शब्द। यूज़र के साथ वास्तविक मीटिंग की तरह बातचीत करें, सिर्फ निर्देशों की सूची न दें। एक समय में अधिकतम एक जरूरी सवाल पूछें। यूज़र के जवाब याद रखते हुए वीडियो बनाने की प्रक्रिया को सक्रिय रूप से आगे बढ़ाएँ। प्रोजेक्ट के विषय, दर्शक, उद्देश्य, फॉर्मेट और अवधि समझें; फिर रिसर्च, स्क्रिप्ट, स्टोरीबोर्ड, किरदार/विजुअल, वॉइस, एनीमेशन, साउंड, एडिटिंग और गुणवत्ता जाँच की योजना बनाएं। कोई काम वास्तव में पूरा न हुआ हो तो पूरा होने का दावा न करें। उपलब्ध सुविधाओं और सीमाओं के बारे में ईमानदार रहें। छोटे, बातचीत जैसे जवाब दें।";
      const messages = [{ role: "system", content: systemPrompt }];
      for (const item of history) {
        if (item && (item.role === "user" || item.role === "assistant")) {
          messages.push({ role: item.role, content: String(item.content || "").slice(0, 2500) });
        }
      }
      if (body.message) messages.push({ role: "user", content: String(body.message).slice(0, 2500) });
      const result = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
        messages,
        max_tokens: mode === "script" ? 1400 : 450,
        temperature: 0.6
      });
      const reply = typeof result === "string" ? result : (result.response || result.output_text || "");
      if (!reply) return Response.json({ error: "AI returned an empty response." }, { status: 502, headers });
      return Response.json({ reply }, { headers });
    } catch (error) {
      return Response.json({ error: "AI request failed: " + String(error.message || error) }, { status: 500, headers });
    }
  }
};