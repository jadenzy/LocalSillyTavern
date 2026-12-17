import {look,byId,clamp,ctx,defaults,tools,readingPercent} from './state.js';
import {icon,btn,node,make,buildPanel,showPage,renderControls,text} from './ui.js';
import {createPlans} from './plans.js';
import {elapsed} from './journal.js';

const isList=name=>name==='toc'||name==='marks';
const format=n=>Number(n).toLocaleString('zh-CN');
const asPercent=r=>readingPercent(r)+'%';
export function createPanels({compact,panelChange,prefs,fonts,listen,enabled,journal,appearance,update,route,theme,notify}){
    const panel=buildPanel();
    const font=make('input','jt2-font-upload',''),file=make('input','jt2-profile-upload','');
    for(const input of [font,file]){input.type='file';input.hidden=true}
    font.accept='.ttf,.otf,.woff,.woff2';file.accept='.json,application/json';
    const q=sel=>panel.querySelector(sel),button=k=>q('[data-jt="'+k+'"]');
    const page=()=>panel.hidden?'':panel.dataset.page;
    const content=q('.jt2-content'),callout=q('#jt2-confirm'),alert=q('.jt2-alert');
    const type=()=>page()==='marks'?'marks':'chapters';
    let scrolled=false;
    listen(content,'scroll',()=>{scrolled=content.scrollTop>0},{passive:true});
    let confirm=null,editing=null,rows=[],hits=[],max=0,alertTimer=0,scrubbing=false,selected=-2;
    function flash(str){
        clearTimeout(alertTimer);
        const heading=q('#jt2-title');
        const restoreTitle=()=>{
            if(!heading.dataset.label)return;
            heading.lastChild.textContent=heading.dataset.label;
            delete heading.dataset.label;
        };
        restoreTitle();
        const short=page()==='plans'&&str&&str.length<=14;
        alert.textContent=short?'':str;alert.hidden=!str||!!short;
        if(short){
            heading.dataset.label=heading.lastChild.textContent;
            heading.lastChild.textContent=str;
        }
        if(str)alertTimer=setTimeout(()=>{alert.hidden=true;restoreTitle()},2500);
    }
    function ask(message,yes){
        confirm=yes;callout.hidden=!yes;
        text('span',message||'',callout);
    }
    function focus(el){
        if(!el)return;
        el.focus({preventScroll:true});
        el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    function nativeChoices(){
        const select=q('#jt2-themes'),source=byId('themes');if(!select||!source)return;
        if(select.length!==source.length||select.dataset.version!==source.value){
            select.replaceChildren(...Array.from(source.options,o=>{
                const opt=new Option(o.textContent,o.value,false,o.selected);opt.disabled=o.disabled;return opt;
            }));
            select.dataset.version=source.value;
        }
        select.value=prefs.linked()?look(appearance.get().scheme)?.name:source.value;
    }
    const plans=createPlans({prefs,fonts,appearance,panel,update,notify,open,ask,file,flash});
    function more(){
        const box=q('#jt2-index');
        if(!box)return;
        q('[data-jt=more]')?.remove();
        const end=Math.min(max+75,hits.length);
        const fragment=document.createDocumentFragment();
        for(let i=max;i<end;i++){
            const r=hits[i],row=node('div','jt2-index-row'),lost=r.at<0;
            row.dataset.floor=String(r.at);
            const main=node('button','jt2-place');main.type='button';main.dataset.jt='go-'+i;main.disabled=lost;
            main.title=lost?'原楼层已变动，请编辑重新定位。':r.quote||r.title;
            const idx=node('small','',lost?'失效':'#'+r.at);
            main.append(idx,node('span','',r.quote?(r.note?'批注 · ':'摘录 · ')+r.title:r.title));
            row.append(main);
            row.insertAdjacentHTML('beforeend',btn('edit-'+i,r.uid?'修改':'自定章名',icon('edit',16),'jt2-icon')+
                (r.uid?btn('remove-'+i,'删除',icon('trash',16),'jt2-icon'):''));
            if(lost)row.classList.add('lost');
            fragment.append(row);
        }
        max=end;box.append(fragment);
        if(max<hits.length)box.insertAdjacentHTML('beforeend',btn('more','查看更多','查看更多 · 还有 '+format(hits.length-max)+' 条','jt2-wide'));
        selected=-2;highlight(journal.state().position.id);
    }
    function renderIndex(fresh=true){
        if(!isList(page()))return;
        const marks=page()==='marks',s=journal.state(),box=q('#jt2-index');
        if(fresh)rows=marks?journal.resolveList('marks'):journal.titles();
        const query=q('#jt2-query').value.trim().toLocaleLowerCase();
        hits=rows.filter(r=>!query||[r.title,r.note,r.quote].some(s=>typeof s==='string'&&s.toLocaleLowerCase().includes(query))||'#'+r.at===query||String(r.at)===query);
        const title=marks?'书签':'章节';
        text('#jt2-count',title+' · '+format(hits.length),panel);
        button('create').disabled=!s.available;
        button('create').setAttribute('aria-label',marks?'添加书签':'添加章节');
        button('goto-floor').disabled=!s.available;
        q('#jt2-query').placeholder='搜索'+title+'或输入楼层号';
        box.replaceChildren();max=0;
        if(!hits.length)box.append(node('div','jt2-blank',!s.available?'打开角色聊天后，就能在这里整理故事。':
            query?'没有匹配项。输入楼层号并点击「定位」可直接跳转。':marks?
            '读到喜欢的地方，点「添加」给这段故事起个名字。':'会自动识别章节名和 Markdown 标题，也可以给当前楼层添加章名。'));
        more();
    }
    function highlight(id){
        if(id===selected)return;
        selected=id;
        const box=q('#jt2-index');if(!box)return;
        box.querySelector('.is-current')?.classList.remove('is-current');
        const row=[...box.children].reverse().find(r=>Number(r.dataset.floor)>=0&&Number(r.dataset.floor)<=id);
        if(row&&(page()==='toc'||+row.dataset.floor===id))row.classList.add('is-current');
    }
    function editor(r=null){
        if(!journal.state().available){notify('请先打开一段聊天。');return}
        const s=journal.state(),marks=page()==='marks';
        editing=r?.uid||null;
        const input=q('#jt2-item-name'),floor=q('#jt2-item-id');
        const id=r&&r.at>=0?r.at:s.position.id;
        input.value=r?.title||'';
        input.placeholder=marks?'给书签起名':'输入章名';
        floor.value=id;floor.max=s.count-1;
        q('#jt2-editor').hidden=false;
        ask();focus(input);input.select();
    }
    function closeEditor(){
        const el=q('#jt2-editor');if(el)el.hidden=true;
        editing=null;
    }
    function save(){
        const n=q('#jt2-item-id');
        if(!n.value.trim()){notify('请输入楼层号。');focus(n);return}
        try{
            journal.edit(type(),q('#jt2-item-name').value,editing,+n.value);
            closeEditor();
            q('#jt2-query').value='';renderIndex();
            notify(page()==='toc'?'章名已保存':'已保存书签');
        }catch(e){notify(e.message)}
    }
    function jump(id,opts={}){
        if(!journal.state().available){notify('请先打开一段聊天。');return}
        if(!Number.isInteger(id)||id<0||id>=ctx().chat.length){notify('楼层范围为 0 至 '+(ctx().chat.length-1)+'。');return}
        route('jump',{id,opts});
    }
    function locate(){
        const v=q('#jt2-query').value.trim().replace(/^#\s*/,'');
        if(!/^\d+$/.test(v)){notify('请输入楼层号，例如 12。');focus(q('#jt2-query'));return}
        jump(Number(v));
    }
    function scrub(el,commit){
        const s=journal.state();if(!s.available)return;
        const r=Number(el.value)/1000;
        const floor=Math.min(s.count-1,Math.floor(r*s.count));
        scrubbing=!commit;
        text('#jt2-percent',asPercent(r),panel);el.style.setProperty('--pos',r*100+'%');
        el.setAttribute('aria-valuetext','第 '+floor+' 层，'+asPercent(r));
        if(commit)jump(floor,{fraction:clamp(r*s.count-floor,0,1),scrub:s.count===1?r:undefined,end:r===1});
        else text('.jt2-overview div','定位到 #'+floor,panel);
    }
    function paint(s){
        const name=page();if(!name)return;
        if(name==='options'){
            const k=q('.jt2-autobtn'),mode=s.auto?'pause':'auto';
            if(k.dataset.mode!==mode){
                k.dataset.mode=mode;k.innerHTML=icon(mode,16)+(s.auto?'暂停滚读':'开始滚读');
                k.setAttribute('aria-label',k.textContent);
            }
        }
        if(!isList(name))return;
        const c=ctx();
        const title=c.groupId?c.groups?.find(g=>g.id===c.groupId)?.name:c.name2;
        text('.jt2-overview span',s.available?title||'当前故事':'还没翻开故事',panel);
        if(!scrubbing){
            text('.jt2-overview div',s.busy?'正在定位…':s.available?'当前 #'+s.position.id+'　·　共 '+format(s.count)+' 层':'从书架选择角色或群聊',panel);
            const el=q('#jt2-progress'),ratio=s.position.ratio;
            el.disabled=!s.available||s.busy;
            el.value=String(Math.round(ratio*1000));el.style.setProperty('--pos',ratio*100+'%');
            el.setAttribute('aria-valuetext',asPercent(ratio));
            text('#jt2-percent',asPercent(ratio),panel);
        }
        text('.jt2-overview small','约 '+format(s.words)+' 字　·　已读 '+elapsed(s.book.seconds),panel);
        q('#jt2-resume').hidden=!s.restore;
        highlight(s.position.id);
    }
    function controls(){
        if(!page())return;
        if(isList(page())){
            const section=q('#jt2-last'),long=journal.longReply();
            section.hidden=!long||page()!=='toc';
            if(long){
                section.dataset.reply=long.code;
                button('reply-resume').disabled=!long.cursor;
                text('small',long.cursor?'上次读到 '+asPercent(long.progress):'#'+long.id,section);
            }
        }
        if(page()!=='plans')renderControls(panel,prefs.get(),appearance.get(),compact.options);
        plans.controls(page());nativeChoices();paint(journal.state());
        const role=button('role');
        if(role){
            role.setAttribute('aria-checked',String(prefs.linked()));role.disabled=!prefs.canLink();
            text('#jt2-role-state',prefs.linked()?'主题与排版已独立，关闭可恢复全局':prefs.canLink()?'当前跟随全局，群聊按群组保存':'打开一个角色或群聊后可用',panel);
        }
    }
    function open(name){
        if(!enabled())return;
        if(editValue)applyRange();
        const previous=page();
        if(previous&&scrolled)content.scrollTop=0;
        scrolled=false;
        plans.clear();
        panel.hidden=false;flash('');confirm=null;editing=null;scrubbing=false;
        showPage(panel,name,compact.matches,compact.touch);
        plans.page(name,previous);
        if(isList(name))renderIndex();
        panelChange();
        if(name==='toc'){
            const row=q('.is-current');
            if(row&&row.offsetTop>content.clientHeight){
                const drop=row.offsetTop-content.clientHeight*.48;
                content.scrollTop=Math.max(0,drop);
            }
        }
    }
    function close(){
        if(panel.hidden)return;
        if(editValue)applyRange();
        plans.clear();delete panel.dataset.sheet;
        panel.hidden=true;confirm=null;editing=null;rows=[];hits=[];scrubbing=false;
        panel.style.removeProperty('translate');
        content.replaceChildren();flash('');
        if(enabled())panelChange();
    }
    function refresh(reason,arg){
        if(reason==='large'){
            if(!isList(page()))open('toc');
            ask('要额外载入约 '+format(arg.left)+' 层，可能需要一段时间。继续跳转吗？',()=>jump(arg.id,{...arg.options,confirmed:true}));
        }
        if(reason==='change'){
            ask();closeEditor();
            if(q('#jt2-query'))q('#jt2-query').value='';
        }
        if(['saved','indexed','change'].includes(reason))renderIndex();
        paint(journal.state());
    }
    function orderAction(action,k){
        if(!tools.includes(k))return;
        const order=[...(prefs.get().order||defaults)],i=order.indexOf(k);
        if(action==='keep'){
            if(i<0)order.push(k);else order.splice(i,1);
        }else{
            const j=action==='up'?i-1:i+1;
            if(i>=0&&j>=0&&j<order.length)[order[i],order[j]]=[order[j],order[i]];
        }
        prefs.patch({order});update();
        button(action+'-'+k)?.focus({preventScroll:true});
    }
    function perform(b){
        const k=b.dataset.jt,p=prefs.get();
        const [action,key]=k.split('-'),idx=Number(key);
        if(k==='confirm'||k==='decline'){const yes=confirm;ask();if(k==='confirm')yes?.();return}
        if(k==='close'||k==='done'){close();return}
        if(b.dataset.device){compact.set(b.dataset.device,!compact.options[b.dataset.device]);return}
        if(b.dataset.toggle){
            const value=b.getAttribute('aria-checked')!=='true';
            prefs.patch({[b.dataset.toggle]:value});
            if(b.dataset.toggle==='resume'&&!value)journal.ignoreRestore();
            if(b.dataset.toggle==='dockNative')route('native-default',value);
            update();return;
        }
        if(b.dataset.seg){
            if(b.dataset.choice==='local'&&!fonts.name){font.click();return}
            prefs.patch({[b.dataset.seg]:b.dataset.choice});update();return;
        }
        if(b.dataset.look){theme(b.dataset.look);return}
        if(['keep','up','down'].includes(action)){orderAction(action,key);return}
        if(plans.perform(b))return;
        if(action==='reply'){
            const long=journal.longReply();
            if(!long||long.code!==q('#jt2-last').dataset.reply){controls();notify('回复已变动，请重新选择。');return}
            if(key==='resume'&&long.cursor)jump(long.id,{...long.cursor,resume:true});
            else if(key==='head')jump(long.id);
            return;
        }
        if(['go','edit','remove'].includes(action)){
            const r=hits[idx];if(!r)return;
            if(action==='go')jump(r.at,{fraction:r.fraction,segment:r.segment,part:r.part,title:r.title});
            else if(action==='edit'&&r.quote&&r.at>=0)route('note',r);
            else if(action==='edit')editor(r);
            else{
                const collection=type();
                ask('删除「'+r.title+'」？',()=>{journal.remove(collection,r.uid);closeEditor()});
            }
            return;
        }
        switch(k){
            case 'role':
                if(prefs.linked())ask('恢复全局外观并清除这张卡的独立排版？',()=>{prefs.link(false);update()});
                else{prefs.link(true,appearance.get().scheme);update();notify('此后外观调整只应用于当前角色或群聊。')}
                break;
            case 'clear-drafts':ask('清除这个浏览器中本账号的所有江汀草稿？当前输入框的文字会保留。',()=>route(k));break;
            case 'smaller':case 'bigger':prefs.patch({size:(p.size??appearance.get().base.size)+(k==='smaller'?-.5:.5)});update();break;
            case 'reset':prefs.resetType();update();notify('已恢复当前设备的默认排版。');break;
            case 'reset-tools':prefs.patch({order:[...defaults],dockNative:false});route('native-default',false);update();break;
            case 'match-theme':prefs.patch({art:'match',paper:'match',grain:100,motion:false});update();break;
            case 'import-font':font.click();break;
            case 'forget-font':ask('移除当前浏览器保存的书房字体？',()=>fonts.remove());break;
            case 'goto-floor':locate();break;
            case 'more':more();break;
            case 'create':editor();break;
            case 'editor-cancel':closeEditor();break;
            case 'editor-save':save();break;
            case 'dismiss-resume':journal.ignoreRestore();break;
            default:route(k,{fromPanel:true});
        }
    }
    let pendingRange=0,editValue=null;
    function applyRange(){
        cancelAnimationFrame(pendingRange);pendingRange=0;
        if(editValue&&enabled()&&editValue.target===prefs.target()){
            const {k,value}=editValue;editValue=null;
            prefs.patch({[k]:value,...(k==='speed'?{pace:'manual'}:{})});update(k!=='speed');
        }
    }
    listen(panel,'click',e=>{
        const b=e.target.closest('button[data-jt]');if(!b||b.disabled)return;
        e.stopPropagation();perform(b);
    });
    listen(panel,'input',e=>{
        const el=e.target,k=el.dataset.range;
        if(k){
            if(editValue?.k&&editValue.k!==k)applyRange();
            editValue={k,value:+el.value,target:prefs.target()};
            if(!pendingRange)pendingRange=requestAnimationFrame(applyRange);
        }
        if(el.id==='jt2-query')renderIndex(false);
        if(el.id==='jt2-progress')scrub(el,false);
    });
    listen(panel,'change',e=>{
        const el=e.target,k=el.dataset.select||el.dataset.time;
        if(el.dataset.interface){compact.set(el.dataset.interface,el.value);return}
        if(el.id==='jt2-themes'){theme(el.value);return}
        if(k&&el.value){
            if(el.dataset.time&&el.value===prefs.get()[k==='morning'?'evening':'morning']){
                el.value=prefs.get()[k];notify('日间与夜间需要不同的开始时间。');return;
            }
            prefs.patch({[k]:el.value});update();
        }
        if(el.id==='jt2-progress')scrub(el,true);
    });
    listen(panel,'pointercancel',()=>{scrubbing=false;paint(journal.state())});
    listen(panel,'keydown',e=>{
        e.stopPropagation();
        if(e.isComposing)return;
        if(e.key==='Escape'){e.preventDefault();if(confirm)ask();else if(q('#jt2-editor')&&!q('#jt2-editor').hidden)closeEditor();else close()}
        if(e.key!=='Enter')return;
        if(e.target.id==='jt2-query')locate();
        if(e.target.id==='jt2-scheme-name')perform(button('save-profile'));
        if(['jt2-item-name','jt2-item-id'].includes(e.target.id))save();
    });
    listen(font,'change',async()=>{
        const item=font.files[0];font.value='';
        if(item)await fonts.add(item);
    });
    listen(file,'change',()=>{const item=file.files[0];file.value='';void plans.inspect(item)});
    return {panel,font,file,page,open,close,controls,paint,refresh,editor,flash,
        destroy(){cancelAnimationFrame(pendingRange);clearTimeout(alertTimer);panel.remove();font.remove();file.remove()}};
}
