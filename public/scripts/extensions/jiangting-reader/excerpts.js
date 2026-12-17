import {byId,ctx,bookKey,clamp,stamp,generating} from './state.js';
import {make,node,btn,icon} from './ui.js';
import {field,action} from './dialogs.js';

export function createExcerpts({prefs,listen,enabled,pop,composer,journal,notify,route}){
    const chat=byId('chat');
    const menu=make('div','jt2-excerpt',['copy','quote','mark','note'].map((k,i)=>{
        const name=['复制','引用','收藏','批注'][i];
        return btn(k,name,icon(['copy','reply','bookmark','edit'][i],14)+name);
    }).join(''));
    menu.setAttribute('role','toolbar');menu.setAttribute('aria-label','选中文本操作');
    const key=()=>bookKey(prefs.scope,ctx());
    let showing=null,job=0,long=0,pressed=null,active=null,lastKey='';
    const banned='iframe,script,style,video,audio,canvas,svg,pre,code,a,textarea,button,label,summary,input,details,[contenteditable],[hidden],[aria-hidden=true],.interactable,.mes_buttons,.mes_edit_buttons';
    const parent=n=>n?.nodeType===1?n:n?.parentElement;
    function hide(){showing=null;if(!menu.hidden)menu.hidden=true;clearTimeout(job)}
    function select(){
        if(!enabled()||!prefs.get().selection||pop.active()||generating()||!key())return hide();
        const sel=getSelection();if(!sel||sel.isCollapsed||!sel.rangeCount)return hide();
        const range=sel.getRangeAt(0);
        const a=parent(range.startContainer),b=parent(range.endContainer);
        if(!a||!b||a.closest(banned)||b.closest(banned))return hide();
        const text=a.closest('#chat>.mes[is_system=false]>.mes_block>.mes_text');
        if(!text||!text.contains(b))return hide();
        const message=text.closest('#chat>.mes'),id=+message.getAttribute('mesid');
        const quote=sel.toString().trim();if(!quote||!ctx().chat[id])return hide();
        const r=range.getBoundingClientRect(),box=chat.getBoundingClientRect();
        if(!r.width||!r.height||r.bottom<box.top||r.top>box.bottom)return hide();
        showing={quote,at:id,key:key(),stamp:stamp(ctx().chat[id]),...journal.selectedAt(message,a)};
        journal.pause();menu.hidden=false;
        const w=menu.offsetWidth,h=menu.offsetHeight,v=visualViewport;
        const x=clamp(r.left+(r.width-w)/2,8,innerWidth-w-8);
        const top=(v?.offsetTop||0)+8,bottom=top+(v?.height||innerHeight)-h-16;
        const y=r.top-h-12>=Math.max(top,box.top)?r.top-h-12:r.bottom+16;
        menu.style.left=x+'px';menu.style.top=clamp(y,top,bottom)+'px';
    }
    function valid(ref){
        return ref&&(!ref.key||ref.key===key())&&ctx().chat[ref.at]&&stamp(ctx().chat[ref.at])===ref.stamp;
    }
    function save(ref,note='',title=''){
        if(!valid(ref))throw Error('楼层已变动，请重新选取。');
        if(ref.quote.length>4000)throw Error('一次最多收藏 4000 字符，请缩小选区。');
        const name=title.trim()||ref.quote.replace(/\s+/g,' ').slice(0,44);
        journal.edit('marks',name,ref.uid||null,ref.at,{...ref,note});
    }
    function note(ref){
        if(!valid(ref)){notify('原楼层已变动。');return}
        pop.open('note','摘录与批注',(main,end)=>{
            const source=node('blockquote','',ref.quote),text=field('写下此刻的想法…',ref.note||'',1200,'textarea');
            const label=field('摘录名称',ref.title||ref.quote.replace(/\s+/g,' ').slice(0,44),72);
            const hint=node('small','jt2-muted','第 '+ref.at+' 层 · 仅保存在本机');
            main.append(label,source,text);
            end.append(hint,action('保存',()=>{
                try{save(ref,text.value,label.value);pop.close();notify('已存入本段聊天的书签')}
                catch(e){hint.textContent=e.message}
            },'jt2-filled'));
            return text;
        });
    }
    listen(menu,'pointerdown',e=>e.preventDefault());
    listen(menu,'click',async e=>{
        const k=e.target.closest('button')?.dataset.jt;if(!k||!showing)return;
        e.stopPropagation();const r=showing;hide();
        if(!valid(r)){notify('楼层已变动，请重新选择。');return}
        if(k==='copy'){
            try{
                if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(r.quote);
                else if(!document.execCommand('copy'))throw Error();
                notify('已复制选中文字');
            }catch{notify('请使用系统复制。');return}
        }else if(k==='mark'){
            try{save(r);notify('已收藏，可以在书签中查看')}
            catch(err){notify(err.message);return}
        }
        getSelection()?.removeAllRanges();
        if(k==='note')note(r);
        if(k==='quote'){route('close');composer.quote(r.quote)}
    });
    listen(document,'selectionchange',()=>{
        if(!enabled()||!prefs.get().selection)return;
        if(active&&getSelection()?.toString())blur();
        clearTimeout(job);
        if(getSelection()?.isCollapsed&&!menu.contains(document.activeElement))hide();
        else job=setTimeout(select,120);
    });
    function blur(){active?.classList.remove('jt2-actions');active=null}
    function release(){clearTimeout(long);pressed=null}
    function reveal(m){blur();active=m;active.classList.add('jt2-actions')}
    listen(chat,'pointerdown',e=>{
        if(!enabled()||e.pointerType!=='touch'||!e.isPrimary)return;
        release();
        const m=e.target.closest('#chat>.mes[is_system=false]');
        if(m!==active)blur();
        if(!m||e.target.closest(banned)||!e.target.closest('.ch_name,.mesAvatarWrapper'))return;
        pressed={x:e.clientX,y:e.clientY};
        long=setTimeout(()=>{if(pressed&&m.isConnected&&!getSelection()?.toString())reveal(m)},440);
    },{passive:true});
    listen(chat,'pointermove',e=>{if(pressed&&Math.hypot(e.clientX-pressed.x,e.clientY-pressed.y)>9)release()},{passive:true});
    for(const ev of ['pointercancel','pointerup'])listen(chat,ev,release,{passive:true});
    listen(chat,'click',e=>{
        if(!enabled()||e.target.closest(banned)||!e.target.closest('.ch_name .name_text,.ch_name .timestamp'))return;
        const m=e.target.closest('#chat>.mes[is_system=false]');if(m)reveal(m);
    });
    listen(document,'pointerdown',e=>{if(!menu.contains(e.target))hide();if(active&&!active.contains(e.target))blur()},{passive:true});
    listen(document,'keydown',e=>{if(e.key==='Escape'){hide();blur()}});
    listen(chat,'scroll',()=>{if(showing)hide();if(pressed)release()},{passive:true});
    listen(window,'resize',hide);
    return {mount(){hide();lastKey=key();document.body.append(menu)},note,
        sync(){if(lastKey!==key()||!prefs.get().selection){lastKey=key();hide();blur()}},
        clear(){release();blur();hide();menu.remove();lastKey=''}};
}
