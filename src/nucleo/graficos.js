/* GRÁFICO DE COLUMNAS: SVG dibujado a tamaño real (se redibuja al cambiar el ancho), con globo al pasar
   el ratón o al llegar con el tabulador. Un solo color; si hay un mes elegido, ese se resalta y el resto en gris.
   data: [{k, lbl (texto del eje), tit (título del globo), v (importe), sel (resaltado)}] */
const AP_FIGS=new Map();
function apNice(x){if(!(x>0))return 1;const p=Math.pow(10,Math.floor(Math.log10(x))),f=x/p;return(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;}
function apColumnas(id,data,opts={}){
  const el=document.getElementById(id);if(!el)return;
  const prev=AP_FIGS.get(id);if(prev)prev.ro.disconnect();
  const draw=()=>apColumnasDibuja(el,data,opts);
  const ro=new ResizeObserver(draw);ro.observe(el);AP_FIGS.set(id,{ro});
  draw();
}
function apColumnasDibuja(el,data,opts){
  const W=el.clientWidth,H=el.clientHeight;if(!W||!H)return;
  const n=data.length,estrecho=W<520;
  const L=estrecho?40:56,R=6,T=20,B=24,pw=W-L-R,ph=H-T-B;
  const vals=data.map(d=>Math.max(0,d.v||0)),max=Math.max(0,...vals);
  if(!n||max<=0){el.innerHTML='<svg role="img" aria-label="Sin gastos en este periodo"><text class="ax" x="'+(W/2)+'" y="'+(H/2)+'" text-anchor="middle">Sin gastos en este periodo</text></svg>';return;}
  const step=apNice(max/(estrecho?2:4)),top=Math.ceil(max/step)*step,y=v=>T+ph-(v/top)*ph;
  const band=pw/n,bw=Math.max(3,Math.min(24,band*0.62)),hayS=data.some(d=>d.sel);
  let s='';
  for(let t=0;t<=top+1e-9;t+=step){const yy=Math.round(y(t))+0.5;s+=`<line class="gl" x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}"/><text class="ax" x="${L-6}" y="${yy+4}" text-anchor="end">${esc(estrecho?N(t/1000,t%1000?1:0)+'k':EK(t))}</text>`;}
  const cada=Math.max(1,Math.ceil(30/band));
  const iMax=vals.indexOf(max),iSel=data.findIndex(d=>d.sel),lbl=new Set([iMax,iSel>=0?iSel:n-1]);
  data.forEach((d,i)=>{
    const x0=L+band*i,cx=x0+band/2,v=vals[i],yt=y(v),h=T+ph-yt,x=cx-bw/2,r=Math.min(4,h,bw/2);
    const path=h>0?`M${x},${T+ph}V${yt+r}Q${x},${yt} ${x+r},${yt}H${x+bw-r}Q${x+bw},${yt} ${x+bw},${yt+r}V${T+ph}Z`:'';
    s+=`<rect class="hit" x="${x0}" y="${T}" width="${band}" height="${ph}" tabindex="0" data-i="${i}" aria-label="${esc(d.tit+': '+E(d.v))}"/>`;
    s+=`<path class="col${hayS&&!d.sel?' de':''}" d="${path}"/>`;
    if(i%cada===0||d.sel)s+=`<text class="ax" x="${cx}" y="${H-6}" text-anchor="middle">${esc(d.lbl)}</text>`;
  });
  [...lbl].filter(i=>i>=0&&vals[i]>0).forEach(i=>{const cx=L+band*i+band/2;s+=`<text class="vl" x="${cx}" y="${y(vals[i])-6}" text-anchor="middle">${esc(EK(data[i].v))}</text>`;});
  el.innerHTML=`<svg role="img" aria-label="${esc(opts.titulo||'Gráfico')}">${s}</svg>`;
  el.querySelectorAll('.hit').forEach(h=>{
    const d=data[+h.dataset.i];
    const show=ev=>apTipShow(ev,E(d.v),d.tit,opts.sub?opts.sub(d):'');
    h.addEventListener('pointermove',show);h.addEventListener('focus',show);
    h.addEventListener('pointerleave',apTipHide);h.addEventListener('blur',apTipHide);
    if(opts.onClick){h.addEventListener('click',()=>opts.onClick(d));h.addEventListener('keydown',e=>{if(e.key==='Enter')opts.onClick(d);});}
  });
}
function apTipShow(ev,valor,titulo,sub){
  const t=document.getElementById('tip');if(!t)return;
  t.innerHTML='';
  const b=document.createElement('b');b.textContent=valor;t.appendChild(b);
  const s=document.createElement('span');s.textContent=titulo;t.appendChild(s);
  if(sub){const s2=document.createElement('div');s2.className='mut';s2.style.fontSize='11px';s2.textContent=sub;t.appendChild(s2);}
  t.hidden=false;
  let x,y;
  if(ev&&ev.clientX!=null&&ev.type!=='focus'){x=ev.clientX;y=ev.clientY;}
  else{const r=ev.target.getBoundingClientRect();x=r.left+r.width/2;y=r.top+r.height/2;}
  const tw=t.offsetWidth,th=t.offsetHeight;
  t.style.left=Math.max(8,Math.min(window.innerWidth-tw-8,x+14))+'px';
  t.style.top=Math.max(8,Math.min(window.innerHeight-th-8,y-th-12))+'px';
}
function apTipHide(){const t=document.getElementById('tip');if(t)t.hidden=true;}
