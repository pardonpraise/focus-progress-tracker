/* IndexedDB wrapper. Stores: blocks, logs, goals, settings (all keyPath 'id'). */
const DB=(()=>{let d;const S=['blocks','logs','goals','settings'];
const open=()=>d?Promise.resolve(d):new Promise((res,rej)=>{const r=indexedDB.open('focus2027',1);r.onupgradeneeded=()=>S.forEach(s=>r.result.createObjectStore(s,{keyPath:'id'}));r.onsuccess=()=>{d=r.result;res(d)};r.onerror=()=>rej(r.error)});
const tx=async(s,m,f)=>{const db=await open();return new Promise((res,rej)=>{const t=db.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
return{stores:S,all:s=>tx(s,'readonly',o=>o.getAll()),get:(s,id)=>tx(s,'readonly',o=>o.get(id)),put:(s,v)=>tx(s,'readwrite',o=>o.put(v)),del:(s,id)=>tx(s,'readwrite',o=>o.delete(id)),
uid:()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7)}})();
