import {byId,ctx,read,write,bookKey,generating,hash} from './state.js';
import {node,make,icon,btn} from './ui.js';
import {action,field} from './dialogs.js';
import {createDrafts} from './drafts.js';

const base=[['对白','“','”'],['动作','*','*'],['心理','（','）'],['场外','[OOC：',']']];
const symbol=i=>['quote','write','leaf','stack'][i];
const config=v=>({
    pairs:base.map((row,i)=>row.map((s,n)=>{
        const value=v?.pairs?.[i]?.[n];
        return typeof value==='string'?value.slice(0,n?20:6):s;
    })),
    phrases:Array.isArray(v?.phrases)?v.phrases.filter(x=>typeof x==='string'&&x.trim()).slice(0,30).map(x=>x.slice(0,400)):[],
    pins:Array.isArray(v?.pins)?v.pins.filter(x=>typeof x==='string'&&x).slice(0,8):[]
});
const fancy='iframe,button,details,pre,code,canvas,svg,textarea,input,video,audio,script,style,[hidden],[aria-hidden="true"]';
export function latestSpeech(){
    let el=byId('chat').lastElementChild;
    while(el&&!el.matches('.mes[is_user="false"][is_system="false"]:not(.smallSysMes)'))el=el.previousElementSibling;
    if(!el)return null;
    const text=el.querySelector(':scope>.mes_block>.mes_text');
    if(!text)return null;
    const speaker=el.getAttribute('ch_name')||el.querySelector('.name_text')?.textContent||'对方';
    for(let i=text.children.length-1;i>=Math.max(0,text.children.length-40);i--){
        const p=text.children[i];
        if(!p.matches('p:not([style],[class],[hidden])')||p.querySelector(fancy))continue;
        const q=[...p.querySelectorAll('q:not([class],[style])')].pop();
        let line=q?.textContent?.trim();
        if(!line)line=[...p.textContent.matchAll(/[“「『"]([^“”「」『』"\n]{1,600})[”」』"]/gu)].pop()?.[1]?.trim();
        if(line)return {speaker,line:line.replace(/^[“「『"]|[”」』"]$/g,'').slice(0,600)};
    }
    return null;
}
export function createComposer(deps){
    const {prefs,listen,on,enabled,notify,pop,surface,journal}=deps;
    const area=byId('send_textarea'),form=byId('send_form'),row=byId('nonQRFormItems');
    const drafts=createDrafts(deps),address=prefs.scope+'.writing';
    const bar=make('div','jt2-composer','<div class="jt2-cue"><span></span>'+btn('dismiss','隐藏本句提示',icon('close',14),'jt2-icon')+'</div><div class="jt2-penrow"><div class="jt2-pairs"></div><div class="jt2-penops">'+btn('custom','设置书写工具',icon('settings',16))+btn('expand','展开书写',icon('big',17))+'</div></div>');
    const pairs=bar.querySelector('.jt2-pairs'),cue=bar.querySelector('.jt2-cue');
    let set=config(read(address)),observer=null,job=0,muted='',signature='',ready=false,role='',currentKey='';
    function buttons(){
        pairs.replaceChildren();
        set.pairs.forEach(([label,l,r],i)=>{
            if(!label.trim()||!l&&!r)return;
            const b=node('button','jt2-pairbtn');b.type='button';b.dataset.jt='pair-'+i;
            b.title=label+'　'+l+'…'+r;b.setAttribute('aria-label',label);
            b.innerHTML=icon(symbol(i),14);b.append(document.createTextNode(label));pairs.append(b);
        });
        pairs.insertAdjacentHTML('beforeend',btn('cite','引用选中文字或上句对白',icon('reply',15)+'引用')+
            btn('phrases','常用语',icon('star',14)+'常用语'));
    }
    function hint(){
        if(!ready||!enabled()||!prefs.get().hints||
            !(document.activeElement===area||bar.contains(document.activeElement))||generating()){if(!cue.hidden)cue.hidden=true;return}
        const last=latestSpeech(),key=last?last.speaker+last.line:'';
        cue.hidden=!key||muted===key;
        if(!cue.hidden){
            signature=key;
            const phrase=last.speaker+'　“'+last.line+'”';
            cue.firstChild.textContent=phrase;cue.firstChild.title=phrase;
        }
    }
    function focus(){
        if(surface.focused&&!surface.peek)surface.showForm(true);
        area.focus({preventScroll:true});
    }
    function change(){
        area.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function insert(value,tail='',wrap=false){
        if(!enabled()||area.disabled||area.readOnly){notify('当前不能输入文字。');return}
        const a=area.selectionStart,b=area.selectionEnd,s=area.value;
        const original=wrap?s.slice(a,b):'';
        const block=value+original+tail;
        focus();
        area.setRangeText(block,a,b,'end');
        const point=a+value.length;
        if(wrap)area.setSelectionRange(point,point+original.length);
        change();
    }
    function quote(str){
        const input=area.value,sel=input.slice(area.selectionStart,area.selectionEnd);
        const msg=str||sel||latestSpeech()?.line;
        if(!msg){notify('先选中正文，也可以在输入框里选中一句话。');focus();return}
        // A selection from the chat is inserted at the caret, never replacing a draft.
        if(str)area.setSelectionRange(area.selectionEnd,area.selectionEnd);
        const space=area.selectionStart&&!input.slice(0,area.selectionStart).endsWith('\n')?'\n':'';
        insert(space+msg.trim().split(/\r?\n/).map(s=>'> '+s).join('\n')+'\n\n');
    }
    function large(){
        const start=area.selectionStart,end=area.selectionEnd;
        pop.open('large','展开书写',(main,foot,dispose)=>{
            const editor=field('在这里写下这一轮的回应…',area.value,120000,'textarea');
            const status=node('small','jt2-muted'),tools=node('div','jt2-large-pairs');
            const apply=()=>{
                status.textContent=editor.value.length+' 字符 · 已同步输入框';
                if(area.value===editor.value)return;
                area.value=editor.value;area.setSelectionRange(editor.selectionStart,editor.selectionEnd);change();
            };
            editor.addEventListener('input',apply);apply();
            for(const [label,l,r] of set.pairs)if(label.trim()&&(l||r))tools.append(action(label,()=>{
                const a=editor.selectionStart,b=editor.selectionEnd;
                editor.setRangeText(l+editor.value.slice(a,b)+r,a,b,'end');
                editor.focus();editor.setSelectionRange(a+l.length,b+l.length);apply();
            }));
            main.append(tools,editor);
            foot.append(status,action('完成',()=>{pop.close();focus()},'jt2-filled'));
            dispose(()=>{if(area.value===editor.value)area.setSelectionRange(editor.selectionStart,editor.selectionEnd)});
            editor.setSelectionRange(start,end);return editor;
        });
    }
    function phrases(){
        if(!set.phrases.length){configure(true);return}
        pop.open('phrases','常用语',(main,foot)=>{
            for(const value of set.phrases){
                const item=action('',()=>{pop.close();insert(value)},'jt2-saying');
                item.textContent=value;main.append(item);
            }
            foot.append(action('编辑常用语',()=>configure(true),'jt2-link','edit'));
        });
    }
    const quick=()=>[...form.querySelectorAll(':scope>#qr--bar .qr--button')];
    const labelOf=b=>(b.querySelector('.qr--button-label')||b).textContent.trim().slice(0,100);
    const pinKey=()=>prefs.scope+'.pins.'+hash(role);
    let pins=[];
    function flag(){
        if(!ready)return;
        const list=quick(),labels=list.map(labelOf);
        for(const [i,b] of list.entries()){
            const label=labels[i];
            // Leave the actual host buttons in place, including their native click handlers.
            b.classList.toggle('jt2-pinned',!!label&&pins.includes(label)&&labels.indexOf(label)===labels.lastIndexOf(label));
        }
        const fold=byId('jt2-fold');
        if(fold)fold.classList.toggle('jt2-some',list.some(b=>b.classList.contains('jt2-pinned')));
    }
    function configure(wantPhrase=false){
        pop.open('custom','书写工具',(main,foot)=>{
            main.append(node('h3','','快捷符号'),node('p','jt2-muted','依次填写名称、左符号和右符号。清空名称可隐藏按钮。'));
            const grid=node('div','jt2-symbols');
            const rows=set.pairs.map((row,i)=>row.map((v,n)=>{
                const name=base[i][0]+['名称','左符号','右符号'][n];
                const a=field(name,v,n?20:6);a.placeholder=['名称','左符号','右符号'][n];grid.append(a);return a;
            }));
            const common=field('每行一句，最多 30 句。只插入输入框。',set.phrases.join('\n'),12030,'textarea');
            main.append(grid,node('h3','','常用语'),common);
            const label=node('h3','','折叠后保留的快捷回复'),list=node('div','jt2-pinlist');
            const labels=quick().map(labelOf).filter(Boolean);
            const names=[...new Set([...labels,...pins])];
            const chosen=new Set(pins);
            if(names.length&&role){
                main.append(label,node('p','jt2-muted','按角色记住，最多 8 个。重名按钮只在展开后显示。'),list);
                for(const key of names){
                    const b=action(key,()=>{
                        if(chosen.has(key))chosen.delete(key);
                        else if(chosen.size<8)chosen.add(key);
                        b.setAttribute('aria-pressed',String(chosen.has(key)));
                    },'jt2-chipbtn');
                    b.setAttribute('aria-pressed',String(chosen.has(key)));list.append(b);
                }
            }
            const info=node('span','jt2-muted','仅保存在本机');
            foot.append(action('重置符号',()=>rows.forEach((r,i)=>r.forEach((e,n)=>{e.value=base[i][n]})),'jt2-link','reset'),info,action('保存',()=>{
                const lines=common.value.split(/\r?\n/).filter(x=>x.trim());
                if(lines.length>30||lines.some(x=>x.length>400)){info.textContent='最多 30 句，每句最多 400 字符';return}
                const bundle=config({pairs:rows.map(r=>r.map(e=>e.value)),phrases:lines});
                if(!write(address,bundle)||role&&!write(pinKey(),[...chosen])){info.textContent='存储不足，未完成';return}
                set=bundle;pins=[...chosen];buttons();flag();pop.close();
                if(wantPhrase&&set.phrases.length)phrases();else notify('已保存书写工具');
            },'jt2-filled'));
            if(wantPhrase)return common;
        });
    }
    listen(bar,'pointerdown',e=>{if(e.target.closest('button')&&e.pointerType==='mouse')e.preventDefault()});
    listen(bar,'click',e=>{
        const id=e.target.closest('button')?.dataset.jt;
        e.stopPropagation();
        if(!enabled()||!id)return;
        if(id.startsWith('pair-')){
            const [,l,r]=set.pairs[+id.slice(5)];insert(l,r,true);
        }else if(id==='phrases')phrases();
        else if(id==='cite')quote();
        else if(id==='dismiss'){muted=signature;cue.hidden=true;focus()}
        else if(id==='expand')large();
        else if(id==='custom')configure();
    });
    // Keep geometry stable between pointerdown (which can blur the input)
    // and click. Otherwise the footer moves out from under the player's finger.
    let blurJob=0,pressing=false;
    // ST keeps the bottom edge still when the input grows. While reading
    // history, preserve the top line instead. Only reverse that exact adjustment.
    const chat=byId('chat');
    let before=null,oldHeight=0,oldWidth=0,adjustFrame=0,resize=null;
    const nativeMobile=()=>document.body.dataset.jt3Layout==='mobile'&&
        Boolean(globalThis.__TAURITAVERN__||globalThis.__TAURITAVERN_MAIN_READY__);
    // TT resizes its WebView several times for one IME transition. Back can
    // hide the keyboard without blurring the editor, even minutes later.
    const holding=()=>Boolean(before?.native&&before.key===currentKey&&
        (document.activeElement===area||bar.contains(document.activeElement)||performance.now()<before.until));
    function pinWriting(previousHeight=0){
        if(!ready||!enabled()||journal.state().busy||surface.running||generating())return;
        // Bind on first interaction, after ST has registered its scroll adjustment.
        if(!resize){
            resize=new ResizeObserver(resized);resize.observe(chat);
            oldWidth=chat.offsetWidth;oldHeight=chat.offsetHeight;
        }
        const adjusted=typeof previousHeight==='number'&&previousHeight>0;
        if(holding()&&nativeMobile()&&chat.offsetWidth===before.width){
            // Preserve the position observed *before* revealing the composer.
            // A resize/update callback may already see TT's offset.
            if(!adjusted)before.until=performance.now()+1000;
            return;
        }
        if(adjusted){oldHeight=previousHeight;oldWidth=chat.offsetWidth}
        const top=chat.scrollTop;
        if(chat.scrollHeight-top-chat.clientHeight<4){before=null;return}
        before={key:currentKey,top,until:performance.now()+850,native:!adjusted&&nativeMobile(),
            width:chat.offsetWidth,height:chat.offsetHeight};
    }
    function resized(){
        const height=chat.offsetHeight,width=chat.offsetWidth,delta=height-oldHeight;
        const same=width===oldWidth;
        oldWidth=width;oldHeight=height;
        if(!before||!ready||!enabled())return;
        if(!same||before.key!==currentKey||surface.running||journal.state().busy||generating()||
            (!holding()&&performance.now()>before.until)){releasePin();return}
        if(Math.abs(delta)<=1)return;
        stopFollowing();
        const expected=before;
        const correct=()=>{
            if(!ready||before!==expected||currentKey!==expected.key||journal.state().busy||!enabled()||surface.running||generating())return;
            if(expected.native&&nativeMobile()){
                const to=Math.min(expected.top,Math.max(0,chat.scrollHeight-chat.clientHeight));
                const shift=Math.abs(chat.scrollTop-to);
                // Reject changes exceeding the measured viewport movement.
                // Small intermediate IME steps can arrive in a single frame.
                if(shift>.5&&shift<=Math.max(Math.abs(height-expected.height),Math.abs(delta))+2)chat.scrollTop=to;
                return;
            }
            if(Math.abs(chat.scrollTop+delta-expected.top)<1.5)chat.scrollTop=expected.top;
        };
        // Some ST builds register the host ResizeObserver after extensions.
        // Recheck on the next frame only when the native shift has not run yet.
        cancelAnimationFrame(adjustFrame);
        if(expected.native){correct();adjustFrame=requestAnimationFrame(correct)}
        else if(Math.abs(chat.scrollTop-expected.top)<1.5)adjustFrame=requestAnimationFrame(correct);
        else correct();
    }
    // While an Android keyboard is open the reader may move to another
    // paragraph. Capture just the native scroll offset until the gesture ends.
    // Changing height is the start of a resize, not more manual travel.
    let following=false;
    function stopFollowing(){
        if(!following)return;
        following=false;
        chat.removeEventListener('scroll',follow);
        chat.removeEventListener('scrollend',stopFollowing);
    }
    function follow(){
        if(!before||before.key!==currentKey||chat.offsetHeight!==before.height){stopFollowing();return}
        before.top=chat.scrollTop;
    }
    function releasePin(){
        stopFollowing();before=null;cancelAnimationFrame(adjustFrame);
    }
    function handoff(){
        releasePin();
        if(!ready||!enabled()||document.activeElement!==area||!document.body.classList.contains('jt3-typing'))return;
        pinWriting();
        if(!before?.native)return;
        following=true;
        chat.addEventListener('scroll',follow,{passive:true});
        chat.addEventListener('scrollend',stopFollowing,{passive:true});
    }
    for(const name of ['pointerdown','wheel','touchstart'])listen(chat,name,handoff,{passive:true});
    on('CHAT_CHANGED',releasePin);
    on('GENERATION_STARTED',releasePin);
    listen(document,'keydown',e=>{
        if(['PageUp','PageDown'].includes(e.key)||!form.contains(e.target)&&['Home','End','ArrowUp','ArrowDown'].includes(e.key))releasePin();
    });
    listen(document,'visibilitychange',()=>{if(document.hidden)releasePin()});
    listen(area,'pointerdown',pinWriting,{passive:true});
    listen(area,'input',pinWriting);
    listen(area,'blur',pinWriting);
    function writing(){
        clearTimeout(blurJob);
        if(!ready)return;
        pinWriting();bar.classList.add('jt2-writing');hint();
    }
    function endWriting(){
        clearTimeout(blurJob);
        blurJob=setTimeout(()=>{
            if(!ready||pressing||document.activeElement===area||bar.contains(document.activeElement))return;
            pinWriting();bar.classList.remove('jt2-writing');cue.hidden=true;
        },100);
    }
    listen(document,'pointerdown',()=>{if(ready&&bar.classList.contains('jt2-writing'))pressing=true},{capture:true,passive:true});
    for(const ev of ['pointercancel','pointerup'])listen(document,ev,()=>{if(pressing){pressing=false;endWriting()}},{capture:true,passive:true});
    listen(area,'focus',()=>{if(ready){journal.pause(true);writing()}});
    listen(bar,'focusin',writing);
    listen(form,'focusout',endWriting);
    for(const id of ['MESSAGE_SWIPED','CHARACTER_MESSAGE_RENDERED','GENERATION_ENDED'])on(id,()=>{if(ready)requestAnimationFrame(hint)});
    function sync(){
        if(!ready)return;
        const c=ctx(),k=bookKey('',c);
        if(currentKey!==k){
            currentKey=k;muted='';
            role=c.groupId!=null&&c.groupId!==''?'g:'+c.groupId:c.characters?.[c.characterId]?.avatar||'';
            pins=role?config({pins:read(pinKey())}).pins:[];flag();
        }
        drafts.sync();hint();
    }
    function mount(){
        ready=true;cue.hidden=true;buttons();row.before(bar);
        observer=new MutationObserver(entries=>{
            if(!entries.some(e=>e.target===form||e.target.closest?.('#qr--bar')))return;
            if(!job)job=requestAnimationFrame(()=>{job=0;flag()});
        });
        observer.observe(form,{childList:true,subtree:true});sync();
        if(document.activeElement===area)writing();
    }
    function clear(){
        resize?.disconnect();resize=null;releasePin();oldHeight=oldWidth=0;
        ready=false;observer?.disconnect();bar.remove();cancelAnimationFrame(job);job=0;
        pressing=false;clearTimeout(blurJob);bar.classList.remove('jt2-writing');
        for(const b of quick())b.classList.remove('jt2-pinned');
        drafts.leave();role=currentKey=signature=muted='';pins=[];
    }
    return {mount,clear,sync,pinWriting,releasePin,holding,configure,quote,large,clearDrafts:drafts.clearAll};
}
