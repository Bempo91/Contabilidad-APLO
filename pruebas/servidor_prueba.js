/* SERVIDOR DE PRUEBA: imita en este ordenador lo que la app usa de Supabase, para probar el modo «varias personas» sin
   internet y sin datos reales.
   - PostgreSQL local (el de /usr/lib/postgresql) con pruebas/supabase_simulado.sql (lo que Supabase ya trae: papeles,
     auth.users, auth.uid(), storage.objects) y, encima, el código de la app (AP_SRV_SQL, el mismo que pega el usuario).
   - PostgREST (pruebas/librerias/bin/postgrest; se descarga la primera vez) para /rest/v1, como en Supabase.
   - Una pasarela en Node que hace de «Auth» (crear usuario, entrar, renovar la sesión: JWT como los de Supabase) y de
     «Storage» (subir y bajar facturas: los permisos los comprueba PostgreSQL con las mismas reglas que en Supabase; los
     bytes quedan en memoria) y reenvía /rest/v1 a PostgREST.
   Si no hay PostgreSQL en el ordenador, devuelve null y las pruebas del servidor se omiten. */
const fs=require('fs'),path=require('path'),http=require('http'),net=require('net'),crypto=require('crypto');
const{execFileSync,spawn}=require('child_process');
const PR=__dirname,TMP=path.join(PR,'tmp'),LIBS=path.join(PR,'librerias');
const PGRST=path.join(LIBS,'bin','postgrest');
const PGRST_URL='https://github.com/PostgREST/postgrest/releases/download/v12.2.3/postgrest-v12.2.3-linux-static-x64.tar.xz';
const PG_PUERTO=55432,PG_DIR=path.join(TMP,'pg'),PG_DATA=path.join(PG_DIR,'data');
const SECRETO='clave-de-prueba-para-firmar-los-jwt-0123456789',CLAVE='sb_publishable_prueba';

function pgBin(){
  const base='/usr/lib/postgresql';if(!fs.existsSync(base))return null;
  const v=fs.readdirSync(base).filter(x=>fs.existsSync(path.join(base,x,'bin','pg_ctl'))).sort((a,b)=>b-a)[0];
  return v?path.join(base,v,'bin'):null;
}
/* PostgreSQL no arranca como root: entonces se usa el usuario «nobody» */
const ROOT=process.getuid&&process.getuid()===0;
function comoPg(bin,args,opc){
  if(!ROOT)return execFileSync(bin,args,Object.assign({stdio:'pipe'},opc));
  const q=a=>"'"+String(a).replace(/'/g,"'\\''")+"'";
  return execFileSync('su',['nobody','-s','/bin/bash','-c',[bin,...args].map(q).join(' ')],Object.assign({stdio:'pipe'},opc));
}
function pgArrancado(bin){try{comoPg(path.join(bin,'pg_ctl'),['-D',PG_DATA,'status']);return true;}catch(_){return false;}}
function pgArrancar(bin){
  if(pgArrancado(bin))return false;
  fs.mkdirSync(PG_DIR,{recursive:true});
  if(ROOT){execFileSync('chown',['-R','nobody',PG_DIR]);}
  if(!fs.existsSync(path.join(PG_DATA,'PG_VERSION')))comoPg(path.join(bin,'initdb'),['-D',PG_DATA,'-U','postgres','-A','trust','--no-sync']);
  comoPg(path.join(bin,'pg_ctl'),['-D',PG_DATA,'-l',path.join(PG_DIR,'registro.log'),'-w','-o',`-p ${PG_PUERTO} -k ${PG_DIR} -c listen_addresses=127.0.0.1 -c fsync=off`,'start']);
  return true;
}
function postgrestBin(){
  if(fs.existsSync(PGRST))return PGRST;
  fs.mkdirSync(path.dirname(PGRST),{recursive:true});
  const tar=path.join(TMP,'postgrest.tar.xz');
  console.log('    (descargando PostgREST, solo la primera vez)');
  execFileSync('curl',['-sSL','-o',tar,PGRST_URL],{stdio:'inherit'});
  execFileSync('tar',['-xJf',tar,'-C',path.dirname(PGRST)]);
  return fs.existsSync(PGRST)?PGRST:null;
}
function puertoLibre(){return new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));});});}
const b64u=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url');
function jwt(u){
  const ahora=Math.floor(Date.now()/1000);
  const cuerpo=b64u({alg:'HS256',typ:'JWT'})+'.'+b64u({sub:u.id,email:u.email,role:'authenticated',aud:'authenticated',iat:ahora,exp:ahora+3600});
  return cuerpo+'.'+crypto.createHmac('sha256',SECRETO).update(cuerpo).digest('base64url');
}
function leerJwt(t){
  const p=String(t||'').split('.');if(p.length!==3)return null;
  const firma=crypto.createHmac('sha256',SECRETO).update(p[0]+'.'+p[1]).digest('base64url');
  if(firma!==p[2])return null;
  try{const c=JSON.parse(Buffer.from(p[1],'base64url').toString());return c.exp>Date.now()/1000?c:null;}catch(_){return null;}
}

async function arrancarServidor(appSql){
  const bin=pgBin();if(!bin)return null;
  const prest=postgrestBin();if(!prest)return null;
  let pg;try{pg=require(path.join(LIBS,'node_modules','pg'));}catch(_){return null;}
  const arrancadoAqui=pgArrancar(bin);
  /* una base de datos nueva en cada prueba */
  const adm=new pg.Client({host:'127.0.0.1',port:PG_PUERTO,user:'postgres',database:'postgres'});await adm.connect();
  await adm.query('drop database if exists aplo_prueba with (force)');await adm.query('create database aplo_prueba');await adm.end();
  const pool=new pg.Pool({host:'127.0.0.1',port:PG_PUERTO,user:'postgres',database:'aplo_prueba',max:4});
  await pool.query(fs.readFileSync(path.join(PR,'supabase_simulado.sql'),'utf8'));
  await pool.query(appSql);
  await pool.query(appSql);   // el usuario puede pegarlo dos veces: no debe fallar
  /* PostgREST */
  const pPrest=await puertoLibre(),conf=path.join(TMP,'postgrest.conf');
  fs.writeFileSync(conf,`db-uri = "postgres://authenticator:prueba@127.0.0.1:${PG_PUERTO}/aplo_prueba"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "${SECRETO}"\nserver-host = "127.0.0.1"\nserver-port = ${pPrest}\nlog-level = "crit"\n`);
  const hijo=spawn(prest,[conf],{stdio:['ignore','ignore','pipe']});let errPrest='';hijo.stderr.on('data',d=>{errPrest+=d;});
  for(let i=0;i<100;i++){try{const r=await fetch(`http://127.0.0.1:${pPrest}/`);if(r.status<500)break;}catch(_){}await new Promise(r=>setTimeout(r,100));
    if(i===99)throw new Error('PostgREST no arranca: '+errPrest);}
  /* la pasarela (Auth + Storage + /rest/v1) */
  const refrescos=new Map(),archivos=new Map();let peticiones=0;
  const sesion=u=>{const r=crypto.randomBytes(16).toString('hex');refrescos.set(r,u);
    return{access_token:jwt(u),token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:r,user:{id:u.id,email:u.email}};};
  async function comoUsuario(claims,fn){
    const c=await pool.connect();
    try{await c.query('begin');await c.query('set local role authenticated');await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims)]);
      const r=await fn(c);await c.query('commit');return r;}
    catch(e){await c.query('rollback').catch(()=>{});throw e;}finally{c.release();}
  }
  const srv=http.createServer(async(req,res)=>{
    peticiones++;
    const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers':req.headers['access-control-request-headers']||'*','Access-Control-Expose-Headers':'*'};
    const json=(st,o)=>{res.writeHead(st,Object.assign({'Content-Type':'application/json'},cors));res.end(o===undefined?'':JSON.stringify(o));};
    if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end();}
    const trozos=[];for await(const t of req)trozos.push(t);const cuerpo=Buffer.concat(trozos);
    if(req.headers.apikey!==CLAVE)return json(401,{message:'Invalid API key'});
    const u=new URL(req.url,'http://x'),ruta=u.pathname;
    const claims=leerJwt((req.headers.authorization||'').replace(/^Bearer /,''));
    try{
      if(ruta==='/auth/v1/settings')return json(200,{external:{email:true},disable_signup:false,mailer_autoconfirm:true});
      if(ruta==='/auth/v1/signup'){
        const b=JSON.parse(cuerpo.toString()||'{}'),email=String(b.email||'').toLowerCase();
        if(String(b.password||'').length<6)return json(422,{code:422,error_code:'weak_password',msg:'Password should be at least 6 characters.'});
        const ya=await pool.query('select 1 from auth.users where email=$1',[email]);
        if(ya.rowCount)return json(422,{code:422,error_code:'user_already_exists',msg:'User already registered'});
        const r=await pool.query('insert into auth.users(email,pass) values($1,$2) returning id,email',[email,String(b.password)]);
        return json(200,sesion(r.rows[0]));
      }
      if(ruta==='/auth/v1/token'){
        const b=JSON.parse(cuerpo.toString()||'{}');
        if(u.searchParams.get('grant_type')==='password'){
          const r=await pool.query('select id,email from auth.users where email=$1 and pass=$2',[String(b.email||'').toLowerCase(),String(b.password||'')]);
          if(!r.rowCount)return json(400,{error:'invalid_grant',error_description:'Invalid login credentials'});
          return json(200,sesion(r.rows[0]));
        }
        const us=refrescos.get(b.refresh_token);if(!us)return json(400,{error:'invalid_grant',error_description:'Invalid Refresh Token'});
        refrescos.delete(b.refresh_token);return json(200,sesion(us));
      }
      if(ruta==='/auth/v1/logout'){return json(204);}
      if(ruta.startsWith('/storage/v1/object/')){
        if(!claims)return json(400,{statusCode:'403',error:'Unauthorized',message:'Invalid JWT'});
        const bajar=ruta.startsWith('/storage/v1/object/authenticated/');
        const resto=decodeURIComponent(ruta.replace(bajar?'/storage/v1/object/authenticated/':'/storage/v1/object/',''));
        const bucket=resto.split('/')[0],nombre=resto.slice(bucket.length+1);
        if(bajar){
          const r=await comoUsuario(claims,c=>c.query('select 1 from storage.objects where bucket_id=$1 and name=$2',[bucket,nombre]));
          const b=archivos.get(resto);if(!r.rowCount||!b)return json(400,{statusCode:'404',error:'not_found',message:'Object not found'});
          res.writeHead(200,Object.assign({'Content-Type':b.tipo},cors));return res.end(b.datos);
        }
        await comoUsuario(claims,c=>c.query(`insert into storage.objects(bucket_id,name,owner) values($1,$2,$3)
          on conflict(bucket_id,name) do update set owner=excluded.owner`,[bucket,nombre,claims.sub]));
        archivos.set(resto,{datos:cuerpo,tipo:req.headers['content-type']||'application/octet-stream'});
        return json(200,{Key:resto});
      }
      if(ruta.startsWith('/rest/v1/')){
        const h={};for(const k of['authorization','content-type','prefer','accept'])if(req.headers[k])h[k]=req.headers[k];
        if(!claims)delete h.authorization;
        const r=await fetch(`http://127.0.0.1:${pPrest}`+req.url.replace('/rest/v1',''),{method:req.method,headers:h,body:cuerpo.length?cuerpo:undefined});
        const t=Buffer.from(await r.arrayBuffer());
        res.writeHead(r.status,Object.assign({'Content-Type':r.headers.get('content-type')||'application/json'},cors));return res.end(t);
      }
      return json(404,{message:'no existe: '+ruta});
    }catch(e){
      const rls=/row-level security|permission denied|sin permiso/i.test(e.message);
      return json(rls?403:500,{statusCode:rls?'403':'500',error:rls?'Unauthorized':'error',message:e.message});
    }
  });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+srv.address().port;
  return{
    url,clave:CLAVE,archivos,
    peticiones:()=>peticiones,
    sql:(q,p)=>pool.query(q,p).then(r=>r.rows),
    /* lo que vería una persona si preguntara directamente al servidor (sin la app) */
    async rest(email,pass,ruta,opc={}){
      let tok=null;
      if(email){const r=await fetch(url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:CLAVE,'Content-Type':'application/json'},body:JSON.stringify({email,password:pass})});tok=(await r.json()).access_token;}
      const h=Object.assign({apikey:CLAVE,'Content-Type':'application/json'},tok?{Authorization:'Bearer '+tok}:{});
      const r=await fetch(url+ruta,{method:opc.m||(opc.body?'POST':'GET'),headers:Object.assign(h,opc.h||{}),body:opc.body});
      const t=await r.text();let j=null;try{j=JSON.parse(t);}catch(_){j=t;}return{st:r.status,j};
    },
    async parar(){
      await new Promise(r=>srv.close(r));hijo.kill();await pool.end();
      if(arrancadoAqui){try{comoPg(path.join(bin,'pg_ctl'),['-D',PG_DATA,'-m','fast','stop']);}catch(_){}}
    }
  };
}
module.exports={arrancarServidor};
