(()=>{const store={};const subs={};
const emit=c=>{(subs[c]||[]).forEach(cb=>cb({docs:Object.entries(store[c]||{}).map(([id,d])=>({id,data:()=>d}))}))};
const coll=c=>({onSnapshot(cb){(subs[c]||=[]).push(cb);setTimeout(()=>emit(c),10);return ()=>{}},doc(id){return {async set(d){(store[c]||={})[id]=JSON.parse(JSON.stringify(d));emit(c)},async update(d){const o=((store[c]||={})[id]||={});for(const k in d){if(d[k]===null)delete o[k];else o[k]=JSON.parse(JSON.stringify(d[k]))}emit(c)},async delete(){delete (store[c]||{})[id];emit(c)},async get(){return {data:()=>store[c]?.[id]}}}}});
const db={collection:coll,doc(p){const[c,id]=p.split('/');return coll(c).doc(id)}};
window.__store=store;
const owner=localStorage.getItem('mockOwner')==='1';
window.claude={use:async n=>n==='db'?db:n==='user'?{isOwner:async()=>owner,me:async()=>({name:owner?'Ricardo':'Visitante'})}:null};
// seed a user
store.usuarios={ana:{login:'ana',nome:'Ana Paula',hash:'H',perms:['consulta','relatorio']}};
})();
