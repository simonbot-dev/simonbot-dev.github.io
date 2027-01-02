(()=>{const BASE="/torch-matrix",DAY="2027-01-02";

const SYSTEMS = { linux: 'Linux', arm: 'Linux on ARM', win: 'Windows', mac: 'Mac with Apple chip', macintel: 'Mac with Intel chip' };
const label = (b) => (b === 'pypi' ? 'PyPI' : b === 'cpu' ? 'CPU only' : b === 'xpu' ? 'Intel GPU' : b[0] === 'c' ? `CUDA ${b.slice(2, -1)}.${b.slice(-1)}` : `ROCm ${b.slice(4)}`);
const ord = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const range = (l) => { const s = [...new Set(l)].sort(ord), out = []; for (const p of s) { const r = out[out.length - 1]; if (r && +r[r.length - 1].split('.')[1] + 1 === +p.split('.')[1]) r.push(p); else out.push([p]); } return out.map((r) => (r.length > 2 ? `${r[0]} to ${r[r.length - 1]}` : r.join(' and '))).join(', '); };
const command = (v, b, g, tool = 'pip') => { const x = g[3] === 'extra' ? `+${b}` : ''; return `${tool === 'uv' ? 'uv pip' : 'pip'} install torch==${v}${x}${g[1] ? ` torchvision==${g[1]}${x}` : ''}${g[2] ? ` torchaudio==${g[2]}${x}` : ''}${b === 'pypi' ? '' : ` --${g[3] === 'extra' ? 'extra-' : ''}index-url https://download.pytorch.org/whl/${b}${tool === 'uv' && g[3] === 'extra' ? ' --index-strategy unsafe-best-match' : ''}`}`; };
/** Groups of one torch and build that match the chosen system and Python ('' = any). */
const match = (t, b, sys, py) => Object.entries((t && t.b[b]) || {}).filter(([s]) => !sys || s === sys).flatMap(([s, l]) => l.filter((g) => !py || g[0].includes(py)).map((g) => [s, g]));
const pythons = (t, sys) => [...new Set(Object.values(t.b).flatMap((x) => Object.entries(x).filter(([s]) => !sys || s === sys).flatMap(([, l]) => l.flatMap((g) => g[0]))))].sort(ord);

/** The build next to the one asked for: the highest below it with the same main number, else the lowest above. */
const closest = (l, tag) => { const n = (x) => label(x).split(' ')[1], same = l.filter((x) => /^(cu|ro)/.test(x) && x.slice(0, 2) === tag.slice(0, 2) && n(x).split('.')[0] === n(tag).split('.')[0]).sort((a, b) => ord(n(a), n(b))); return same.filter((x) => ord(n(x), n(tag)) <= 0).pop() || same[0]; };
/** What someone typed ("pip install torch==2.1.0+cu118 ...") → why nothing was found and what to type instead. */
function explain(d, { text = '', sys = 'linux', py = '' }) {
  const all = d.torch, by = (v) => all.find((t) => t.v === v), say = [], S = SYSTEMS[sys];
  const ask = {}; for (const m of text.matchAll(/\b(torchvision|torchaudio|torch)\s*={2,3}\s*([\d.]+)(?:\+([\w.]+))?/gi)) ask[m[1].toLowerCase()] = { v: m[2].replace(/\.$/, ''), tag: m[3] }; 
  const url = /whl\/(?:nightly\/)?(cu\d+|cpu|xpu|rocm[\d.]+)/.exec(text), tag = (ask.torch && ask.torch.tag) || (url && url[1]) || (Object.values(ask).find((x) => x.tag) || {}).tag || null, extra = /--extra-index-url|-f\s|--find-links/.test(text);
  let v = ask.torch && ask.torch.v; if (v && !by(v) && by(`${v}.0`)) v = `${v}.0`;
  const best = (list, b, any) => { if (!any) return best(list, b, 1) || best(list, b, 2); for (const t of list) { const hit = (b ? [b] : ['pypi', ...Object.keys(t.b)]).map((x) => [x, match(t, x, sys, py)[0]]).find((x) => x[1] && (any === 2 || x[1][1][1])); if (hit) return { v: t.v, b: hit[0], g: hit[1][1] }; } return null; };
  const give = (x) => (x ? { v: x.v, b: x.b, cmd: command(x.v, x.b, x.g), py: range(x.g[0]) } : null);
  if (text.trim() && !/torch/i.test(text)) return { say: ['This tool only knows torch, torchvision and torchaudio.'], fix: null };
  if (!v) for (const p of ['torchvision', 'torchaudio']) if (ask[p] && !v) { const k = p === 'torchvision' ? 1 : 2, t = all.find((x) => Object.values(x.b).some((y) => Object.values(y).some((l) => l.some((g) => g[k] === ask[p].v)))); if (t) { v = t.v; say.push(`${p} ${ask[p].v} belongs to torch ${v}.`); } else say.push(`We know no ${p} ${ask[p].v} that goes with a torch release.`); }
  if (!v) { const b = best(all, tag); say.push(ask.torch || Object.keys(ask).length ? '' : 'No version named, so pip looks for the newest one.'); if (py && !best(all, null)) say.push(`No torch release has a file for Python ${py} on ${S}.`); return { say: say.filter(Boolean), fix: give(b || best(all, null)) }; }
  const t = by(v);
  if (v === '1.8.2') return { say: ['torch 1.8.2 was a long-term release that never reached PyPI. It has an address of its own, download.pytorch.org/whl/lts/1.8/, which this site does not read.'], fix: give(best([by('1.8.1')].filter(Boolean), tag) || null) };
  if (!t) { const near = all.reduce((a, x) => (ord(x.v, v) >= 0 ? x : a), all[0]); say.push(`There is no torch ${v}.${near ? ` The closest release after it is ${near.v}.` : ''}`); return { say, fix: give(best([near, ...all], tag) || best(all, null)) }; }
  const old = all.filter((x) => ord(x.v, v) < 0), up = all.filter((x) => ord(x.v, v) > 0).reverse(), near = (b) => best([...up, ...old], b);
  if (py && !pythons(t, '').includes(py)) { const l = pythons(t, ''); say.push(`torch ${v} has no file for Python ${py}. It was built for Python ${range(l)}.`); return { say, fix: give(near(tag) || near(null)), other: `Or keep torch ${v} and use Python ${l[l.length - 1]}.` }; }
  if (!pythons(t, sys).length) { say.push(`torch ${v} has no file for ${S}.`); return { say, fix: give(near(tag) || near(null)) }; }
  if (tag && !t.b[tag]) { const l = Object.keys(t.b).filter((x) => x[0] === 'c' && x !== 'cpu').map((x) => label(x).slice(5)); say.push(`torch ${v} was never built for ${label(tag)}.${l.length ? ` Its CUDA builds are ${l.join(', ')}.` : ''}`); const same = best([t], closest(Object.keys(t.b), tag)) || best([t], null), n = near(tag); return { say, fix: give(same), other: n ? `For ${label(tag)} the closest release is torch ${n.v}.` : '' }; }
  if (tag && !match(t, tag, sys, '').length) { say.push(`The ${label(tag)} build of torch ${v} has no file for ${S}.`); return { say, fix: give(best([t], null)) }; }
  if (py && !match(t, tag || 'pypi', sys, py).length) { say.push(`${tag ? `The ${label(tag)} build of torch ${v}` : `torch ${v} on PyPI`} has no file for Python ${py} on ${S}.`); const o = best([t], null); return { say, fix: give(o || near(tag) || near(null)) }; }
  for (const p of ['torchvision', 'torchaudio']) { const k = p === 'torchvision' ? 1 : 2, a = ask[p]; if (!a) continue; const l = match(t, tag || 'pypi', sys, py).map((x) => x[1][k]).filter(Boolean); if (l.length && !l.includes(a.v)) say.push(`${p} ${a.v} does not belong to torch ${v}. The right one is ${l[0]}.`); else if (!l.length) say.push(`There is no fitting ${p} file in that place for torch ${v}.`); }
  if (ask.torch && ask.torch.tag && !url && !extra) say.push(`Versions with an ending such as +${ask.torch.tag} are not on PyPI. pip has to be told where they are.`);
  if (!say.length) say.push(`These files exist${py ? ` for Python ${py} on ${S}` : ` on ${S}`}. If pip still finds nothing, one of the reasons below applies: a 32-bit Python, a Python inside the environment that is not the one you think, an old pip or an old Linux.`);
  return { say, fix: give(best([t], tag) || best([t], null)) };
}


document.addEventListener('click',async e=>{const b=e.target.closest('.cmd button');if(!b)return;const t=b.parentNode.querySelector('code').textContent;try{await navigator.clipboard.writeText(t);b.textContent='Copied'}catch{const r=document.createRange();r.selectNodeContents(b.parentNode.querySelector('code'));getSelection().removeAllRanges();getSelection().addRange(r);b.textContent='Selected'}setTimeout(()=>{b.textContent='Copy'},1600)});
const $=i=>document.getElementById(i),el=(n,t,c)=>{const e=document.createElement(n);if(t!=null)e.textContent=t;if(c)e.className=c;return e},cmd=t=>{const d=el('div',null,'cmd');const c=el('code');t.split(/(--[a-z-]+)/).forEach((x,i)=>c.append(i%2?el('span',x):x));d.append(c,Object.assign(el('button','Copy'),{type:'button'}));return d},pickd=n=>document.querySelector(`input[name=${n}]:checked`)?.value||'';
const data=()=>data.p||(data.p=fetch(BASE+'/api/matrix.json?'+DAY).then(r=>r.json()));
if($('panel')){(async()=>{
  const d=await data(),lamps=[...document.querySelectorAll('.lamps td a')],by=v=>d.torch.find(t=>t.v===v);
  const near=(v,b,sys,py)=>{const i=d.torch.findIndex(t=>t.v===v),l=[...d.torch.slice(0,i).reverse(),...d.torch.slice(i+1)];return l.find(t=>match(t,b,sys,py).length)};
  let cur=location.hash.slice(1).split('/');if(!by(cur[0])||!by(cur[0]).b[cur[1]])cur=$('panel').dataset.start.split('/');
  const draw=()=>{const sys=pickd('sys'),py=$('py').value,tool=pickd('tool');for(const a of lamps){const t=by(a.dataset.v),m=match(t,a.dataset.b,a.dataset.b==='pypi'?'mac':sys,py);a.classList.toggle('no',!m.length||(a.dataset.b==='pypi'&&!!sys&&sys!=='mac'));if(a.dataset.v===cur[0]&&a.dataset.b===cur[1])a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')}
    const t=by(cur[0]),b=cur[1],s=b==='pypi'?'mac':sys,m=match(t,b,s,py),o=$('read');o.replaceChildren();const head=el('p',null,'say');head.append(el('em','torch '+t.v),', '+(b==='pypi'?'Mac':label(b)));o.append(head);
    if(b==='pypi'&&sys&&sys!=='mac'){o.append(el('p','This column is for Macs. Choose Mac or another column.'));return}
    if(!m.length){const n=near(t.v,b,s,py),x=pythons(t,s);o.append(el('p',!match(t,b,s,'').length?`This build has no file for ${SYSTEMS[s]}.`:`No file for Python ${py}. This build covers Python ${range(match(t,b,s,'').flatMap(z=>z[1][0]))}.`));if(n){const p=el('p','Closest with the same choice: '),a=el('a','torch '+n.v);a.href='#'+n.v+'/'+b;a.onclick=e=>{e.preventDefault();cur=[n.v,b];draw()};p.append(a);o.append(p)}return}
    const seen=new Map;for(const[k,g]of m){const c=command(t.v,b,g,tool),z=seen.get(c)||{g,s:new Map};z.s.set(k,[...(z.s.get(k)||[]),...g[0]]);seen.set(c,z)}
    const list=[...seen].sort((a,c)=>[...c[1].s.values()].flat().length-[...a[1].s.values()].flat().length);
    for(const[c,z]of list.slice(0,2)){head.append('');o.append(el('p',[...z.s].map(([k,l])=>`${SYSTEMS[k]}: Python ${range(l)}`).join('. ')+'.'),cmd(c));if(!z.g[2]&&b!=='pypi'){const l=d.audio[t.v];if(l)o.append(el('p',`This folder has no torchaudio. If you need it, run afterwards: ${tool==='uv'?'uv ':''}pip install torchaudio==${l}`))}}
    if(b!=='pypi'&&label(b)==='CUDA '+t.c&&(!s||s==='linux')){const g=match(t,'pypi','linux',py)[0];if(g){o.append(el('p','On Linux, PyPI has the same CUDA version without the long address:'),cmd(command(t.v,'pypi',g[1],tool)))}}
    const p=el('p'),a=el('a','Everything about torch '+t.v);a.href=BASE+'/torch/'+t.v+'/';p.append(a);o.append(p)};
  for(const a of lamps)a.onclick=e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();cur=[a.dataset.v,a.dataset.b];history.replaceState(null,'','#'+cur.join('/'));draw()};
  for(const i of document.querySelectorAll('#panel input,#panel select'))i.onchange=draw;const ua=navigator.userAgent;if(/Windows/.test(ua))document.querySelector('input[name=sys][value=win]').checked=true;else if(/Macintosh/.test(ua))0;draw()})()}
if($('check')){const go=async()=>{const d=await data(),r=explain(d,{text:$('what').value,sys:$('sys').value,py:$('py').value}),o=$('out');o.replaceChildren();for(const s of r.say)o.append(el('p',s));if(r.fix){o.append(el('p','This line fits:'),cmd(r.fix.cmd))}if(r.other)o.append(el('p',r.other));o.hidden=false};$('check').onsubmit=e=>{e.preventDefault();go()};$('sys').onchange=$('py').onchange=()=>{if(!$('out').hidden)go()}}
})()