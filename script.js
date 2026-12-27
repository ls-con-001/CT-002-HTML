const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const state = {
  sauceObj: null,
  jaiObj: null,
  presets: [],
  editingPresetId: null,
  openDefinition: true,
  botRating: 'safe',
  externalModelPolicy: 'internal_only'
};

const clean = v => String(v ?? '').trim();
const tags = v => clean(v).split(/[,;\n]/).map(x => x.trim()).filter(Boolean);

function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}

function markdownToJaiHtml(markdown) {
  let text = String(markdown ?? '').replace(/\r/g, '');
  const codeBlocks = [];
  text = text.replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_, content) => {
    const token = '\\u0000CODE' + codeBlocks.length + '\\u0000';
    codeBlocks.push('<pre><code>' + escapeHtml(content.replace(/\n$/, '')) + '</code></pre>');
    return token;
  });
  text = escapeHtml(text)
    .replace(/\[\[(.+?)\]\]\((https:\/\/saucepan\.ai\/[^)\s]+)\)/g, '<p><a rel="noopener noreferrer" href="$2" target="_blank">$1</a></p>')
    .replace(/\[(.+?)\]\((https?:\/\/[^)\s]+)\)/g, '<a rel="noopener noreferrer" href="$2" target="_blank">$1</a>')
    .replace(/>!([^!\n]+)!</g, '<span style="background-color: rgb(219, 172, 20); color: inherit;">$1</span>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+)__/g, '<em>$1</em>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/_([^_\n]+)_/g, '<u>$1</u>')
    .replace(/~([^~\n]+)~/g, '<del>$1</del>');
  const lines = text.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trimEnd();
    if (!line.trim()) { i++; continue; }
    let m = /^>>(.+?)<<$/.exec(line.trim());
    if (m) { out.push('<p style="text-align: center;">' + m[1] + '</p>'); i++; continue; }
    m = /^>>(.+?)>>$/.exec(line.trim());
    if (m) { out.push('<p style="text-align: right;">' + m[1] + '</p>'); i++; continue; }
    m = /^<<(.+?)<<$/.exec(line.trim());
    if (m) { out.push('<p style="text-align: left;">' + m[1] + '</p>'); i++; continue; }
    m = /^(#{1,6})\s+(.+)$/.exec(line.trim());
    if (m) { const level=m[1].length; out.push('<h'+level+'>'+m[2]+'</h'+level+'>'); i++; continue; }
    m = /^-#\s+(.+)$/.exec(line.trim());
    if (m) { out.push('<p><small>'+m[1]+'</small></p>'); i++; continue; }
    m = /^>\s?(.+)$/.exec(line.trim());
    if (m) { out.push('<blockquote>'+m[1]+'</blockquote>'); i++; continue; }
    if (/^[-*]\s+/.test(line.trim())) {
      const items=[]; while(i<lines.length && /^[-*]\s+/.test(lines[i].trim())) { items.push('<li>'+lines[i].trim().replace(/^[-*]\s+/, '')+'</li>'); i++; }
      out.push('<ul>'+items.join('')+'</ul>'); continue;
    }
    if (/^\d+\.\s+/.test(line.trim())) {
      const items=[]; while(i<lines.length && /^\d+\.\s+/.test(lines[i].trim())) { items.push('<li>'+lines[i].trim().replace(/^\d+\.\s+/, '')+'</li>'); i++; }
      out.push('<ol>'+items.join('')+'</ol>'); continue;
    }
    const para=[line]; i++;
    while(i<lines.length && lines[i].trim() && !/^(#{1,6})\s+/.test(lines[i].trim()) && !/^-#\s+/.test(lines[i].trim()) && !/^>\s?/.test(lines[i].trim()) && !/^[-*]\s+/.test(lines[i].trim()) && !/^\d+\.\s+/.test(lines[i].trim()) && !/^>>.*>>$/.test(lines[i].trim()) && !/^<<.*<<$/.test(lines[i].trim())) { para.push(lines[i].trimEnd()); i++; }
    out.push('<p>'+para.join('<br>')+'</p>');
  }
  let result=out.join('\n');
  codeBlocks.forEach((html,index)=>{ result=result.replace('\\u0000CODE'+index+'\\u0000',html); });
  return result;
}
function notice(id, msg) {
  $(id).textContent = msg;
  $(id).hidden = false;
}

function hide(id) {
  $(id).hidden = true;
}

function copy(text) {
  navigator.clipboard?.writeText(text).catch(() => {
    const t = document.createElement('textarea');
    t.value = text;
    document.body.appendChild(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  });
}

function download(name, text, type = 'application/json') {
  const u = URL.createObjectURL(new Blob([text], {type}));
  const a = document.createElement('a');
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 500);
}

// Source: ls-vault/Assets/Research/Compiled Documents/JanitorAI/jai_tags.md.
// Limited and Limitless are intentionally excluded because they are JAI-only.
const JAI_TAG_DEFINITIONS = Object.freeze([
  {key:'male', label:'Male', saucepan:'male'},
  {key:'female', label:'Female', saucepan:'female'},
  {key:'trans', label:'Trans', saucepan:'trans'},
  {key:'dominant', label:'Dominant', saucepan:'dom'},
  {key:'submissive', label:'Submissive', saucepan:'sub'},
  {key:'switch', label:'Switch', saucepan:'switch'},
  {key:'fictional', label:'Fictional', saucepan:null},
  {key:'oc', label:'OC', saucepan:'oc'},
  {key:'smut', label:'Smut', saucepan:'smut'},
  {key:'game', label:'Game', saucepan:'game'},
  {key:'anime', label:'Anime', saucepan:'anime'},
  {key:'non-human', label:'Non-Human', saucepan:'non_human'},
  {key:'anypov', label:'AnyPOV', saucepan:'any_pov'},
  {key:'malepov', label:'MalePOV', saucepan:'male_pov'},
  {key:'femalepov', label:'FemalePOV', saucepan:'fem_pov'},
  {key:'dead dove', label:'Dead Dove', saucepan:'dead_dove'},
  {key:'fluff', label:'Fluff', saucepan:'fluff'},
  {key:'multiple', label:'Multiple', saucepan:'multiple'},
  {key:'magical', label:'Magical', saucepan:'magical'},
  {key:'villain', label:'Villain', saucepan:'villain'},
  {key:'mlm', label:'MLM', saucepan:'mlm'},
  {key:'wlw', label:'WLW', saucepan:'wlw'},
  {key:'scenario', label:'Scenario', saucepan:'scenario'},
  {key:'hero', label:'Hero', saucepan:'hero'},
  {key:'angst', label:'Angst', saucepan:'angst'},
  {key:'royalty', label:'Royalty', saucepan:'royalty'},
  {key:'monster', label:'Monster', saucepan:'monster'},
  {key:'historical', label:'Historical', saucepan:'historical'},
  {key:'enemies to lovers', label:'Enemies to Lovers', saucepan:'enemies_to_lovers'},
  {key:'non-english', label:'Non-English', saucepan:null},
  {key:'furry', label:'Furry', saucepan:'furry'},
  {key:'demi-human', label:'Demi-Human', saucepan:'demi_human'},
  {key:'giant', label:'Giant', saucepan:'giant'},
  {key:'non-binary', label:'Non-Binary', saucepan:'non_binary'},
  {key:'rpg', label:'RPG', saucepan:'interactive_rpg'},
  {key:'horror', label:'Horror', saucepan:'horror'},
  {key:'monster girl', label:'Monster Girl', saucepan:'monster_girl'},
  {key:'robot', label:'Robot', saucepan:'robot'},
  {key:'comedy', label:'Comedy', saucepan:'comedy'},
  {key:'vampire', label:'Vampire', saucepan:'vampire'},
  {key:'books', label:'Books', saucepan:'books'},
  {key:'pokemon', label:'Pokemon', saucepan:null},
  {key:'alien', label:'Alien', saucepan:'alien'},
  {key:'detective', label:'Detective', saucepan:'detective'},
  {key:'elf', label:'Elf', saucepan:'elf'},
  {key:'political', label:'Political', saucepan:'politics'},
  {key:'openai', label:'OpenAI', saucepan:null},
  {key:'religion', label:'Religion', saucepan:'religion'},
  {key:'sci-fi', label:'Sci-Fi', saucepan:'sci_fi'},
  {key:'philosophical', label:'Philosophical', saucepan:'philosophy'},
  {key:'assistant', label:'Assistant', saucepan:'assistant'}
]);

const JAI_TAG_BY_KEY = new Map(JAI_TAG_DEFINITIONS.map(def => [def.key, def]));
const SAUCEPAN_TO_JAI = Object.freeze(
  Object.fromEntries(
    JAI_TAG_DEFINITIONS
      .filter(def => def.saucepan)
      .map(def => [def.saucepan, def.label])
  )
);

const RATING_HINTS = Object.freeze({
  safe: "The character does not contain sexual themes and descriptions in it's coding",
  mature: "The character contains sexual themes in it's coding only. Violence and Gore descriptions do not apply for this tag according to Saucepan's current guidelines",
  explicit: "The character contains explicit sexual images on its profile"
});

const RATING_FLAGS = Object.freeze({
  safe: {sus:false, very_sus:false},
  mature: {sus:true, very_sus:false},
  explicit: {sus:true, very_sus:true}
});

const POLICY_HINTS = Object.freeze({
  internal_only: "People can only use Saucepan models with this character",
  custom_and_vetted: "People can use Saucepan approved external models with this character",
  vetted_only: "People can only use custom API's and models with this character"
});

const selectedJaiTags = new Set();

function renderJaiTagPicker() {
  const root = $('#jaiTagPicker');
  if (!root) return;
  root.innerHTML = '';

  JAI_TAG_DEFINITIONS.forEach(def => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag-choice';
    button.dataset.tagKey = def.key;
    button.textContent = def.label;
    button.setAttribute('aria-pressed', String(selectedJaiTags.has(def.key)));

    button.onclick = () => {
      if (selectedJaiTags.has(def.key)) {
        selectedJaiTags.delete(def.key);
      } else {
        if (selectedJaiTags.size >= 10) {
          notice('#jaiStatus', 'You can choose a maximum of 10 JanitorAI tags.');
          return;
        }
        selectedJaiTags.add(def.key);
      }

      $('#jaiTags').value = JAI_TAG_DEFINITIONS
        .filter(item => selectedJaiTags.has(item.key))
        .map(item => item.label)
        .join(', ');

      updateJaiTagPicker();
      hide('#jaiStatus');
    };

    root.appendChild(button);
  });

  updateJaiTagPicker();
}

function updateJaiTagPicker() {
  $$('#jaiTagPicker .tag-choice').forEach(button => {
    const active = selectedJaiTags.has(button.dataset.tagKey);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    button.disabled = !active && selectedJaiTags.size >= 10;
  });

  const meta = $('#jaiTagMeta');
  if (meta) meta.textContent = selectedJaiTags.size + ' / 10 selected';
}

function extractSaucepanImageId(value) {
  const text = clean(value);
  if (!text) return null;
  const matches = text.match(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/ig) || [];
  return matches[0] || null;
}

function setRating(value) {
  const next = RATING_FLAGS[value] ? value : 'safe';
  state.botRating = next;
  $('#jaiRating').value = next;

  $$('#jaiRatingPicker button').forEach(button => {
    const active = button.dataset.value === next;
    button.classList.toggle('active', active);
    button.setAttribute('aria-checked', String(active));
  });

  $('#jaiRatingHint').textContent = RATING_HINTS[next];
}

function setPolicy(value) {
  const next = POLICY_HINTS[value] ? value : 'internal_only';
  state.externalModelPolicy = next;
  $('#presetPolicy').value = next;

  $$('#presetPolicyPicker button').forEach(button => {
    const active = button.dataset.value === next;
    button.classList.toggle('active', active);
    button.setAttribute('aria-checked', String(active));
  });

  $('#presetPolicyHint').textContent = POLICY_HINTS[next];
}

function getInitialMessages() {
  return $$('#initialMessages .initial-message-input')
    .map(input => clean(input.value))
    .filter(Boolean);
}

function refreshInitialMessageRows() {
  const rows = $$('#initialMessages .initial-message-row');
  rows.forEach((row, index) => {
    row.querySelector('.initial-message-title').textContent = 'Initial Message ' + (index + 1);
    const remove = row.querySelector('[data-remove-message]');
    if (remove) remove.hidden = rows.length === 1;
  });
}

function addInitialMessage(value = '') {
  const root = $('#initialMessages');
  const row = document.createElement('div');
  row.className = 'initial-message-row';
  row.innerHTML =
    '<div class="initial-message-head">' +
      '<span class="initial-message-title"></span>' +
      '<button type="button" class="ghost remove-message" data-remove-message>Remove</button>' +
    '</div>' +
    '<textarea class="message initial-message-input" required placeholder="Alternative opening message…"></textarea>';

  row.querySelector('.initial-message-input').value = value;

  row.querySelector('[data-remove-message]').onclick = () => {
    row.remove();
    refreshInitialMessageRows();
  };

  root.appendChild(row);
  refreshInitialMessageRows();
}

function setSelectedJaiTags(values) {
  selectedJaiTags.clear();
  const list = Array.isArray(values) ? values : tags(values);

  list.forEach(value => {
    const norm = String(value).trim().toLowerCase();
    const match = JAI_TAG_DEFINITIONS.find(def =>
      def.key === norm || def.label.toLowerCase() === norm
    );
    if (match && selectedJaiTags.size < 10) selectedJaiTags.add(match.key);
  });

  $('#jaiTags').value = JAI_TAG_DEFINITIONS
    .filter(def => selectedJaiTags.has(def.key))
    .map(def => def.label)
    .join(', ');

  updateJaiTagPicker();
}

function convertJaiTagsToSaucepan(value) {
  const source = tags(value);
  const converted = [];
  const unmapped = [];

  source.forEach(tag => {
    const key = tag.toLowerCase();
    const definition = JAI_TAG_BY_KEY.get(key);

    if (!definition) {
      unmapped.push(tag);
      return;
    }

    if (!definition.saucepan) {
      unmapped.push(tag + ' (no direct Saucepan counterpart)');
      return;
    }

    if (!converted.includes(definition.saucepan)) {
      converted.push(definition.saucepan);
    }
  });

  return {tags: converted.slice(0, 10), unmapped};
}

function getPresets() {
  try {
    const raw = localStorage.getItem('ct002_saucepan_presets');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setPresets(presets) {
  state.presets = presets;
  localStorage.setItem('ct002_saucepan_presets', JSON.stringify(presets));
  renderPresetLists();
}

function currentPreset() {
  const id = clean($('#jaiPresetSelect').value);
  return state.presets.find(p => p.id === id) || null;
}

function presetValues() {
  return {
    formatting_instructions: clean($('#presetFormatting').value),
    advanced_prompt: clean($('#presetAdvanced').value),
    open_definition: state.openDefinition,
    external_model_policy: $('#presetPolicy').value
  };
}

function buildSaucepan() {
  const bio = clean($('#jaiBio').value);
  const title = clean($('#jaiTitle').value);
  const imageId = extractSaucepanImageId($('#jaiImage').value);
  const convertedTags = convertJaiTagsToSaucepan($('#jaiTags').value);
  const preset = currentPreset();
  const messages = getInitialMessages();
  const ratingFlags = RATING_FLAGS[state.botRating] || RATING_FLAGS.safe;

  const options = preset ? {
    formatting_instructions: preset.formatting_instructions || '',
    advanced_prompt: preset.advanced_prompt || '',
    open_definition: preset.open_definition !== false,
    external_model_policy: preset.external_model_policy || 'internal_only'
  } : {
    formatting_instructions: '',
    advanced_prompt: '',
    open_definition: true,
    external_model_policy: 'internal_only'
  };

  return {
    name: title,
    display_name: clean($('#jaiChatName').value) || title,
    full_description: bio,
    short_description: bio.replace(/\s+/g, ' ').slice(0, 140),
    tags: convertedTags.tags,
    fandom_tags: [],
    image: imageId ? {id: imageId} : null,
    image_crop_zoom: 1,
    image_crop_x: 0,
    image_crop_y: 0,
    sus: ratingFlags.sus,
    very_sus: ratingFlags.very_sus,
    card: clean($('#jaiPersonality').value),
    temperature_offset_percentage: 0,
    portraits: [],
    example_dialogue: clean($('#jaiExampleDialogs').value),
    locked_starting_message: false,
    starting_scenarios: messages.map((message, index) => ({
      title: index === 0 ? 'Default' : 'Scenario ' + (index + 1),
      message,
      portrait_id: null
    })),
    access_level: 'public',
    formatting_instructions: options.formatting_instructions,
    advanced_prompt: options.advanced_prompt,
    open_definition: options.open_definition,
    hidden_fields: 0,
    external_model_policy: options.external_model_policy
  };
}

function valid() {
  const req = [
    ['jaiTitle', 'Title'],
    ['jaiBio', 'Bio'],
    ['jaiPersonality', 'Personality']
  ];
  const missing = req.filter(([id]) => !clean($('#' + id).value)).map(([, name]) => name);
  if (!selectedJaiTags.size) missing.push('JanitorAI Tags');
  if (!getInitialMessages().length) missing.push('Initial Message');

  if (missing.length) {
    notice('#jaiStatus', 'Required fields missing: ' + missing.join(', '));
    return false;
  }

  if (clean($('#jaiImage').value) && !extractSaucepanImageId($('#jaiImage').value)) {
    notice('#jaiStatus', 'The Image field must contain a Saucepan Image Library UUID or a Saucepan Image Link containing one.');
    return false;
  }

  return true;
}

function renderSaucepan() {
  state.sauceObj = buildSaucepan();
  $('#saucepanOutput').value = JSON.stringify(state.sauceObj, null, 2);
  $('#saucepanResult').hidden = false;

  const converted = convertJaiTagsToSaucepan($('#jaiTags').value);
  if (converted.unmapped.length) {
    notice('#jaiStatus', 'Converted Saucepan tags: ' + (converted.tags.join(', ') || 'none') +
      '. No source-table mapping was available for: ' + converted.unmapped.join(', '));
  } else {
    notice('#jaiStatus', 'Saucepan JSON generated.');
  }
}

function isSaucepan(o) {
  return o && (
    o.full_description !== undefined ||
    o.starting_scenarios !== undefined ||
    o.display_name !== undefined ||
    o.open_definition !== undefined
  );
}

function unwrap(o) {
  return o?.data && isSaucepan(o.data) ? o.data : o;
}

function image(o) {
  if (typeof o.image === 'string') return o.image;
  return o.image?.url || o.image?.id || '';
}

function introPairs(o) {
  const scenarios = Array.isArray(o.starting_scenarios) ? o.starting_scenarios : [];
  const pairs = [];

  if (scenarios.length) {
    scenarios.forEach((s, i) => {
      const title = clean(s?.title) || `Scenario ${i + 1}`;
      const message = clean(s?.message);
      if (message) pairs.push({title, message});
    });
  }

  const rawTitles = Array.isArray(o.title) ? o.title : null;
  const rawMessages = Array.isArray(o.message) ? o.message : null;
  if (rawMessages) {
    pairs.length = 0;
    rawMessages.forEach((message, i) => {
      const title = clean(rawTitles?.[i]) || clean(rawTitles?.[0]) || `Scenario ${i + 1}`;
      if (clean(message)) pairs.push({title, message: clean(message)});
    });
  }

  if (!pairs.length && clean(o.message)) {
    pairs.push({title: clean(o.title) || 'Default', message: clean(o.message)});
  }

  return pairs;
}

function sauceToJai(o) {
  const intros = introPairs(o);
  const saucepanTags = Array.isArray(o.tags) ? o.tags : tags(o.tags);
  return {
    title: clean(o.name || o.display_name),
    chatName: clean(o.display_name || o.name),
    bio: markdownToJaiHtml(o.full_description || ''),
    tags: saucepanTags.map(String).slice(0, 10).map(tag => SAUCEPAN_TO_JAI[tag] || tag).join(', '),
    personality: clean(o.card),
    scenario: intros.map(x => x.title).filter(Boolean).join('\n'),
    initialMessages: intros.map(x => x.message),
    exampleDialogs: clean(o.example_dialogue)
  };
}

function jaiV2(j) {
  return {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: j.title,
      description: markdownToJaiHtml(j.bio),
      personality: j.personality,
      scenario: j.scenario,
      first_mes: markdownToJaiHtml(j.initialMessages?.[0] || ''),
      mes_example: j.exampleDialogs,
      creator: '',
      character_version: '',
      tags: tags(j.tags).slice(0, 10),
      extensions: {avatar: j.image || ''}
    }
  };
}

function field(name, value, full) {
  const e = document.createElement('article');
  e.className = 'output-field' + (full ? ' full' : '');
  e.innerHTML = '<div class="output-field-head"><span class="output-title"></span><button class="copy">COPY</button></div><div class="output-value"></div>';
  e.querySelector('.output-title').textContent = name;
  e.querySelector('.output-value').textContent = value || '—';
  e.querySelector('.copy').onclick = () => copy(value || '');
  return e;
}

function renderJai(j) {
  state.jaiObj = j;
  const root = $('#jaiOutputFields');
  root.innerHTML = '';
  [
    ['Title', j.title],
    ['Chat Name', j.chatName],
    ['Bio', j.bio],
    ['Tags', j.tags],
    ['Personality', j.personality],
    ['Scenario', j.scenario],
    ...j.initialMessages.map((message, i) => ['Initial Message' + (j.initialMessages.length > 1 ? ' ' + (i + 1) : ''), message]),
    ['Example Dialogs', j.exampleDialogs]
  ].forEach(([name,value]) => root.appendChild(field(name,value,['Bio','Personality','Scenario','Example Dialogs'].includes(name) || name.startsWith('Initial Message'))));
  $('#jaiResult').hidden = false;
}

function copyJaiText(j) {
  const parts=[
    'Title: '+j.title,
    'Chat Name: '+j.chatName,
    'Bio:\n'+j.bio,
    'Tags: '+j.tags,
    'Personality:\n'+j.personality,
    'Scenario:\n'+j.scenario
  ];
  j.initialMessages.forEach((message,i)=>parts.push('Initial Message'+(j.initialMessages.length>1?' '+(i+1):'')+':\n'+message));
  parts.push('Example Dialogs:\n'+j.exampleDialogs);
  return parts.join('\n\n');
}

function renderPresetLists() {
  const list = $('#presetList');
  const select = $('#jaiPresetSelect');
  if (!list || !select) return;

  select.innerHTML = '<option value="">Default Saucepan options</option>';
  state.presets.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    select.appendChild(opt);
  });

  list.innerHTML = '';
  if (!state.presets.length) {
    list.innerHTML = '<p class="empty">No presets saved yet.</p>';
    return;
  }

  state.presets.forEach(p => {
    const article = document.createElement('article');
    article.className = 'preset-item';
    article.innerHTML = `
      <div>
        <strong></strong>
        <span class="preset-meta"></span>
      </div>
      <div class="button-row">
        <button class="use">Use</button>
        <button class="edit ghost">Edit</button>
        <button class="download ghost">Download</button>
        <button class="delete ghost">Delete</button>
      </div>`;
    article.querySelector('strong').textContent = p.name;
    article.querySelector('.preset-meta').textContent =
      `${p.external_model_policy} · open_definition: ${p.open_definition}`;
    article.querySelector('.use').onclick = () => {
      $('#jaiPresetSelect').value = p.id;
      document.querySelector('[data-mode="jai2saucepan"]').click();
    };
    article.querySelector('.edit').onclick = () => loadPresetForEdit(p);
    article.querySelector('.download').onclick = () =>
      download(`${safeFileName(p.name)}.json`, JSON.stringify(p, null, 2));
    article.querySelector('.delete').onclick = () => {
      if (!confirm(`Delete preset "${p.name}"?`)) return;
      setPresets(state.presets.filter(x => x.id !== p.id));
      if (state.editingPresetId === p.id) clearPresetForm();
    };
    list.appendChild(article);
  });
}

function safeFileName(name) {
  return clean(name).replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '') || 'preset';
}

function loadPresetForEdit(p) {
  state.editingPresetId = p.id;
  $('#presetName').value = p.name;
  $('#presetFormatting').value = p.formatting_instructions || '';
  $('#presetAdvanced').value = p.advanced_prompt || '';
  setPolicy(p.external_model_policy || 'internal_only');
  setOpenDefinition(p.open_definition !== false);
  notice('#presetStatus', `Editing "${p.name}". Save Preset to update it.`);
}

function clearPresetForm() {
  state.editingPresetId = null;
  $('#presetName').value = '';
  $('#presetFormatting').value = '';
  $('#presetAdvanced').value = '';
  setPolicy('internal_only');
  setOpenDefinition(true);
  hide('#presetStatus');
}

function setOpenDefinition(value) {
  state.openDefinition = Boolean(value);
  $$('#presetOpenDefinition button').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.value === String(state.openDefinition))
  );
}

function savePreset() {
  const name = clean($('#presetName').value);
  if (!name) {
    notice('#presetStatus', 'Preset Name is required.');
    return;
  }

  const values = presetValues();
  const id = state.editingPresetId || `preset_${Date.now()}`;
  const preset = {id, name, ...values};

  const next = state.editingPresetId
    ? state.presets.map(p => p.id === id ? preset : p)
    : [...state.presets, preset];

  try {
    setPresets(next);
    $('#jaiPresetSelect').value = id;
    notice('#presetStatus', `Preset "${name}" saved locally.`);
    state.editingPresetId = id;
  } catch {
    notice('#presetStatus', 'Could not save the preset to this browser\'s local storage.');
  }
}

$$('.mode-tab').forEach(btn => btn.onclick = () => {
  $$('.mode-tab').forEach(x => x.classList.remove('active'));
  $$('.mode-panel').forEach(x => x.classList.remove('active'));
  btn.classList.add('active');
  $('#' + btn.dataset.mode).classList.add('active');
});

$('#jaiForm').onsubmit = e => {
  e.preventDefault();
  hide('#jaiStatus');
  if (valid()) renderSaucepan();
};

$('#copySaucepan').onclick = () =>
  state.sauceObj && copy(JSON.stringify(state.sauceObj, null, 2));

$('#downloadSaucepan').onclick = () =>
  state.sauceObj && download('saucepan-card.json', JSON.stringify(state.sauceObj, null, 2));

$('#convertToJai').onclick = () => {
  let raw;
  try {
    raw = JSON.parse($('#saucepanInput').value);
  } catch (e) {
    notice('#saucepanStatus', 'Invalid JSON: ' + e.message);
    return;
  }

  const o = unwrap(raw);
  if (!isSaucepan(o)) {
    notice('#saucepanStatus', 'This does not look like a Saucepan card JSON.');
    return;
  }

  hide('#saucepanStatus');
  renderJai(sauceToJai(o));
};

$('#formatSaucepan').onclick = () => {
  try {
    const o = unwrap(JSON.parse($('#saucepanInput').value));
    if (!isSaucepan(o)) throw Error('Not a Saucepan card');
    $('#saucepanInput').value = JSON.stringify(o, null, 2);
    notice('#saucepanStatus', 'JSON formatted.');
    setTimeout(() => hide('#saucepanStatus'), 1000);
  } catch (e) {
    notice('#saucepanStatus', 'Invalid Saucepan JSON: ' + e.message);
  }
};

$('#clearSaucepanInput').onclick = () => {
  $('#saucepanInput').value = '';
  $('#jaiResult').hidden = true;
  hide('#saucepanStatus');
};

$('#copyJai').onclick = () => {
  if (state.jaiObj) copy(copyJaiText(state.jaiObj));
};

$('#downloadJaiText').onclick = () =>
  state.jaiObj && download('janitorai-fields.txt', copyJaiText(state.jaiObj), 'text/plain');

$('#presetOpenDefinition').querySelectorAll('button').forEach(btn =>
  btn.onclick = () => setOpenDefinition(btn.dataset.value === 'true')
);



const ACCESS_KEY = 'ct002_accessibility';

function getAccessibilitySettings() {
  try {
    const raw = localStorage.getItem(ACCESS_KEY);
    const value = raw ? JSON.parse(raw) : {};
    return {
      textSize: Math.min(150, Math.max(100, Number(value.textSize) || 100)),
      highContrast: value.highContrast === true,
      reduceMotion: value.reduceMotion === true
    };
  } catch {
    return {textSize:100, highContrast:false, reduceMotion:false};
  }
}

function applyAccessibility(settings) {
  document.documentElement.style.setProperty('--access-scale', String(settings.textSize / 100));
  document.documentElement.classList.toggle('high-contrast', settings.highContrast);
  document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion);

  $('#textSizeSlider').value = String(settings.textSize);
  $('#textSizeValue').textContent = settings.textSize + '%';

  $$('#highContrastSwitch button').forEach(button => {
    const active = button.dataset.value === String(settings.highContrast);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });

  $$('#reduceMotionSwitch button').forEach(button => {
    const active = button.dataset.value === String(settings.reduceMotion);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function saveAccessibility(settings) {
  localStorage.setItem(ACCESS_KEY, JSON.stringify(settings));
  applyAccessibility(settings);
}

function updateAccessibility(partial) {
  saveAccessibility({...getAccessibilitySettings(), ...partial});
}

// Remember which control opened the dialog so focus can return to it on close.
let accessibilityOpener = null;

function accessibilityFocusables() {
  return $$('#accessibilityModal button, #accessibilityModal input, #accessibilityModal [tabindex]:not([tabindex="-1"])')
    .filter(el => !el.disabled);
}

function openAccessibility() {
  const modal = $('#accessibilityModal');
  if (!modal) return;
  accessibilityOpener = document.activeElement;
  modal.hidden = false;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  $('#accessibilityOpen')?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('modal-open');
  $('#accessibilityClose').focus();
}

function closeAccessibility() {
  const modal = $('#accessibilityModal');
  if (!modal) return;
  modal.hidden = true;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  $('#accessibilityOpen')?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('modal-open');
  if (accessibilityOpener && typeof accessibilityOpener.focus === 'function') {
    accessibilityOpener.focus();
  }
  accessibilityOpener = null;
}

$('#accessibilityOpen').onclick = openAccessibility;
$('#accessibilityClose').onclick = closeAccessibility;

$('#accessibilityModal').addEventListener('click', event => {
  if (event.target === $('#accessibilityModal')) closeAccessibility();
});

// Keyboard handling while the dialog is open: Escape closes it, and Tab / Shift+Tab
// cycle inside the dialog so focus cannot wander onto the page behind it.
document.addEventListener('keydown', event => {
  const modal = $('#accessibilityModal');
  if (!modal || modal.hidden) return;

  if (event.key === 'Escape') {
    closeAccessibility();
    return;
  }
  if (event.key !== 'Tab') return;

  const items = accessibilityFocusables();
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;

  if (event.shiftKey && (active === first || !modal.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !modal.contains(active))) {
    event.preventDefault();
    first.focus();
  }
});

$('#textSizeSlider').oninput = event =>
  updateAccessibility({textSize: Number(event.target.value)});

$('#highContrastSwitch').querySelectorAll('button').forEach(button =>
  button.onclick = () => updateAccessibility({highContrast: button.dataset.value === 'true'})
);

$('#reduceMotionSwitch').querySelectorAll('button').forEach(button =>
  button.onclick = () => updateAccessibility({reduceMotion: button.dataset.value === 'true'})
);

$('#accessibilityReset').onclick = () =>
  saveAccessibility({textSize:100, highContrast:false, reduceMotion:false});

$('#accessibilityModal').hidden = true;
$('#accessibilityModal').classList.remove('is-open');
$('#accessibilityModal').setAttribute('aria-hidden', 'true');
applyAccessibility(getAccessibilitySettings());

$('#jaiRatingPicker').querySelectorAll('button').forEach(button =>
  button.onclick = () => setRating(button.dataset.value)
);

$('#presetPolicyPicker').querySelectorAll('button').forEach(button =>
  button.onclick = () => setPolicy(button.dataset.value)
);

$('#addInitialMessage').onclick = () => addInitialMessage('');

renderJaiTagPicker();
setRating('safe');
setPolicy('internal_only');
refreshInitialMessageRows();

$('#savePreset').onclick = savePreset;
$('#newPreset').onclick = clearPresetForm;

state.presets = getPresets();
renderPresetLists();
setOpenDefinition(true);

$('#clearAll')?.addEventListener('click', () => location.reload());
