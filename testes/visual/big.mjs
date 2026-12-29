import { abrir } from './cdp.mjs';
const G = Number(process.argv[2]);
const b = await abrir({ largura: 1500, altura: 1250 });
await b.ir('http://localhost:8099/'); await b.espera(2500);
const r = await b.js(`(()=>{
  const L=CRCamadas.LISTAS, base={pele:'#d9a67a',corCabelo:'#6e4424',olhos:'#2f6f4f',corRoupa:'#8b2e2a',fundo:'#2f4a5a',corAcess:'#e0b040',corMaq:'#c2325a',roupa:'tunica'};
  const n0={cabelo:'variant01',rosto:'variant01',olhos:'variant01',sobr:'variant01',nariz:'variant01',boca:'happy01',barba:'nenhuma',oculos:'nenhum',brinco:'nenhum',cabeca:'nenhum',face:'nenhum',pescoco:'nenhum',marcas:[],maq:[]};
  const itens=[]; const G=${G};
  if(G===9) for(const v of L.roupa) itens.push([v,{...base,roupa:v,n:n0},'humano']);
  if(G===1) for(const v of ['variant01','variant02',...L.barbaExtra]) itens.push(['b:'+v,{...base,n:{...n0,barba:v}},'humano']);
  if(G===4) for(const v of L.cabeca.slice(1)) itens.push(['c:'+v,{...base,n:{...n0,cabeca:v,cabelo:'variant18'}},'humano']);
  if(G===2) for(const v of L.face.slice(1)) itens.push(['f:'+v,{...base,n:{...n0,face:v}},'humano']);
  if(G===4) for(const v of L.pescoco.slice(1)) itens.push(['p:'+v,{...base,n:{...n0,pescoco:v}},'humano']);
  if(G===2) for(const v of L.maq) itens.push(['m:'+v,{...base,n:{...n0,maq:[v],cabelo:'variant40'}},'humano']);
  if(G===3) for(const v of L.marcas) itens.push(['x:'+v,{...base,n:{...n0,marcas:[v]}},'humano']);
  if(G===3) for(const [r,e] of [['elfo',''],['anao',''],['meioorc',''],['pequenino',''],['fera','raposa'],['fera','urso'],['fera','coelho'],['fera','cervo'],['fera','coruja'],['fera','dragao'],['fera','tigre']]) itens.push([r+' '+e,{...base,pele:r==='meioorc'?'#7f9a5c':base.pele,n:{...n0,rosto:'variant02',cabelo:'variant13'}},r,e]);
  if(G===5) for(const [rv,cv,rp,rc] of [['variant01','variant01','tunica','humano'],['variant02','variant13','armadura','humano'],['variant03','variant25','vestido','humano'],['variant04','variant40','uniforme','humano'],['variant03','variant18','regata','elfo'],['variant04','variant10','moletom','anao'],['variant02','variant13','uniforme','meioorc'],['variant04','variant30','couro','meioorc'],['variant03','variant05','social','pequenino'],['variant01','variant20','capa','humano'],['variant03','variant33','quimono','humano'],['variant04','variant02','colete','humano']]) itens.push([rv+' '+rp+' '+rc,{...base,pele:rc==='meioorc'?'#7f9a5c':base.pele,roupa:rp,n:{...n0,rosto:rv,cabelo:cv,pescoco:rp==='vestido'?'colar':rp==='colete'?'cachecol':'nenhum'}},rc]);
  if(G===6){ for(const v of ['variant01','variant02','longa','trancada','cavanhaque']) itens.push(['b:'+v,{...base,roupa:'armadura',n:{...n0,barba:v,pescoco:'cachecol',rosto:'variant03'}},'humano']); for(const nm of ['Coruja Wenbar','Raposa Lia','Lobo Garr','Urso Bram','Gato Mio','Texugo Ro','Cervo Alen','Coelho Tic','Rato Zip','Corvo Nox','Dragao Vex','Galinha Coco','Sapo Glu','Cavalo Trovao']) itens.push([nm,null,'humano','',nm]); }
  if(G===9) for(const nm of ['Borin','Lurela','Mestre Aldo','Kaela','Tomas','Yara','Dagna']) itens.push(['npc '+nm, null, 'humano','',nm]);
  if(G===7) for(const v of ['variant28','variant34','variant40','variant36','variant15','variant13',...(L.cabeloExtra||[])]) itens.push([v,{...base,roupa:'vestido',n:{...n0,cabelo:v,rosto:'variant01'}},'humano']);
  if(G===8) for(const v of (L.cabeloExtra||[])) for(const [r,e,m] of [['humano','',['sardas']],['elfo','',['cicatrizolho']],['anao','',['tatuagem']],['meioorc','',['cicatrizbochecha']],['pequenino','',['runas']],['fera','raposa',['pinta']],['fera','coelho',['cicatriztesta']]]) itens.push([v+' '+r+' '+e,{...base,pele:r==='meioorc'?'#7f9a5c':base.pele,n:{...n0,cabelo:v,rosto:'variant02',marcas:m,maq:['delineado']}},r,e]);
  if(G===7) for(const v of (L.cabeloExtra||[])) for(const rv of ['variant02','variant03','variant04']) itens.push([v+' '+rv,{...base,corCabelo:rv==='variant02'?'#14100e':rv==='variant03'?'#d8a752':'#b3412f',roupa:'tunica',n:{...n0,cabelo:v,rosto:rv}},rv==='variant04'?'elfo':'humano']);
  const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99999;background:#222;display:flex;flex-wrap:wrap;gap:4px;padding:6px;align-content:flex-start;overflow:hidden';
  d.innerHTML=itens.map(([t,a,r,e,nm])=>'<div style="width:285px;color:#fff;font:15px sans-serif;text-align:center">'+(nm?npcSVG({nome:nm},285):avatar(a,230,r,e||''))+'<br>'+t+'</div>').join('');
  document.body.appendChild(d); return itens.length;
})()`);
console.log('itens', r); await b.espera(800); await b.foto('big'+G+'.png');
console.log('erros', JSON.stringify(b.erros()).slice(0, 800));
b.fechar();
