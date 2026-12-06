const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const fields = [
  ["name","Full name"],["aliases","Aliases"],["gender","Gender"],["species","Species"],
  ["nationality","Nationality"],["age","Age"],["occupation","Occupation"],["residence","Residence"],
  ["height","Height"],["build","Build"],["skin","Skin"],["hair","Hair"],["eyes","Eyes"],
  ["face","Facial features"],["distinguishing","Distinguishing features"],["scent","Scent"],
  ["casual","Casual clothing"],["home","At home clothing"],["uniform","Uniform"],
  ["speech","Speech"],["habits","Common Habits"],["avoid","Avoids Saying"],
  ["traits","Core Traits"],["positive","Positive Traits"],["negative","Negative Traits"],["hidden","Hidden Traits"],
  ["happy","When Happy"],["angry","When Angry"],["embarrassed","When Embarrassed"],
  ["jealous","When Jealous"],["afraid","When Afraid"],["hurt","When Hurt"],
  ["friends","Friends"],["family","Family"],["enemies","Enemies"],
  ["userRole","{{user}} Role"],["userRelationship","Relationship with {{user}}"],
  ["userOpinion","Opinion on {{user}}"],["userBehavior","Behavior Toward {{user}}"],
  ["userWill","He will"],["nicknames","Nicknames for {{user}}"],
  ["likes","Likes"],["dislikes","Dislikes"],
  ["desire","Core Desire"],["fear","Core Fear"],["need","Greatest Need"],
  ["falseBelief","False Belief"],["internalConflict","Internal Conflict"],["externalConflict","External Conflict"],
  ["romanticBoundaries","Romantic Boundaries"],["loveLanguage","Love Language"],
  ["orientation","Sexual Orientation"],["relationshipPreferences","Relationship Preferences"],
  ["intimacyAttitude","Attitudes Toward Intimacy"],["sexualHistory","Relevant Sexual History"],
  ["beforeIntimacy","Behavior Before Intimacy"],["afterIntimacy","Behavior After Intimacy"],
  ["consent","Boundaries and Consent Behavior"],["kinks","Kinks"],["intercourse","Behaviors During Intercourse"],
  ["backstory","Summary"],["events","Important Events"],["secrets","Secrets"],["setting","SETTING"],["vibe","Vibe"]
];

const state = { data: {}, scenarios: [], dialogue: "" };

function renderNormalized(){
  const root = $("#normalizedFields");
  root.innerHTML = "";
  fields.forEach(([key,label])=>{
    const wrap=document.createElement("div");
    wrap.className="field "+(["backstory","setting","speech","traits","internalConflict","externalConflict","sexualHistory","intercourse","consent"].includes(key)?"full":"");
    wrap.innerHTML=`<label>${label}</label><textarea data-key="${key}" placeholder="${label}"></textarea>`;
    root.appendChild(wrap);
    wrap.querySelector("textarea").value=state.data[key]||"";
    wrap.querySelector("textarea").addEventListener("input",e=>{state.data[key]=e.target.value; renderOutputs();});
  });
}

function parseSource(text){
  const lines=text.replace(/\r/g,"").split("\n");
  const out={};
  let section="", current="";
  const sectionNames=["IDENTITY","APPEARANCE","OUTFITS","SPEECH","PERSONALITY","BEHAVIOR","RELATIONSHIPS","LIKES & DISLIKES","PSYCHOLOGY","INTIMACY","BACKSTORY","SETTING"];
  const map={
    "Full name":"name","Name":"name","Aliases":"aliases","Gender":"gender","Species":"species","Nationality":"nationality","Age":"age","Occupation":"occupation","Residence":"residence",
    "Height":"height","Build":"build","Skin":"skin","Skin & Markings":"skin","Hair":"hair","Eyes":"eyes","Facial features":"face","Face":"face","Distinguishing features":"distinguishing","Scent":"scent","Genitalia":"genitalia",
    "Casual clothing":"casual","At home clothing":"home","Uniform":"uniform","Costumes":"uniform","Casual Wear":"casual","Voice & Scent":"speech",
    "Speech":"speech","Common Habits":"habits","Avoids Saying":"avoid",
    "Core Traits":"traits","Traits":"traits","Positive":"positive","Negative":"negative","Hidden Traits":"hidden","Motivations":"desire","Conflicts":"internalConflict","Behaviors":"happy",
    "When Happy":"happy","When Angry":"angry","When Embarrassed":"embarrassed","When Jealous":"jealous","When Afraid":"afraid","When Hurt":"hurt",
    "Friends":"friends","Family":"family","Enemies":"enemies","Role":"userRole","Relationship with {{user}}":"userRelationship","Opinion on {{user}}":"userOpinion","Behavior Toward {{user}}":"userBehavior","He will":"userWill","Nicknames for {{user}}":"nicknames",
    "Likes":"likes","Dislikes":"dislikes","Core Desire":"desire","Core Fear":"fear","Greatest Need":"need","False Belief":"falseBelief","Internal Conflict":"internalConflict","External Conflict":"externalConflict",
    "Romantic Boundaries":"romanticBoundaries","Love Language":"loveLanguage","Sexual Orientation":"orientation","Relationship Preferences":"relationshipPreferences","Attitudes Toward Intimacy":"intimacyAttitude","Relevant Sexual History":"sexualHistory","Behavior Before Intimacy":"beforeIntimacy","Behavior After Intimacy":"afterIntimacy","Boundaries and Consent Behavior":"consent","Kinks":"kinks","Behaviors During Intercourse":"intercourse",
    "Summary":"backstory","Important Events":"events","Secrets":"secrets","SETTING":"setting","Vibe":"vibe"
  };
  let currentKey=null;
  for(let raw of lines){
    let line=raw.trim();
    if(!line) continue;
    line=line.replace(/^[-*]\s+/,"").replace(/^\*\*(.+?)\*\*$/,"$1");
    const sec=line.replace(/[#*_]/g,"").trim();
    if(sectionNames.includes(sec)){section=sec;currentKey=null;continue;}
    const m=line.match(/^(?:\*+\s*)?([^:]+):\s*(.*)$/);
    if(m){
      const label=m[1].replace(/\*\*/g,"").trim();
      if(map[label]){currentKey=map[label];out[currentKey]=m[2].trim();continue;}
    }
    if(currentKey) out[currentKey]=(out[currentKey]?out[currentKey]+"\n":"")+line;
  }
  // Capture simple demo-card bullets.
  if(!out.name){ const m=text.match(/(?:Name|Full name):\s*\[?([^\]\n]+)\]?/i); if(m) out.name=m[1].trim(); }
  return out;
}

function markdownToJaiHtml(s){
  if(!s) return "";
  let x=escapeHtml(s);
  x=x.replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/^# (.*)$/gm,"<h1>$1</h1>");
  x=x.replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>").replace(/_(.+?)_/g,"<u>$1</u>");
  x=x.replace(/^>\s?(.*)$/gm,"<p>$1</p>");
  x=x.split(/\n{2,}/).map(p=>p.match(/^<h[1-6]>/)?p:"<p>"+p.replace(/\n/g,"<br>\n")+"</p>").join("\n");
  return x;
}
function escapeHtml(s){return String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function clean(s){return (s||"").trim();}
function tagArray(){return $("#tags").value.split(/[,\\n]/).map(x=>x.trim()).filter(Boolean);}
function fandomArray(){return $("#fandomTags").value.split(/[,\\n]/).map(x=>x.trim()).filter(Boolean);}

function buildBio(){
  const d=state.data;
  const sections=[
    ["Identity",["name","aliases","gender","species","nationality","age","occupation","residence"]],
    ["Appearance",["height","build","skin","hair","eyes","face","distinguishing","scent"]],
    ["Speech",["speech","habits","avoid"]],
    ["Personality",["traits","positive","negative","hidden"]],
    ["Behavior",["happy","angry","embarrassed","jealous","afraid","hurt"]],
    ["Relationships",["friends","family","enemies","userRole","userRelationship","userOpinion","userBehavior","userWill","nicknames"]],
    ["Likes & Dislikes",["likes","dislikes"]],
    ["Psychology",["desire","fear","need","falseBelief","internalConflict","externalConflict"]],
    ["Intimacy",["romanticBoundaries","loveLanguage","orientation","relationshipPreferences","intimacyAttitude","sexualHistory","beforeIntimacy","afterIntimacy","consent","kinks","intercourse"]],
    ["Backstory",["backstory","events","secrets"]],
    ["Setting",["setting","vibe"]]
  ];
  return sections.map(([title,keys])=>{
    const vals=keys.filter(k=>clean(d[k])).map(k=>`${k}: ${clean(d[k])}`);
    return vals.length?`## ${title}\n${vals.join("\n")}`:"";
  }).filter(Boolean).join("\n\n");
}
function buildPersonality(){
  const d=state.data;
  return [
    d.traits&&`Core traits: ${d.traits}`,d.positive&&`Positive traits: ${d.positive}`,d.negative&&`Negative traits: ${d.negative}`,
    d.hidden&&`Hidden traits: ${d.hidden}`,d.speech&&`Speech: ${d.speech}`,d.happy&&`Behavior when happy: ${d.happy}`,
    d.angry&&`Behavior when angry: ${d.angry}`,d.afraid&&`Behavior when afraid: ${d.afraid}`,d.hurt&&`Behavior when hurt: ${d.hurt}`
  ].filter(Boolean).join("\n");
}
function buildAppearance(){
  const d=state.data;
  return ["Height: "+d.height,"Build: "+d.build,"Skin: "+d.skin,"Hair: "+d.hair,"Eyes: "+d.eyes,"Facial features: "+d.face,"Distinguishing features: "+d.distinguishing].filter(x=>!x.endsWith(": ")).join("\n");
}

function scenarioText(){
  return state.scenarios.map((s,i)=>`Scenario ${i+1}: ${s.title}\n${s.message}`).join("\n\n");
}

function outputField(title,value,full=false){
  const el=document.createElement("article");el.className="output-field"+(full?" full":"");
  el.innerHTML=`<div class="output-field-head"><span class="output-field-title">${escapeHtml(title)}</span><button class="copy" data-copy="${encodeURIComponent(value||"")}">COPY</button></div><div class="output-value">${escapeHtml(value||"—")}</div>`;
  el.querySelector(".copy").onclick=()=>copyText(value||"");
  return el;
}

function renderOutputs(){
  const d=state.data;
  const bio=buildBio(), personality=buildPersonality(), appearance=buildAppearance();
  const first=state.scenarios[0]?.message||d.firstMessage||"";
  const jai={
    "Title":d.name||"", "Chat Name":d.name||"", "Bio":markdownToJaiHtml(bio),
    "Content Rating":$("#rating").value, "Personality":personality+"\n"+appearance,
    "Scenario":d.setting||"", "Initial Message":first, "Example Dialogs":state.dialogue||"",
    "Tags":tagArray().slice(0,10).join(", ")
  };
  const saucepan={
    "Title":d.name||"", "Chat Name":d.name||"", "Bio":bio,
    "Short Description":$("#shortDescription").value, "Tags":tagArray().slice(0,26).join(", "),
    "Fandom Tags":fandomArray().slice(0,3).join(", "), "Personality":personality+"\n"+appearance,
    "Scenario (combined)":scenarioText(), "Initial Message 1":state.scenarios[0]?.message||"",
    "Initial Message 2":state.scenarios[1]?.message||"", "Initial Message 3":state.scenarios[2]?.message||"",
    "Example Dialogues":state.dialogue||"", "Formatting Instructions":"",
    "Advanced Prompt":"", "Open Definition":"true"
  };
  renderOutputSet("#jaiFields",jai); renderOutputSet("#saucepanFields",saucepan);
  const jaiJsonObj={
    spec:"chara_card_v2",spec_version:"2.0",
    data:{name:d.name||"",chat_name:d.name||"",description:jai.Bio,personality:personality+"\n"+appearance,
      scenario:jai.Scenario,first_mes:first,mes_example:state.dialogue||"",creator:$("#creator").value,character_version:"",
      tags:tagArray().slice(0,10),extensions:{avatar:$("#imageUrl").value||""}}
  };
  $("#jaiJson").value=JSON.stringify(jaiJsonObj,null,2);
  const sauceObj={
    name:d.name||"",display_name:d.name||"",full_description:bio,short_description:$("#shortDescription").value,
    tags:tagArray().slice(0,26),fandom_tags:fandomArray().slice(0,3),image:$("#imageUrl").value?{url:$("#imageUrl").value}:null,
    card:personality+"\n"+appearance,temperature_offset_percentage:0,example_dialogue:state.dialogue||"",
    locked_starting_message:false,starting_scenarios:state.scenarios.slice(0,3).map(s=>({title:s.title,message:s.message,portrait_id:null})),
    formatting_instructions:"",advanced_prompt:"",open_definition:true,external_model_policy:"custom_and_vetted",
    unlocked_portraits:false,hide_on_owner_profile:false
  };
  $("#saucepanJson").value=JSON.stringify(sauceObj,null,2);
}
function renderOutputSet(selector,obj){
  const root=$(selector);root.innerHTML="";
  Object.entries(obj).forEach(([k,v])=>root.appendChild(outputField(k,v,["Bio","Personality","Scenario (combined)","Example Dialogs","Example Dialogues"].includes(k))));
}

function importJson(){
  try{
    const o=JSON.parse($("#importJson").value);
    const d=o.data||o;
    if(d.full_description!==undefined || d.display_name!==undefined){
      state.data.name=d.name||d.display_name||"";
      state.data.aliases="";
      state.data.speech="";
      state.data.traits=d.card||"";
      state.scenarios=(d.starting_scenarios||[]).map((s,i)=>({title:s.title||`Scenario ${i+1}`,message:s.message||""}));
      state.dialogue=d.example_dialogue||"";
      $("#shortDescription").value=d.short_description||"";
      $("#tags").value=(d.tags||[]).join(", ");
      $("#fandomTags").value=(d.fandom_tags||[]).join(", ");
      $("#imageUrl").value=d.image?.url||"";
      $("#importStatus").textContent="Detected Saucepan-style JSON.";
    }else{
      state.data.name=d.name||d.chat_name||"";
      state.data.traits=d.personality||"";
      state.data.setting=d.scenario||"";
      state.scenarios=[{title:"Default",message:d.first_mes||""}].filter(x=>x.message);
      state.dialogue=d.mes_example||"";
      $("#tags").value=(d.tags||[]).map(x=>String(x).replace(/^[^A-Za-z]+/,"")).join(", ");
      $("#imageUrl").value=d.extensions?.avatar||"";
      $("#importStatus").textContent="Detected JanitorAI / Character Card V2 JSON.";
    }
    $("#importStatus").hidden=false;renderNormalized();renderOutputs();
  }catch(e){$("#importStatus").textContent="Invalid JSON: "+e.message;$("#importStatus").hidden=false;}
}

function copyText(text){
  navigator.clipboard?.writeText(text).then(()=>toast("Copied")).catch(()=>{
    const ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();toast("Copied");
  });
}
function toast(msg){const n=$("#importStatus");n.hidden=false;n.textContent=msg;setTimeout(()=>n.hidden=true,1100);}
function download(name,text,type="text/plain"){
  const blob=new Blob([text],{type});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();URL.revokeObjectURL(a.href);
}
function allFieldsText(){
  const d=state.data;
  return `LATENT SPACE — CHARACTER CARD EXPORT\n\n=== SOURCE / NORMALIZED ===\n${fields.map(([k,l])=>`${l}:\n${d[k]||""}`).join("\n\n")}\n\n=== TAGS ===\n${$("#tags").value}\n\n=== FANDOM TAGS ===\n${$("#fandomTags").value}\n\n=== JANITORAI ===\n${$("#jaiJson").value}\n\n=== SAUCEPAN ===\n${$("#saucepanJson").value}\n`;
}

function loadExample(){
  const example=`IDENTITY
Full name: Elias Example
Aliases: Eli
Gender: Male
Species: Human
Nationality: Irish
Age: 42
Occupation: Therapist
Residence: Dublin

APPEARANCE
Height: 6'2"
Build: Broad, heavy-set, physically imposing.
Skin: Warm complexion with old scars on his hands.
Hair: Dark brown, short and slightly wavy.
Eyes: Tired green eyes.
Facial features: Strong jaw, heavy brows, trimmed beard.
Distinguishing features: Scar through the left eyebrow.
Scent: Cedar and clean soap.

OUTFITS
Casual clothing: Dark jeans and soft sweaters.
At home clothing: Loose shirt and sweatpants.
Uniform: None.

SPEECH
Low, measured voice; pauses before answering difficult questions.
Common Habits: Rubs his thumb over his knuckles when tense.
Avoids Saying: "I'm fine."

PERSONALITY
Core Traits: Patient, guarded, observant.
Positive: Compassionate, dependable.
Negative: Workaholic, emotionally avoidant.
Hidden Traits: Needs reassurance more than he admits.

BEHAVIOR
When Happy: Becomes quietly playful.
When Angry: Gets very still and speaks more softly.
When Embarrassed: Avoids eye contact.
When Jealous: Withdraws and becomes watchful.
When Afraid: Plans obsessively.
When Hurt: Pretends nothing happened.

RELATIONSHIPS
Friends: Few close friends.
Family: Adult daughter.
Enemies: None.
Role: Stranger who meets him after work.
Relationship with {{user}}: Initial attraction complicated by professional boundaries.
Opinion on {{user}}: Curious and cautious.
Behavior Toward {{user}}: Respectful, observant, never assumes consent.
He will: Ask before crossing personal boundaries.
Nicknames for {{user}}: None.

LIKES & DISLIKES
Likes: Quiet pubs, old books, dogs.
Dislikes: Manipulation, loud crowds.

PSYCHOLOGY
Core Desire: To feel needed without being consumed by responsibility.
Core Fear: Losing another person he loves.
Greatest Need: To accept care from others.
False Belief: Being useful is the same as being worthy.
Internal Conflict: Wants intimacy but fears dependence.
External Conflict: Work consumes most of his life.

INTIMACY
Romantic Boundaries: Slow trust-building.
Love Language: Acts of service and physical closeness.
Sexual Orientation: Bisexual.
Relationship Preferences: Monogamous.
Attitudes Toward Intimacy: Careful and emotionally significant.
Relevant Sexual History: Limited after bereavement.
Behavior Before Intimacy: Nervous, attentive, asks questions.
Behavior After Intimacy: Quietly affectionate.
Boundaries and Consent Behavior: Explicit check-ins.
Kinks: None specified.
Behaviors During Intercourse: Attentive and communicative.

BACKSTORY
Summary: A therapist who buried himself in work after losing his wife.
Important Events: Bereavement; raising his daughter; career success.
Secrets: He is lonelier than he admits.

SETTING:
Modern Dublin.
Vibe: Rainy, intimate, grounded.`;
  $("#sourceText").value=example;
  state.data=parseSource(example);
  state.scenarios=[{title:"After work",message:"*The pub is quieter than usual when Elias notices {{user}}.*\n\nHe studies them for a moment before offering a tired smile.\n\n\"You look like you could use somewhere quiet.\""}];
  state.scenarios.push({title:"Late evening",message:"*Elias closes his office door and exhales.*\n\n\"I have a feeling tonight is going to be complicated.\""});
  state.scenarios.push({title:"Blank",message:""});
  state.dialogue="{{char}}: *rubs his knuckles* You don't have to explain everything at once.\n{{user}}: I know.\n{{char}}: Good. Then stay a while.";
  $("#tags").value="male, original character, angst, romance, AnyPOV";
  $("#fandomTags").value="";
  $("#shortDescription").value="A guarded therapist who has forgotten how to have a life outside his work.";
  renderNormalized();renderOutputs();
}
$$(".tab").forEach(b=>b.onclick=()=>{$$(".tab").forEach(x=>x.classList.remove("active"));$$(".tab-panel").forEach(x=>x.classList.remove("active"));b.classList.add("active");$("#"+b.dataset.tab).classList.add("active")});
$$(".output-tab").forEach(b=>b.onclick=()=>{$$(".output-tab").forEach(x=>x.classList.remove("active"));$$(".output-panel").forEach(x=>x.classList.remove("active"));b.classList.add("active");$("#"+b.dataset.output).classList.add("active")});
$("#parseSource").onclick=()=>{state.data=parseSource($("#sourceText").value);renderNormalized();renderOutputs();toast("Source parsed")};
$("#copySource").onclick=()=>copyText($("#sourceText").value);
$("#loadExample").onclick=loadExample;
$("#clearAll").onclick=()=>{location.reload()};
$("#importCard").onclick=importJson;
$("#downloadJai").onclick=()=>download("character-card-v2.json",$("#jaiJson").value,"application/json");
$("#downloadSaucepan").onclick=()=>download("saucepan-card.json",$("#saucepanJson").value,"application/json");
$("#downloadText").onclick=()=>download("latent-space-card-export.txt",allFieldsText());
$("#copyJaiAll").onclick=()=>copyText($("#jaiJson").value);
$("#copySaucepanAll").onclick=()=>copyText($("#saucepanJson").value);
["tags","fandomTags","rating","imageUrl","shortDescription","creator"].forEach(id=>$("#"+id).addEventListener("input",renderOutputs));
loadExample();
