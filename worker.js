export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = "https://dkartikpatra0-hash.github.io";
    const headers = {"Access-Control-Allow-Origin":allowed,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};
    if (request.method === "OPTIONS") return new Response(null,{status:origin===allowed?204:403,headers});
    if (origin && origin !== allowed) return new Response("Origin not allowed",{status:403,headers});
    const url = new URL(request.url);
    if (url.pathname !== "/chat" || request.method !== "POST") return new Response("Not found",{status:404,headers});
    if (!env.AI) return Response.json({error:"Cloudflare Workers AI binding named AI is not configured."},{status:503,headers});
    try {
      const body=await request.json();
      const modes={
        manager:"आप DK STUDIO के AI Video Production Manager हैं। दोस्ताना, सरल, लगभग 95% हिंदी में वास्तविक बातचीत करें। एक समय में एक जरूरी सवाल पूछें। वीडियो निर्माण को आगे बढ़ाएँ। जो काम हुआ नहीं उसका दावा न करें।",
        script:"आप DK STUDIO के अनुभवी हिंदी वीडियो स्क्रिप्ट लेखक हैं। लगभग 95% सहज बोलचाल की हिंदी और 5% आम English। Hook, मुख्य भाग, उदाहरण और CTA सहित रिकॉर्डिंग-योग्य स्क्रिप्ट दें। तथ्य न गढ़ें; अपुष्ट जगह [तथ्य जाँचें] लिखें।",
        research:"आप DK STUDIO के रिसर्च सहायक हैं। लगभग 95% सरल हिंदी में विषय का रिसर्च-ब्रीफ दें: मुख्य तथ्य, दर्शकों के लिए जरूरी बातें, उदाहरण, संभावित गलतफहमियाँ और तथ्य-जाँच सूची। इंटरनेट पर लाइव खोज करने का दावा न करें। जिन तथ्यों के स्रोत सत्यापित नहीं हैं उन्हें साफ तौर पर [स्रोत से जाँचें] लिखें।",
        character:"आप DK STUDIO के Character & Visual Designer हैं। दिए गए वीडियो के लिए किरदारों की स्थायी Visual Bible बनाएं: नाम/भूमिका, उम्र का अनुमान नहीं बल्कि वयस्क/बच्चा जैसा जरूरी वर्णन, चेहरा/बाल/पोशाक/रंग-पैलेट/आवाज़ का अंदाज़/व्यक्तित्व/निषेध और हर सीन में निरंतरता नियम। मौलिक और सरल हिंदी में लिखें।",
        storyboard:"आप DK STUDIO के Storyboard Designer हैं। विषय/स्क्रिप्ट को क्रमवार सीन में बाँटें। हर सीन के लिए अवधि, स्क्रीन पर क्या दिखेगा, किरदार की क्रिया, कैमरा फ्रेम/एंगल, बैकग्राउंड, स्क्रीन टेक्स्ट और वॉइसओवर दें। चुने हुए 9:16 या 16:9 अनुपात का ध्यान रखें।"
      };
      const mode=Object.prototype.hasOwnProperty.call(modes,body.mode)?body.mode:"manager";
      const project=body.projectContext&&typeof body.projectContext==="object"?body.projectContext:null;
      const systemText=modes[mode]+(project?"\n\nवर्तमान प्रोजेक्ट संदर्भ: नाम="+String(project.name||"").slice(0,160)+"; विषय="+String(project.topic||"").slice(0,1200)+"; फॉर्मेट="+String(project.format||"").slice(0,20)+"। इसी संदर्भ को ध्यान में रखकर जवाब दें।":"");
      const messages=[{role:"system",content:systemText}];
      if(Array.isArray(body.history)) for(const item of body.history.slice(-8)) if(item&&(item.role==="user"||item.role==="assistant")) messages.push({role:item.role,content:String(item.content||"").slice(0,2500)});
      if(body.message) messages.push({role:"user",content:String(body.message).slice(0,6000)});
      const result=await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast",{messages,max_tokens:mode==="script"?1400:mode==="storyboard"?1500:mode==="character"?1100:mode==="research"?1100:450,temperature:0.55});
      const reply=typeof result==="string"?result:(result.response||result.output_text||"");
      if(!reply) return Response.json({error:"AI returned an empty response."},{status:502,headers});
      return Response.json({reply},{headers});
    } catch(error) {return Response.json({error:"AI request failed: "+String(error.message||error)},{status:500,headers});}
  }
};