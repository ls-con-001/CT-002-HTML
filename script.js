const $ = s => document.querySelector(s),
	$$ = s => [...document.querySelectorAll(s)];
const state = {
	sauceObj: null,
	jaiObj: null
};
const clean = v => String(v ?? '').trim();
const tags = v => clean(v).split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
const escapeHtml = v => String(v ?? '').replace(/[&<>\"]/g, c => ({
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;'
} [c]));

function markdownToJaiHtml(markdown) {
	let t = String(markdown ?? '').replace(/\r/g, ''),
		blocks = [];
	t = t.replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_, c) => {
		let k = `\u0000CB${blocks.length}\u0000`;
		blocks.push(`<pre><code>${escapeHtml(c.replace(/\n$/,''))}</code></pre>`);
		return k
	});
	t = escapeHtml(t).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+)__/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>').replace(/(^|[^_])_([^_\n]+)_(?!_)/g, '$1<em>$2</em>');
	let r = t.split(/\n{2,}/).map(b => /^\u0000CB\d+\u0000$/.test(b.trim()) ? b.trim() : `<p>${b.replace(/\n/g,'<br>')}</p>`).join('\n');
	blocks.forEach((h, i) => r = r.replace(`\u0000CB${i}\u0000`, h));
	return r
}

function notice(id, msg) {
	$(id).textContent = msg;
	$(id).hidden = false
}

function hide(id) {
	$(id).hidden = true
}

function copy(text) {
	navigator.clipboard?.writeText(text).catch(() => {
		let t = document.createElement('textarea');
		t.value = text;
		document.body.appendChild(t);
		t.select();
		document.execCommand('copy');
		t.remove()
	})
}

function download(name, text, type) {
	let u = URL.createObjectURL(new Blob([text], {
			type
		})),
		a = document.createElement('a');
	a.href = u;
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(u), 500)
}

function buildSaucepan() {
	let bio = clean($('#jaiBio').value),
		title = clean($('#jaiTitle').value),
		image = clean($('#jaiImage').value),
		rating = $('#jaiRating').value;
	return {
		name: title,
		display_name: clean($('#jaiChatName').value) || title,
		full_description: bio,
		short_description: bio.replace(/\s+/g, ' ').slice(0, 140),
		tags: tags($('#jaiTags').value).slice(0, 26),
		fandom_tags: [],
		image: image ? {
			url: image
		} : null,
		card: clean($('#jaiPersonality').value),
		temperature_offset_percentage: 0,
		example_dialogue: clean($('#jaiExampleDialogs').value),
		locked_starting_message: false,
		starting_scenarios: [{
			title: 'Default',
			message: clean($('#jaiInitialMessage').value),
			portrait_id: null
		}],
		access_level: 'public',
		formatting_instructions: '',
		advanced_prompt: '',
		open_definition: true,
		hidden_fields: {},
		external_model_policy: 'custom_and_vetted',
		unlocked_portraits: false,
		content_rating: rating
	}
}

function valid() {
	let req = [
			['jaiTitle', 'Title'],
			['jaiBio', 'Bio'],
			['jaiTags', 'Tags'],
			['jaiPersonality', 'Personality'],
			['jaiInitialMessage', 'Initial Message']
		],
		m = req.filter(([i]) => !clean($('#' + i).value)).map(([, n]) => n);
	if (m.length) {
		notice('#jaiStatus', 'Required fields missing: ' + m.join(', '));
		return false
	}
	return true
}

function renderSaucepan() {
	state.sauceObj = buildSaucepan();
	$('#saucepanOutput').value = JSON.stringify(state.sauceObj, null, 2);
	$('#saucepanResult').hidden = false
}

function isSaucepan(o) {
	return o && (o.full_description !== undefined || o.starting_scenarios !== undefined || o.display_name !== undefined || o.open_definition !== undefined)
}

function unwrap(o) {
	return o?.data && isSaucepan(o.data) ? o.data : o
}

function scenarios(o) {
	return Array.isArray(o.starting_scenarios) ? o.starting_scenarios : Array.isArray(o.scenarios) ? o.scenarios : []
}

function image(o) {
	return typeof o.image === 'string' ? o.image : (o.image?.url || '')
}

function sauceToJai(o) {
	let ss = scenarios(o),
		first = ss[0] || {};
	return {
		image: image(o),
		title: clean(o.name || o.display_name),
		chatName: clean(o.display_name || o.name),
		bio: clean(o.full_description),
		tags: (Array.isArray(o.tags) ? o.tags : tags(o.tags)).map(String).slice(0, 10).join(', '),
		contentRating: String(o.content_rating || '').toLowerCase().includes('adult') ? 'Limitless' : (String(o.access_level || '').toLowerCase().includes('adult') ? 'Limitless' : 'Limited'),
		personality: clean(o.card),
		scenario: ss.map((s, i) => {
			let n = clean(s.title) || `Scenario ${i+1}`;
			return clean(s.message) ? `${n}: ${clean(s.message)}` : n
		}).join('\n\n'),
		initialMessage: clean(first.message),
		exampleDialogs: clean(o.example_dialogue)
	}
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
			first_mes: markdownToJaiHtml(j.initialMessage),
			mes_example: j.exampleDialogs,
			creator: '',
			character_version: '',
			tags: tags(j.tags).slice(0, 10),
			extensions: {
				avatar: j.image || ''
			}
		}
	}
}

function field(name, value, full) {
	let e = document.createElement('article');
	e.className = 'output-field' + (full ? ' full' : '');
	e.innerHTML = `<div class="output-field-head"><span class="output-title"></span><button class="copy">COPY</button></div><div class="output-value"></div>`;
	e.querySelector('.output-title').textContent = name;
	e.querySelector('.output-value').textContent = value || '—';
	e.querySelector('.copy').onclick = () => copy(value || '');
	return e
}

function renderJai(j) {
	state.jaiObj = j;
	let root = $('#jaiOutputFields');
	root.innerHTML = '';
	[
		['Image', j.image],
		['Title', j.title],
		['Chat Name', j.chatName],
		['Bio', j.bio],
		['Tags', j.tags],
		['Content Rating', j.contentRating],
		['Personality', j.personality],
		['Scenario', j.scenario],
		['Initial Message', j.initialMessage],
		['Example Dialogs', j.exampleDialogs]
	].forEach(([n, v]) => root.appendChild(field(n, v, ['Bio', 'Personality', 'Scenario', 'Initial Message', 'Example Dialogs'].includes(n))));
	$('#jaiJsonOutput').value = JSON.stringify(jaiV2(j), null, 2);
	$('#jaiResult').hidden = false
}
$$('.mode-tab').forEach(b => b.onclick = () => {
	$$('.mode-tab').forEach(x => x.classList.remove('active'));
	$$('.mode-panel').forEach(x => x.classList.remove('active'));
	b.classList.add('active');
	$('#' + b.dataset.mode).classList.add('active')
});
$$('.rating-option').forEach(b => b.onclick = () => {
	$$('.rating-option').forEach(x => x.classList.remove('active'));
	b.classList.add('active');
	$('#jaiRating').value = b.dataset.rating
});
$('#jaiForm').onsubmit = e => {
	e.preventDefault();
	hide('#jaiStatus');
	if (valid()) renderSaucepan()
};
$('#copySaucepan').onclick = () => state.sauceObj && copy(JSON.stringify(state.sauceObj, null, 2));
$('#downloadSaucepan').onclick = () => state.sauceObj && download('saucepan-card.json', JSON.stringify(state.sauceObj, null, 2), 'application/json');
$('#convertToJai').onclick = () => {
	let raw;
	try {
		raw = JSON.parse($('#saucepanInput').value)
	} catch (e) {
		notice('#saucepanStatus', 'Invalid JSON: ' + e.message);
		return
	}
	let o = unwrap(raw);
	if (!isSaucepan(o)) {
		notice('#saucepanStatus', 'This does not look like a Saucepan card JSON.');
		return
	}
	hide('#saucepanStatus');
	renderJai(sauceToJai(o))
};
$('#formatSaucepan').onclick = () => {
	try {
		let o = unwrap(JSON.parse($('#saucepanInput').value));
		if (!isSaucepan(o)) throw Error('Not a Saucepan card');
		$('#saucepanInput').value = JSON.stringify(o, null, 2);
		notice('#saucepanStatus', 'JSON formatted.');
		setTimeout(() => hide('#saucepanStatus'), 1000)
	} catch (e) {
		notice('#saucepanStatus', 'Invalid Saucepan JSON: ' + e.message)
	}
};
$('#clearSaucepanInput').onclick = () => {
	$('#saucepanInput').value = '';
	$('#jaiResult').hidden = true;
	hide('#saucepanStatus')
};
$('#copyJai').onclick = () => {
	if (!state.jaiObj) return;
	let j = state.jaiObj;
	copy([`Image: ${j.image}`, `Title: ${j.title}`, `Chat Name: ${j.chatName}`, `Bio:\n${j.bio}`, `Tags: ${j.tags}`, `Content Rating: ${j.contentRating}`, `Personality:\n${j.personality}`, `Scenario:\n${j.scenario}`, `Initial Message:\n${j.initialMessage}`, `Example Dialogs:\n${j.exampleDialogs}`].join('\n\n'))
};
$('#downloadJai').onclick = () => state.jaiObj && download('janitorai-character-card-v2.json', JSON.stringify(jaiV2(state.jaiObj), null, 2), 'application/json');
$('#clearAll').onclick = () => location.reload();
