import { looks } from './palettes.js';

export const keyRoot = 'jiangting.study.v2';
export const look = id => looks.find(p => p.id === id);
export const clamp = (n,min,max) => Math.max(min, Math.min(max,n));
export let byId = id => document.getElementById(id);
export function bindHost(lookup){byId=lookup}
export const ctx = () => globalThis.SillyTavern.getContext();
export const generating = () => document.body.dataset.generating === 'true' || (byId('mes_stop') && getComputedStyle(byId('mes_stop')).display !== 'none');
// SillyTavern's own top bar drawers. Each can be pinned to the toolbar and opens directly.
export const drawers = {
    stai:'ai-config-button',stapi:'sys-settings-button',stformat:'advanced-formatting-button',stworld:'WI-SP-button',
    stuser:'user-settings-button',stext:'extensions-settings-button',stpersona:'persona-management-button',stchar:'rightNavHolder'
};
export const tools = ['shelf','toc','marks','reading','night','auto','focus','bar',...Object.keys(drawers)];
export const defaults = ['shelf','toc','marks','reading','auto','focus','bar'];
export const range = {
    size:[14,32,.5], line:[1.4,2.6,.05], gap:[0,2,.05], width:[560,1240,10], margin:[10,56,1],
    letter:[0,.18,.01], grain:[0,100,5], weight:[300,700,100], speed:[6,84,2]
};
const enums = {
    prose:['smart','book','card'],
    tint:['native',...looks.map(t=>t.id)],
    plan:['custom','classic','story','chat','write','dusk','clean'],
    pace:['manual','slow','steady','brisk','quick'],
    mode:['novel','scene','talk'],shortcuts:['always','off'],
    font:['song','sans','kai','local'], align:['justify','left'], title:['classic','simple','start'],
    player:['show','fold','hide'], auto:['off','system','clock'], hand:['left','right'],
    art:['match','plain','original',...looks.map(t=>t.id)], paper:['match',...looks.map(t=>t.id)],
    light:looks.filter(t=>!t.dark).map(t=>t.id), dark:looks.filter(t=>t.dark).map(t=>t.id)
};
const bools = ['indent','quote','aside','actors','motion','resume','dockNative','toolFold','readout',
    'hints','drafts','selection','avatar','autoFocus','finish','quietMeta','safeTouch','softRead'];
const actualDefault = {
    tint:'native',plan:'custom',pace:'manual',softRead:true,
    mode:'scene',shortcuts:'always',hints:true,drafts:true,selection:true,
    prose:'smart',avatar:true,autoFocus:false,finish:true,quietMeta:true,safeTouch:true,
    font:'song',quote:true,aside:true,actors:false,grain:100,letter:.027,weight:500,title:'classic',
    align:'justify',art:'match',paper:'match',motion:false,light:'day',dark:'night',auto:'off',
    morning:'07:00',evening:'19:00',player:'show',speed:22,hand:'right',resume:true,readout:true,
    dockNative:false,toolFold:false
};
export function normalize(v={}, full=true) {
    const out=full?{...actualDefault}:{};
    if(!v || typeof v!=='object'||Array.isArray(v))return out;
    for(const [k,[lo,hi]] of Object.entries(range)){
        if(Number.isFinite(v[k]))out[k]=clamp(+v[k].toFixed(3),lo,hi);
    }
    for(const [k,allowed] of Object.entries(enums))if(allowed.includes(v[k]))out[k]=v[k];
    // The writing tools no longer hide between messages.
    if(v.shortcuts==='typing')out.shortcuts='always';
    // Import both global and per-character switches from 2.2.1.
    if(!enums.prose.includes(v.prose)&&typeof v.cardSafe==='boolean')out.prose=v.cardSafe?'card':'smart';
    for(const k of bools)if(typeof v[k]==='boolean')out[k]=v[k];
    for(const k of ['morning','evening'])if(typeof v[k]==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v[k]))out[k]=v[k];
    if(Array.isArray(v.order)){
        const order=[...new Set(v.order.filter(k=>tools.includes(k)))];
        for(const k of ['reading','bar'])if(!order.includes(k))order.push(k);
        if(v.order.includes('hub')&&!order.includes('auto'))order.splice(order.indexOf('bar'),0,'auto');
        out.order=order;
    }
    return out;
}
export function activeLook(p,time=new Date(),systemDark=false){
    if(p.auto==='off')return null;
    if(p.auto==='system')return systemDark?p.dark:p.light;
    const now=String(time.getHours()).padStart(2,'0')+':'+String(time.getMinutes()).padStart(2,'0');
    const am=p.morning,pm=p.evening;
    const isDay=am<pm?now>=am&&now<pm:now>=am||now<pm;
    return isDay?p.light:p.dark;
}
export function read(k,fallback=null) {
    try {return JSON.parse(localStorage.getItem(k))??fallback} catch {return fallback}
}
export function write(k,v) {
    try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}
}
export function forget(k){
    try{localStorage.removeItem(k);return true}catch{return false}
}
export function hash(value) {
    let a=2166136261,b=5381;
    for(let i=0;i<value.length;i++){
        const n=value.charCodeAt(i);
        a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n;
    }
    return (a>>>0).toString(36)+'.'+(b>>>0).toString(36);
}
export function preferenceStore(account, compact, warn){
    const scope=keyRoot+'.'+hash(account);
    const slot=()=>compact.matches?'small':'desk';
    const layouts={};
    for(const s of ['small','desk']){
        const old=read('jiangting.reader.v1.'+s,{});
        layouts[s]=normalize(read(scope+'.'+s,old));
    }
    const key=scope+'.profiles';
    const sanitize=arr=>Array.isArray(arr)?arr.filter(item=>typeof item?.name==='string'&&item.name.trim()&&validLayout(item.layout)).slice(0,12).map(item=>({
        name:item.name.trim().slice(0,28),layout:subset(normalize(item.layout,false)),theme:look(item.theme)?.id,
        cover:look(item.cover)?.id,star:item.star===true
    })):[];

    const flush=(k,v)=>{if(!write(k,v))warn('浏览器未能保存，本次调整仅在本页有效。')};
    // Keep only reading and writing choices per role. Privacy and device controls
    // always remain per browser. Never store the role's literal name.
    const visual=new Set(['font','quote','aside','actors','grain','letter','weight','title','align','art','paper','motion',
        'light','dark','auto','morning','evening','player','size','gap','line','margin','width','indent',
        'avatar','mode','prose','quietMeta','autoFocus','shortcuts','tint','plan',
        'finish','hints','speed','pace','softRead']);
    const subset=value=>Object.fromEntries(Object.entries(value).filter(([k])=>visual.has(k)));
    let profiles=sanitize(read(key,[]));
    let roleKey='',override=null,merged=null,scheme=null;
    function loadRole(){
        const c=ctx();
        const actor=c.groupId!=null&&c.groupId!==''?'g:'+c.groupId:c.characters?.[c.characterId]?.avatar;
        const next=actor?scope+'.role.'+hash(actor)+'.'+slot():'';
        if(next===roleKey)return false;
        roleKey=next;
        const saved=roleKey&&read(roleKey);
        override=saved?.layout?subset(normalize(saved.layout,false)):null;
        scheme=override?look(saved.theme)?.id:null;
        merged=null;return true;
    }
    const get=()=>override?(merged??={...layouts[slot()],...override}):layouts[slot()];
    const saveRole=()=>{merged=null;flush(roleKey,{theme:scheme,layout:override})};
    function link(value,theme){
        if(!roleKey)return;
        if(value){override=subset(get());scheme=look(theme)?.id;saveRole()}
        else{
            if(!forget(roleKey))warn('未能清除角色偏好。');
            override=scheme=merged=null;
        }
    }
    function set(value){
        let v=normalize(value);
        if(override){
            override=subset(v);saveRole();
            v={...Object.fromEntries(Object.entries(v).filter(([k])=>!visual.has(k))),...subset(layouts[slot()])};
        }
        layouts[slot()]=v;flush(scope+'.'+slot(),v);
    }
    // A visual preset must never turn draft retention back on.
    const apply=v=>set({...get(),...subset(v)});
    const shared=layout=>subset(layout);
    function validLayout(v){
        if(!v||typeof v!=='object'||Array.isArray(v))return false;
        const keys=Object.keys(normalize(v,false));
        return keys.some(k=>k!=='drafts');
    }
    function inspect(payload){
        const one=payload?.type==='jiangting-plan'&&payload.version===1;
        const bundle=payload?.type==='jiangting-reading'&&payload.version===2;
        if((!one&&!bundle)||!validLayout(payload.layout))throw Error('请选择江汀书房导出的方案文件。');
        const name=one&&typeof payload.name==='string'?payload.name.trim().slice(0,28):'';
        if(one&&(!name||!Object.keys(subset(normalize(payload.layout,false))).length))throw Error('这份方案缺少名称或排版内容。');
        return {one,name:name||'排版与方案合集',theme:look(payload.theme)?.id,cover:look(payload.cover)?.id,
            layout:one?subset(normalize(payload.layout,false)):shared(normalize(payload.layout,false)),
            profiles:one?[]:sanitize(payload.profiles)};
    }
    function saveProfiles(list){
        if(!write(key,list))throw Error('空间不足，未能保存方案。');
        profiles=list;
    }
    function saveItem(item,i=-1){
        const name=item.name.trim().slice(0,28);
        if(!name)throw Error('请填写方案名称。');
        if(profiles.some((e,n)=>n!==i&&e.name===name))throw Error('已有同名方案，请换个名称。');
        if(i<0&&profiles.length>=12)throw Error('最多保存 12 套方案，可先导出旧方案。');
        const next={...item,name,cover:look(item.cover)?.id,star:item.star===true};
        saveProfiles(i<0?[next,...profiles]:profiles.map((v,n)=>n===i?next:v));
    }
    return {scope,slot,get,loadRole,link,
        target:()=>override?roleKey:scope+'.'+slot(),
        inspect,
        forRole:subset,canLink:()=>Boolean(roleKey),linked:()=>Boolean(override),
        scheme:()=>override&&scheme,
        switchScheme(id){if(override&&look(id)){scheme=id;saveRole()}},
        patch:partial=>set({...get(),...partial}),
        replace:apply,
        resetType(){
            const clean={...get()};
            for(const k of ['font','size','line','gap','indent','width','margin','align','weight','letter','quote','aside','actors','title'])delete clean[k];
            set(clean);
        },
        list:()=>profiles,
        remember(name,theme,cover){
            saveItem({name,layout:shared(get()),theme:look(theme)?.id,cover});
        },
        revise(i,change){
            const item=profiles[i];if(!item)return;
            saveItem({...item,...change},i);
        },
        remove(i){saveProfiles(profiles.filter((v,n)=>i!==n))},
        single(i){
            const item=profiles[i];if(!item)throw Error('方案已变动。');
            return {type:'jiangting-plan',version:1,name:item.name,cover:item.cover,theme:item.theme,layout:subset(item.layout)};
        },
        collect(item,name){
            saveItem({name,cover:item.cover,theme:item.theme,layout:shared(normalize({...get(),...item.layout}))});
        },
        pack(theme){
            return {type:'jiangting-reading',version:2,theme:look(theme)?.id,layout:shared(get()),profiles:profiles.map(v=>({...v,layout:shared(v.layout)}))};
        },
        mergeProfiles(extra){
            const next=[...profiles];
            for(const item of extra){
                if(!next.some(p=>p.name===item.name)&&next.length<12)next.push({...item,layout:shared(item.layout)});
            }
            const count=next.length-profiles.length;
            if(count)saveProfiles(next);
            return count;
        },
        unpack(payload){
            const item=inspect(payload);
            const count=this.mergeProfiles(item.profiles);
            apply({...get(),...item.layout});
            return {theme:item.theme,count};
        }
    }
}
// IndexedDB keeps the user's chosen font in this browser only. Never embed it in a shared profile.
function fontData(database,method,value){
    return new Promise((resolve,reject)=>{
        const open=indexedDB.open(database,1);
        open.onupgradeneeded=()=>open.result.createObjectStore('font');
        open.onerror=()=>reject(open.error);
        open.onblocked=()=>reject(new Error('busy'));
        open.onsuccess=()=>{
            const db=open.result;
            const tx=db.transaction('font',method==='get'?'readonly':'readwrite');
            const store=tx.objectStore('font');
            const op=method==='get'?store.get('current'):method==='put'?store.put(value,'current'):store.delete('current');
            tx.oncomplete=()=>{db.close();resolve(op.result)};
            tx.onabort=()=>{db.close();reject(tx.error)};
        };
    });
}
export function fontStore(scope,onChange,alert){
    let face=null,name='',ticket=0,action=Promise.resolve();
    const hasFont=scope+'.font';
    const queue=(method,file)=>action=action.catch(()=>{}).then(()=>fontData(scope,method,file));
    function replace(next,title){
        if(face)document.fonts.delete(face);
        face=next;name=title;
        if(face)document.fonts.add(face);
    }
    function validate(file){
        if(!file||!file.size||file.size>48*1024*1024||!/\.(?:woff2?|[to]tf)$/i.test(file.name))
            throw Error('请选择 48 MB 以内的 TTF、OTF、WOFF 或 WOFF2 字体。');
    }
    async function load(file){
        validate(file);
        return await new FontFace('JiangtingStudyLocal',await file.arrayBuffer()).load();
    }
    return {
        get name(){return name},
        async restore(){
            const current=++ticket;
            try{
                const saved=read(hasFont);
                let file=saved?await queue('get'):null;
                if(!file&&saved===null&&read('jiangting.reader.v1.hasFont')===1){
                    file=await fontData('jiangting.reader.v1','get');
                }
                if(!file||current!==ticket)return;
                const loaded=await load(file);
                if(current===ticket){replace(loaded,file.name);onChange(false)}
            }catch{if(current===ticket)alert('本地字体无法恢复，可重新导入。')}
        },
        async add(file){
            const current=++ticket;
            try{
                validate(file);
                const loaded=await load(file);
                if(current!==ticket)return;
                replace(loaded,file.name);onChange(true);
                try{await queue('put',file);if(current===ticket&&!write(hasFont,true))throw Error('quota')}
                catch{if(current===ticket)alert('字体已应用，浏览器未能持久保存。')}
            }catch(e){if(current===ticket)alert(e.message.startsWith('请选择')?e.message:'未能载入这个字体，保留原字体。')}
        },
        async remove(){
            ++ticket;replace(null,'');onChange(false);write(hasFont,false);
            try{await queue('delete')}catch{alert('已换回默认字体，浏览器没有清除缓存。')}
        },
        dispose(){++ticket;replace(null,'')}
    }
}
export function bookKey(scope,c){
    const chat=c.getCurrentChatId?.()||c.chatId;
    const actor=c.groupId!=null && c.groupId!==''?'g:'+c.groupId:c.characters?.[c.characterId]?.avatar;
    if(!actor||!chat)return null;
    return scope+'.book.'+hash(JSON.stringify([actor,chat]));
}
// Both hosts emit this after reloading the current chat. Identify the renamed
// file by its event, including when it isn't the conversation on screen.
export function renamedBooks(scope,event){
    const key=file=>typeof file==='string'&&bookKey(scope,{
        groupId:event.groupId,characterId:0,characters:[{avatar:event.avatarId}],
        chatId:file.replace(/\.jsonl$/i,'')
    });
    const from=key(event?.oldFileName),to=key(event?.newFileName);
    return from&&to&&from!==to?{from,to}:null;
}
export const readingPercent=ratio=>ratio>=1?100:Math.min(99,Math.round(100*clamp(ratio,0,1)));
export function stamp(m){
    if(!m)return '';
    // A send time normally survives edits, alternate swipes and message renumbering.
    return hash([m.send_date||String(m.mes||'').slice(0,90),m.name,m.is_user?1:0].join('\t'));
}
export function locate(chat,mark){
    if(!mark||!chat?.length)return -1;
    const n=Number(mark.id);
    if(chat[n]&&(!mark.stamp||mark.stamp===stamp(chat[n])))return n;
    if(!mark.stamp)return -1;
    let nearest=-1,delta=Infinity;
    for(let i=0;i<chat.length;i++){
        if(mark.stamp===stamp(chat[i])&&Math.abs(i-n)<delta){nearest=i;delta=Math.abs(i-n)}
    }
    return nearest;
}
// Only index the actual message text. Exclude code, fenced cards and hidden reasoning.
const chapter=/^(?:[【《「〈]?第[零〇一二两三四五六七八九十百千万廿壹贰叁肆伍陆柒捌玖拾\d０-９]+[章节回卷幕篇集折场话部季]|(?:序章|楔子|终章|尾声|引子|后记|番外|卷[一二三四五六七八九十\d]+)(?:$|[\s·、:：—【「])|(?:chapter|part|book|prologue|epilogue)\s+(?:\d+|[ivxlcdm]+)\b)/i;
export function analyze(m,id){
    if(!m||m.is_system||m.extra?.isSmallSys)return {titles:[],words:0};
    const s=String(m.mes??'')
        .replace(/(?:^|\n)[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n[ \t]*\1[^\n]*|$)/g,'\n')
        .replace(/<(script|style|iframe|think|thinking|reasoning|details|pre|code|svg|statusbar|updatevariable)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,' ')
        .replace(/<h[1-4]\b[^>]*>/gi,'\n## ').replace(/<\/(?:h[1-4]|p)>|<br\s*\/?>/gi,'\n')
        .replace(/<[^>\n]{1,1500}>/g,'').replace(/\{\{[^}]{0,2000}\}\}|!\[[^\]]*\]\([^)]*\)/g,'');
    const titles=[];
    if(!m.is_user)for(const line of s.split(/\r?\n/)){
        const trimmed=line.trim();
        if(!trimmed||trimmed.length>112)continue;
        const md=/^#{1,4}\s+/.test(trimmed);
        const title=trimmed.replace(/^#{1,4}\s+|\s+#+$/g,'').replace(/[*_`]/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').trim();
        if(title&&(md||(title.length<67&&chapter.test(title)&&!/[。！？!?]$/.test(title)))){
            titles.push({id,title:title.slice(0,90),part:titles.length});
            if(titles.length>=40)break;
        }
    }
    const words=s.replace(/[\s\p{P}\p{S}\p{C}]/gu,'').length;
    return {titles,words};
}

