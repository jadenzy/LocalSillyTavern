// A dark iframe element around a light, transparent document makes Chromium
// paint a white canvas. Match the outer scheme without editing the document.
// Only inspect styles and color-scheme declarations. Never collect HTML,
// message text, full CSS rules or frame URLs.
const local='iframe:is([srcdoc],[src^="blob:"],[id^="TH-message--"],[id^="TH-streaming--"])';
const mark='data-jt3-canvas';
function solid(style){
    const bg=style.backgroundColor;
    if(!bg||bg==='transparent')return false;
    if(bg.startsWith('rgba('))return parseFloat(bg.slice(bg.lastIndexOf(',')+1))>=1;
    if(bg.includes('/'))return parseFloat(bg.split('/')[1])>=1;
    return true;
}
// A card can implement night mode using @media alone, with no color-scheme
// meta tag. Changing the parent then also changes the button colors. Inspect
// conditions only, with a bounded walk even for large framework stylesheets.
function respondsToScheme(doc){
    const scheme=media=>media?.mediaText?.includes('prefers-color-scheme');
    let budget=600;
    function scan(rules,depth=0){
        for(let i=0;i<rules.length&&budget>0;i++){
            const rule=rules[i];budget--;
            if(scheme(rule.media))return true;
            if(depth<4&&rule.cssRules?.length&&scan(rule.cssRules,depth+1))return true;
        }
        return false;
    }
    // In-page styles typically contain the card's own rules. A shared
    // external icon library must not consume the budget before those.
    for(const inline of [true,false]){
        for(const sheet of doc.styleSheets){
            if(!budget)break;
            if(sheet.disabled||(sheet.ownerNode?.tagName==='STYLE')!==inline)continue;
            if(scheme(sheet.media))return true;
            try{if(scan(sheet.cssRules))return true}
            catch{/* Cross-origin sheet. Do not fetch it or change permissions. */}
        }
    }
    return false;
}
export function frameKind(el){
    if(el.closest('[data-jt2-ignore]')||el.style.colorScheme)return 'author';
    try{
        const doc=el.contentDocument;
        if(!doc?.documentElement||!doc.body||!doc.defaultView)return 'unknown';
        const root=doc.defaultView.getComputedStyle(doc.documentElement);
        // Explicit dark and dual-mode pages depend on their parent's preference.
        if(/\bdark\b/.test(root.colorScheme)||/\bdark\b/i.test(doc.querySelector('meta[name="color-scheme" i]')?.content||''))return 'author';
        const body=doc.defaultView.getComputedStyle(doc.body);
        if(/\bdark\b/.test(body.colorScheme))return 'author';
        if(solid(root)||solid(body)||root.backgroundImage!=='none'||body.backgroundImage!=='none')return 'painted';
        if(respondsToScheme(doc))return 'author';
        return 'clear';
    }catch{return 'unknown'}
}
export function createFrames(chat,listen){
    let mode='off',batch=0,queue=new Set();
    const relevant=el=>chat.contains(el)&&el.closest('.mes_text')&&el.closest('.mes')?.parentElement===chat;
    function check(el){
        const kind=frameKind(el);
        const eligible=kind==='clear'||(mode==='light'&&kind==='unknown'&&el.matches(local));
        if(eligible){
            if(!el.hasAttribute(mark))el.setAttribute(mark,'light');
        }else el.removeAttribute(mark);
    }
    function drain(){
        batch=0;
        const current=[];
        for(const el of queue){
            queue.delete(el);
            if(relevant(el))current.push(el);
            if(current.length===10)break;
        }
        for(const el of current)check(el);
        if(queue.size)batch=requestAnimationFrame(drain);
    }
    function schedule(){
        if(!batch&&queue.size)batch=requestAnimationFrame(drain);
    }
    // A load on a lazy or re-navigated frame must be checked even if the user
    // kept the same theme. One capture listener replaces per-message observers.
    listen(chat,'load',e=>{
        if(mode==='off'||e.target.tagName!=='IFRAME')return;
        queue.add(e.target);schedule();
    },{capture:true});
    function clear(){
        mode='off';
        cancelAnimationFrame(batch);batch=0;queue.clear();
        for(const el of chat.querySelectorAll('iframe['+mark+']'))el.removeAttribute(mark);
    }
    function sync(dark,setting){
        const next=dark?setting:'off';
        if(next===mode)return;
        if(next==='off'){clear();return}
        mode=next;
        for(const el of chat.querySelectorAll('.mes_text iframe'))queue.add(el);
        schedule();
    }
    function sample(){
        const all=chat.querySelectorAll('.mes_text iframe');
        const stats={total:all.length,seen:0,clear:0,matched:0,painted:0,author:0,unknown:0,mismatch:0,affected:[]};
        // Prefer frames in the current reading window, then the most recent ones.
        const picks=new Set();
        const box=chat.getBoundingClientRect();
        for(let i=all.length-1;i>=Math.max(0,all.length-60)&&picks.size<12;i--){
            const r=all[i].getBoundingClientRect();
            if(r.bottom>box.top&&r.top<box.bottom&&r.height)picks.add(all[i]);
        }
        for(let i=all.length-1;i>=0&&picks.size<12;i--)picks.add(all[i]);
        for(const el of picks){
            if(!relevant(el))continue;
            const kind=frameKind(el);
            stats.seen++;
            stats[kind]++;
            const cs=getComputedStyle(el);
            if(el.hasAttribute(mark)&&cs.colorScheme.includes('light'))stats.matched++;
            if(kind==='clear'&&(solid(cs)||cs.colorScheme==='dark'||cs.colorScheme==='only dark')){
                stats.mismatch++;stats.affected.push(el);
            }
        }
        return stats;
    }
    return {sync,clear,sample};
}
