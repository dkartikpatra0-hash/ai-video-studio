export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = "https://dkartikpatra0-hash.github.io";
    const headers = {"Access-Control-Allow-Origin":allowed,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};
    if (request.method === "OPTIONS") return new Response(null,{status:origin===allowed?204:403,headers});
    if (origin && origin !== allowed) return new Response("Origin not allowed",{status:403,headers});
    const url = new URL(request.url);
    if (url.pathname === "/video/generate" && request.method === "POST") {
      try {
        if (!env.GEMINI_API_KEY) return Response.json({error:"Google video generation is not configured. Add GEMINI_API_KEY as a Cloudflare Worker secret."},{status:503,headers});
        const body=await request.json();
        const prompt=String(body.prompt||"").slice(0,12000);
        const duration=String(body.duration||"8s");
        const aspect=body.aspect_ratio==="9:16"?"9:16":"16:9";
        if(!prompt.trim()) return Response.json({error:"Video prompt जरूरी है।"},{status:400,headers});
        if(!["4s","6s","8s","10s","12s","15s"].includes(duration)) return Response.json({error:"Duration 4s से 15s के बीच चुनें।"},{status:400,headers});
        const response=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{method:"POST",headers:{"x-goog-api-key":env.GEMINI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:"gemini-omni-1.2-flash",input:[{type:"text",text:prompt}],response_format:{type:"video",duration,resolution:"720p",aspect_ratio:aspect}})});
        const data=await response.json().catch(()=>({}));
        if(!response.ok) return Response.json({error:data.error?.message||"Google video generation request failed."},{status:response.status,headers});
        let video=null;
        for(const step of (data.steps||[])) if(step.type==="model_output") for(const item of (step.content||[])) if(item.type==="video"&&item.data) video=item;
        if(!video) return Response.json({error:"Google ने अभी MP4 output नहीं लौटाया। Response: "+JSON.stringify(data).slice(0,1200)},{status:502,headers});
        return Response.json({mime_type:video.mime_type||"video/mp4",data:video.data,model:"gemini-omni-1.2-flash"},{headers});
      } catch(error) { return Response.json({error:"Video generation failed: "+String(error.message||error)},{status:500,headers}); }
    }
    if (url.pathname === "/voice/clone" && request.method === "POST") {
      try {
        if (!env.ELEVENLABS_API_KEY) return Response.json({error:"Voice cloning is not configured yet. Add ELEVENLABS_API_KEY as a Cloudflare Worker secret."},{status:503,headers});
        const form = await request.formData();
        const audio = form.get("audio");
        if (!audio || typeof audio.arrayBuffer !== "function") return Response.json({error:"अपनी voice sample audio file चुनें।"},{status:400,headers});
        if (audio.size > 20 * 1024 * 1024) return Response.json({error:"Audio file 20 MB से छोटी रखें।"},{status:413,headers});
        if (form.get("consent") !== "true") return Response.json({error:"Voice clone बनाने के लिए अपनी आवाज़ होने और अनुमति की पुष्टि जरूरी है।"},{status:400,headers});
        const upstream = new FormData();
        upstream.append("name", String(form.get("name") || "DK Studio Voice").slice(0,80));
        upstream.append("files[]", audio, audio.name || "voice-sample.mp3");
        const response = await fetch("https://api.elevenlabs.io/v1/voices/add", {method:"POST",headers:{"xi-api-key":env.ELEVENLABS_API_KEY},body:upstream});
        const data = await response.json().catch(()=>({}));
        if (!response.ok) return Response.json({error:data.detail?.message || data.detail || data.message || "ElevenLabs voice cloning request failed."},{status:response.status,headers});
        return Response.json({voice_id:data.voice_id,name:data.name || "DK Studio Voice"},{headers});
      } catch(error) { return Response.json({error:"Voice cloning failed: "+String(error.message||error)},{status:500,headers}); }
    }
    if (url.pathname === "/voice/tts" && request.method === "POST") {
      try {
        if (!env.ELEVENLABS_API_KEY) return Response.json({error:"Add ELEVENLABS_API_KEY as a Cloudflare Worker secret."},{status:503,headers});
        const body = await request.json();
        const voiceId = String(body.voice_id || "").slice(0,100);
        const speech = String(body.text || "").slice(0,10000);
        if (!voiceId || !speech.trim()) return Response.json({error:"Voice ID और script text जरूरी हैं।"},{status:400,headers});
        const response = await fetch("https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(voiceId), {
          method:"POST", headers:{"xi-api-key":env.ELEVENLABS_API_KEY,"Content-Type":"application/json","Accept":"audio/mpeg"},
          body:JSON.stringify({text:speech,model_id:"eleven_multilingual_v2",voice_settings:{stability:0.55,similarity_boost:0.8}})
        });
        if (!response.ok) {
          const detail = await response.text();
          return Response.json({error:"ElevenLabs TTS failed: "+detail.slice(0,700)},{status:response.status,headers});
        }
        const audioHeaders = {...headers,"Content-Type":"audio/mpeg","Cache-Control":"no-store"};
        return new Response(response.body,{status:200,headers:audioHeaders});
      } catch(error) { return Response.json({error:"Voice generation failed: "+String(error.message||error)},{status:500,headers}); }
    }
    if (url.pathname !== "/chat" || request.method !== "POST") return new Response("Not found",{status:404,headers});
    if (!env.AI && !env.ANTHROPIC_API_KEY) return Response.json({error:"No AI provider configured."},{status:503,headers});
    try {
      const body=await request.json();
      const modes={
        manager:"आप DK STUDIO के AI Video Production Manager हैं। दोस्ताना, सरल, लगभग 95% हिंदी में बात करें। पूरी बातचीत का संदर्भ याद रखें और यूज़र ने जो जानकारी पहले ही दी है उसे दोबारा न पूछें। खास नियम: cartoon style, animation, 2D आदि वीडियो का VISUAL STYLE हैं, कहानी का विषय नहीं। अगर यूज़र सिर्फ cartoon style कहे और कोई कहानी-विषय न दे, तो बार-बार सवाल न पूछें; खुद एक मौलिक, मज़ेदार, सरल 30 सेकंड की cartoon कहानी का विचार चुनें और बताएं कि अब उसकी स्क्रिप्ट बना रहे हैं। यूज़र कहे कि स्क्रिप्ट बनाकर शुरू करो तो अनावश्यक पात्र/थीम संबंधी सवाल न पूछें। अगर अवधि बताई हो तो वही रखें; नहीं बताई हो तो 30 सेकंड मानें। यूज़र की मांग को tutorial में न बदलें। जो काम हुआ नहीं उसका दावा न करें।",
        script:"आप DK STUDIO के अनुभवी हिंदी कार्टून/वीडियो स्क्रिप्ट लेखक हैं। पूरी बातचीत और प्रोजेक्ट संदर्भ पढ़ें। लगभग 95% सहज बोलचाल की हिंदी और 5% आम English। बहुत जरूरी: cartoon style/2D animation यूज़र की VISUAL STYLE पसंद है, इसे वीडियो का विषय या tutorial न समझें। यदि यूज़र ने अलग कहानी-विषय नहीं दिया है, तो खुद एक मौलिक, मज़ेदार, भावनात्मक या सीख देने वाली छोटी cartoon कहानी चुनें; 1-2 याद रहने वाले किरदार रखें और कहानी को शुरुआत-मध्य-अंत दें। यूज़र ने 30 सेकंड कहा हो तो लगभग 55-70 बोले जाने योग्य हिंदी शब्दों की पूरी स्क्रिप्ट दें, ताकि आवाज़ सचमुच 30 सेकंड में पूरी हो सके। 9:16 Shorts के लिए तेज़ शुरुआत और साफ़ punchline/ending रखें। केवल स्क्रिप्ट दें; वीडियो बनाने के सॉफ्टवेयर या cartoon filter लगाने का tutorial बिल्कुल न लिखें, जब तक यूज़र वही न मांगे। लगभग 95% सहज हिंदी और 5% आम English। अधूरी पंक्ति या कटे हुए वाक्य न दें। तथ्य न गढ़ें।",
        research:"आप DK STUDIO के रिसर्च सहायक हैं। लगभग 95% सरल हिंदी में विषय का रिसर्च-ब्रीफ दें: मुख्य तथ्य, दर्शकों के लिए जरूरी बातें, उदाहरण, संभावित गलतफहमियाँ और तथ्य-जाँच सूची। इंटरनेट पर लाइव खोज करने का दावा न करें। जिन तथ्यों के स्रोत सत्यापित नहीं हैं उन्हें साफ तौर पर [स्रोत से जाँचें] लिखें।",
        character:"आप DK STUDIO के Character & Visual Designer हैं। दिए गए वीडियो के लिए किरदारों की स्थायी Visual Bible बनाएं: नाम/भूमिका, उम्र का अनुमान नहीं बल्कि वयस्क/बच्चा जैसा जरूरी वर्णन, चेहरा/बाल/पोशाक/रंग-पैलेट/आवाज़ का अंदाज़/व्यक्तित्व/निषेध और हर सीन में निरंतरता नियम। मौलिक और सरल हिंदी में लिखें।",
        storyboard:"आप DK STUDIO के Storyboard Designer हैं। Final script को बदले बिना क्रमवार सीन में बाँटें। पूरी अवधि यूज़र द्वारा बताई अवधि के बराबर हो (उदाहरण: 30 सेकंड), उससे अधिक नहीं। हर सीन के लिए समय-सीमा, विजुअल, किरदार की क्रिया/चेहरे के भाव, कैमरा, बैकग्राउंड, स्क्रीन टेक्स्ट और उसी सीन का सटीक वॉइसओवर दें। कार्टून वीडियो में सभी सीन में किरदारों का रूप, कपड़े और रंग एक जैसे रखें। वॉइसओवर को स्क्रिप्ट से हूबहू बाँटें; कोई नया संवाद न जोड़ें। चुने हुए 9:16 या 16:9 अनुपात का ध्यान रखें।"
      };
      const mode=Object.prototype.hasOwnProperty.call(modes,body.mode)?body.mode:"manager";
      const project=body.projectContext&&typeof body.projectContext==="object"?body.projectContext:null;
      const systemText=modes[mode]+(project?"\n\nवर्तमान प्रोजेक्ट संदर्भ: नाम="+String(project.name||"").slice(0,160)+"; विषय="+String(project.topic||"").slice(0,1200)+"; फॉर्मेट="+String(project.format||"").slice(0,20)+"। इसी संदर्भ को ध्यान में रखकर जवाब दें।":"");
      const messages=[{role:"system",content:systemText}];
      if(Array.isArray(body.history)) for(const item of body.history.slice(-8)) if(item&&(item.role==="user"||item.role==="assistant")) messages.push({role:item.role,content:String(item.content||"").slice(0,2500)});
      if(body.message) messages.push({role:"user",content:String(body.message).slice(0,6000)});
      let reply="";
      if (env.ANTHROPIC_API_KEY) {
        const anthropicMessages=messages.filter(m=>m.role!=="system").map(m=>({role:m.role,content:m.content}));
        const response=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":env.ANTHROPIC_API_KEY,"anthropic-version":"2026-10-21"},body:JSON.stringify({model:"claude-sonnet-5-5",max_tokens:mode==="script"?1400:mode==="storyboard"?1500:mode==="character"?1100:mode==="research"?1100:450,system:systemText,messages:anthropicMessages})});
        const data=await response.json();
        if(!response.ok) return Response.json({error:"Claude API error: "+(data.error?.message||response.statusText)},{status:response.status,headers});
        reply=(data.content||[]).filter(x=>x.type==="text").map(x=>x.text).join("\\n");
      } else if (env.AI) {
        const result=await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast",{messages,max_tokens:mode==="script"?1400:mode==="storyboard"?1500:mode==="character"?1100:mode==="research"?1100:450,temperature:0.55});
        reply=typeof result==="string"?result:(result.response||result.output_text||"");
      }
      if(!reply) return Response.json({error:"AI returned an empty response."},{status:502,headers});
      return Response.json({reply},{headers});
    } catch(error) {return Response.json({error:"AI request failed: "+String(error.message||error)},{status:500,headers});}
  }
};