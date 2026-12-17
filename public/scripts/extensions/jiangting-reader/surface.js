import {rates} from './presets.js';
import {byId,ctx,clamp,generating} from './state.js';
import {make,node,icon,btn,text} from './ui.js';

const floorOf=el=>Number(el.getAttribute('mesid'));
export function createSurface({compact,prefs,listen,enabled,route,notify,update}){
    const body=document.body,chat=byId('chat'),form=byId('form_sheld'),area=byId('send_textarea');
    const entrance=make('button','jt2-return','');
    entrance.type='button';
    const foot=make('nav','jt2-foot','');
    foot.setAttribute('aria-label','阅读工具');
    const baseFoot='<div class="jt2-under"><i></i></div>'+
        btn('focus','退出沉浸',icon('exit',17)+'<span>退出</span>','jt2-out')+
        btn('resume','继续上次阅读',icon('pin',16)+'<span>接读</span>','jt2-continue')+
        '<div class="jt2-pace" role="group" aria-label="调节滚读速度">'+
        btn('slower','减慢滚读',icon('minus',16))+btn('gears','选择滚读速度','<span></span><output></output>'+icon('up',13),'jt2-rate','aria-expanded="false"')+btn('faster','加快滚读',icon('plus',16))+'</div>'+
        '<div class="jt2-gears" hidden>'+rates.map(([k,v])=>btn('gear-'+k,v,v)).join('')+btn('gears','收起调速',icon('check',16))+'</div>'+
        btn('auto','滚读','','jt2-roll')+
        btn('write','展开或收起输入区',icon('write',18)+'<span>书写</span>','jt2-write');
    const fold=make('button','jt2-fold',icon('up',15)+'<span></span>');fold.type='button';fold.dataset.jt='fold';
    const info=make('div','jt2-toast','');info.setAttribute('role','status');info.hidden=true;
    const loadLine=make('div','jt2-generating','<i></i>');loadLine.setAttribute('aria-hidden','true');
    const returns=()=>[foot,entrance,fold,loadLine,info];
    let focused=false,peek=false,native=false,desktop=false,running=false,available=false,
        generation=false,activePage='',lastAuto=null,activeShell,device,layout;
    let hoverTimer,toastTimer,refreshJob=0;
    let formObserver,chatObserver,generationObserver;
    let picker,speedBtn,line,roll,resume,paceValue,slower,faster;
    const view=()=>({focused,peek,page:activePage,running,generating:generation});
    let meter=null,meterValue=-1;
    const fades=[];
    function detach(){
        wake();meter?.cancel();meter=null;meterValue=-1;
        device?.abort();activeShell?.dispose();activeShell=null;
    }
    function attach(panel){
        detach();
        desktop=!compact.matches;
        native=desktop&&prefs.get().dockNative;
        foot.classList.remove('jt3-tools-away');
        foot.innerHTML=baseFoot;
        const q=s=>foot.querySelector(s);
        picker=q('.jt2-gears');speedBtn=q('.jt2-rate');line=q('.jt2-under i');
        roll=q('.jt2-roll');resume=q('.jt2-continue');paceValue=q('.jt2-pace output');
        slower=q('[data-jt=slower]');faster=q('[data-jt=faster]');
        showSpeeds(false);lastAuto=null;running=false;
        device=new AbortController();
        const local=(el,event,fn,options={})=>el.addEventListener(event,fn,{...options,signal:device.signal});
        activeShell=compact.ui.attach({panel,foot,entrance,form,chat,listen:local,enabled,view,route,
            close:()=>route('close'),tap:onTap,wake,hide:scheduleHide,show:showForm});
    }
    function showSpeeds(value){
        picker.hidden=!value;foot.classList.toggle('jt2-tuning',value);
        speedBtn.setAttribute('aria-expanded',String(value));
    }
    const onTap=e=>{
        const b=e.target.closest('[data-jt]');
        if(!b||b.disabled||!enabled())return;
        e.stopPropagation();
        const id=b.dataset.jt;
        if(id==='gears'){
            showSpeeds(picker.hidden);
            if(e.detail===0)(picker.hidden?speedBtn:picker.querySelector('button')).focus({preventScroll:true});
            return;
        }
        if(id.startsWith('gear-')){
            showSpeeds(false);route('rate',id.slice(5));
            if(e.detail===0)speedBtn.focus({preventScroll:true});
            return;
        }
        route(id);
    };
    for(const el of [foot,fold])listen(el,'click',onTap);
    listen(foot,'keydown',e=>{
        if(e.key==='Escape'&&!picker.hidden){
            e.preventDefault();e.stopPropagation();showSpeeds(false);speedBtn.focus({preventScroll:true});
        }
    });
    function message(str){
        if(!enabled())return;
        clearTimeout(toastTimer);info.textContent=str;info.hidden=false;
        toastTimer=setTimeout(()=>info.hidden=true,2700);
    }
    function panelPage(page,current){
        activePage=page;
        if(page)wake();
        if(current.desktop)body.classList.toggle('jt2-open',Boolean(page));
        toolsView(page,current);
    }
    function toolsView(page,current){
        layout=current;
        activeShell?.render(page,layout,prefs.get());
        entrance.setAttribute('aria-expanded',String(Boolean(page)));
    }
    function paint(s,current){
        if(!enabled()||!activeShell)return;
        const p=prefs.get();
        if(running!==s.auto){running=s.auto;wake();toolsView(activePage,current)}
        const mode=s.auto?'running':s.paused&&!s.position.end?'paused':'idle';
        if(lastAuto!==mode){
            lastAuto=mode;
            foot.classList.toggle('jt2-paused',mode==='paused');
            foot.classList.toggle('is-rolling',s.auto);
            if(!s.auto)showSpeeds(false);
            const caption=s.auto?'暂停':mode==='paused'?'继续':'滚读';
            roll.innerHTML=icon(s.auto?'pause':'auto',18)+'<span>'+caption+'</span>';
            roll.title=caption==='滚读'?'开始滚读':caption+'滚读';
            roll.setAttribute('aria-label',roll.title);roll.setAttribute('aria-pressed',String(s.auto));
        }
        available=s.available;
        if(s.auto&&(paceValue.textContent!==String(current.speed)||speedBtn.dataset.rate!==p.pace)){
            speedBtn.dataset.rate=p.pace;
            const title=rates.find(r=>r[0]===p.pace)?.[1]||'手动';
            text('span',title,speedBtn);
            speedBtn.setAttribute('aria-label',title+'，每秒 '+current.speed+' 像素，选择滚读档位');
            for(const b of picker.querySelectorAll('[data-jt^=gear-]'))b.setAttribute('aria-pressed',String(b.dataset.jt==='gear-'+p.pace));
            paceValue.textContent=String(current.speed);paceValue.title='每秒 '+current.speed+' 像素';
            slower.disabled=current.speed<=6;faster.disabled=current.speed>=84;
        }
        const hidden=!(focused||s.available&&(p.readout||s.restore||s.auto||mode==='paused'));
        if(foot.hidden!==hidden)foot.hidden=hidden;
        chat.parentElement?.classList.toggle('jt2-has-foot',!hidden);
        if(resume.hidden===Boolean(s.restore))resume.hidden=!s.restore;
        foot.classList.toggle('has-resume',Boolean(s.restore));
        chat.parentElement?.classList.toggle('jt3-extra-foot',desktop&&!hidden&&!focused&&(s.auto||mode==='paused'||!!s.restore));
        if(roll.disabled!==(!s.available||s.busy))roll.disabled=!s.available||s.busy;
        progress(s.position.ratio);
    }
    // Style/class attribute writes trigger whole-page work in some host extensions.
    // The meter is a paused animation, so moving it never mutates the chat DOM.
    function progress(ratio){
        if(!line||foot.hidden)return;
        const sample=Math.round(1000*ratio);
        if(sample===meterValue)return;
        meterValue=sample;
        if(!meter&&line.animate){
            try{
                meter=line.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:1000,fill:'both'});
                meter.pause();
            }catch{meter?.cancel();meter=null}
        }
        if(meter)meter.currentTime=sample;
        else line.style.transform='scaleX('+sample/1000+')';
    }
    function updateExtras(){
        if(!enabled())return;
        const has=!!form.querySelector('#pelican-bar,#qr--bar .qr--button');
        const folded=prefs.get().toolFold;
        if(fold.hidden===has)fold.hidden=!has;
        if(!has)return;
        const note=(folded?'展开':'收起')+'插件栏';
        if(fold.title!==note){
            fold.setAttribute('aria-expanded',String(!folded));fold.title=note;fold.setAttribute('aria-label',note);
            text('span',folded?'展开':'收起',fold);
        }
    }
    // A freshly rendered paragraph can become Chromium's scroll anchor at
    // the tail even with ST auto-scroll off. Exclude just this reply, never
    // rewrite scrollTop or change the user's setting.
    const autoScroll=byId('auto_scroll_chat_to_bottom');
    if(autoScroll)listen(autoScroll,'input',()=>{
        if(enabled()&&generation)chat.classList.toggle('jt2-manual-scroll',!autoScroll.checked);
    });
    function gen(){
        if(!enabled())return;
        const now=Boolean(generating());
        const match=area.style.backgroundImage.match(/linear-gradient\(.+?(\d+(?:\.\d+)?)%/);
        const known=Boolean(match);
        if(known)loadLine.style.setProperty('--generated',clamp(+match[1],0,100)+'%');
        body.classList.toggle('jt2-known',known);
        body.classList.toggle('jt2-working',now||known);
        if(now===generation)return;
        generation=now;
        chat.classList.toggle('jt2-manual-scroll',now&&ctx().powerUserSettings?.auto_scroll_chat_to_bottom===false);
        if(now){wake();route('generating')}
    }
    // Resolve group members in their native order, including when the oldest messages
    // have not been loaded. Prefer the avatar id so namesakes can be distinguished.
    const actorMap=new Map(),names=new Map();
    let actorGroup;
    function prepareActors(c){
        actorMap.clear();names.clear();actorGroup=c.groupId;
        if(!prefs.get().actors||actorGroup==null||actorGroup==='')return;
        const group=c.groups?.find(g=>String(g.id)===String(c.groupId));
        const aliases=new Map((c.characters||[]).filter(Boolean).map(row=>[row.avatar,row.name]));
        for(const avatar of group?.members||[]){
            const i=actorMap.size;
            actorMap.set(avatar,i);
            const name=aliases.get(avatar);if(name&&!names.has(name))names.set(name,i);
        }
    }
    function actor(el,c){
        if(actorGroup!==c.groupId)prepareActors(c);
        const name=el.getAttribute('ch_name')||el.querySelector('.name_text')?.textContent||'';
        const avatar=c.chat[floorOf(el)]?.original_avatar;
        let n=actorMap.get(avatar)??names.get(name);
        if(n==null){
            n=actorMap.size;
            actorMap.set(avatar||name,n);names.set(name,n);
        }
        return String(n%6);
    }
    let near=null;
    const marginTemplate=node('button','jt2-ui jt3-margin');
    marginTemplate.type='button';marginTemplate.innerHTML=icon('hub',16);
    marginTemplate.setAttribute('aria-label','展开消息操作');
    marginTemplate.setAttribute('aria-expanded','false');
    function addMargin(el){
        if(!el.lastElementChild?.classList.contains('jt3-margin'))el.append(marginTemplate.cloneNode(true));
    }
    function label(el,c=ctx()){
        if(!el.matches('.mes:not(.smallSysMes)[is_system="false"]'))return;
        const p=prefs.get();
        if(p.mode==='novel'){
            if(near)near.observe(el);else addMargin(el);
        }
        if(el.getAttribute('is_user')==='true'){
            let b=el.querySelector(':scope > .jt2-folded');
            if(!focused||p.player==='show'){
                b?.remove();el.classList.remove('jt2-reveal');return;
            }
            if(!b){
                b=node('button','jt2-ui jt2-folded');b.type='button';
                b.innerHTML='<span></span>'+icon('down',16);
                el.prepend(b);
            }
            const open=el.classList.contains('jt2-reveal');
            b.setAttribute('aria-expanded',String(open));
            text('span',open?'收起我的发言':'我的发言 · #'+floorOf(el),b);
        }else if(p.actors&&c.groupId!=null&&c.groupId!==''){
            el.dataset.jt2Actor=actor(el,c);
        }else delete el.dataset.jt2Actor;
    }
    function decorate(){
        if(!enabled())return;
        const c=ctx(),p=prefs.get();
        prepareActors(c);
        near?.disconnect();near=null;
        const novel=p.mode==='novel',group=p.actors&&c.groupId!=null&&c.groupId!=='';
        const folding=focused&&p.player!=='show';
        if(novel&&chat.children.length>=80&&'IntersectionObserver' in window){
            near=new IntersectionObserver((entries,observer)=>{
                if(!enabled()||near!==observer)return;
                for(const entry of entries)if(entry.isIntersecting&&entry.target.parentElement===chat){
                    addMargin(entry.target);observer.unobserve(entry.target);
                }
            },{root:chat,rootMargin:'70% 0px'});
        }
        if(!novel){
            for(const button of chat.querySelectorAll(':scope>.mes>.jt3-margin')){
                button.parentElement.classList.remove('jt3-expanded');button.remove();
            }
        }
        if(!group)for(const el of chat.querySelectorAll(':scope>.mes[data-jt2-actor]'))delete el.dataset.jt2Actor;
        if(!folding)for(const b of chat.querySelectorAll(':scope>.mes>.jt2-folded')){
            b.parentElement.classList.remove('jt2-reveal');b.remove();
        }
        if(novel||group||folding)for(const el of chat.children)label(el,c);
    }
    function reveal(el){
        if(focused&&prefs.get().player!=='show'){el.classList.add('jt2-reveal');label(el)}
    }
    let lastView='';
    function sync(page,layout,s){
        const p=prefs.get();
        if(!p.softRead)wake();
        activePage=page;desktop=layout.desktop;
        if(page)wake();
        body.classList.toggle('jt2-native',native&&desktop);
        body.classList.toggle('jt2-focus',focused);
        body.classList.toggle('jt2-peek',focused&&peek);
        const group=ctx().groupId;
        const changed=[focused?p.player:'show',p.actors&&group!=null?group:'',p.mode==='novel'].join('-');
        if(lastView!==changed){lastView=changed;decorate()}
        if(focused&&!s.available)focus(false);
        toolsView(page,layout);updateExtras();paint(s,layout);
    }
    function nativeBar(value){
        native=value;
        if(enabled())body.classList.toggle('jt2-native',native&&desktop);
    }
    function showForm(value,focusText=false){
        if(!focused)return;
        clearTimeout(hoverTimer);
        peek=value;body.classList.toggle('jt2-peek',value);
        if(!value&&form.contains(document.activeElement))document.activeElement.blur();
        if(value&&focusText)area.focus({preventScroll:true});
    }
    function focus(value){
        if(value&&!available){notify('进入一段聊天后就可以沉浸阅读。');return}
        if(value&&(byId('curEditTextarea')||byId('dialogue_del_mes')&&getComputedStyle(byId('dialogue_del_mes')).display!=='none')){
            notify('请先完成消息编辑或退出删除模式。');return;
        }
        if(value===focused)return;
        if(value){
            nativeBar(false);
            if(form.contains(document.activeElement))document.activeElement.blur();
        }
        clearTimeout(hoverTimer);focused=value;peek=Boolean(value&&area.value);
        for(const el of chat.querySelectorAll('.jt2-reveal'))el.classList.remove('jt2-reveal');
        if(enabled())update();
    }
    function scheduleHide(){
        clearTimeout(hoverTimer);
        if(!focused||!peek||area.value||generation)return;
        hoverTimer=setTimeout(()=>{
            if(!form.matches(':hover,:focus-within')&&!foot.matches(':hover')&&!area.value&&!generation)showForm(false);
        },600);
    }
    // Keep motion on the periphery. Leave the scrolling surface and layout alone.
    let fadeTimer=0;
    function readQuiet(){
        if(fadeTimer||fades.length||!enabled()||!prefs.get().softRead||generation||activePage||running||form.contains(document.activeElement))return;
        fadeTimer=setTimeout(()=>{
            fadeTimer=0;
            if(!enabled()||!prefs.get().softRead||generation||activePage||running||form.contains(document.activeElement))return;
            const targets=desktop?[byId('jt2-dock')]:Array.from(foot.children).filter(el=>el.tagName==='BUTTON'&&!el.hidden);
            const duration=compact.options.lite||matchMedia('(prefers-reduced-motion: reduce)').matches?0:160;
            for(const el of targets){
                if(!el?.animate||el.hidden||el.matches(':focus-within'))continue;
                if(desktop&&(focused||compact.options.pin))continue;
                try{fades.push(el.animate([{opacity:1},{opacity:.63}],{duration,fill:'forwards'}))}catch{}
            }
        },620);
    }
    function wake(){
        clearTimeout(fadeTimer);fadeTimer=0;
        for(const animation of fades)animation.cancel();
        fades.length=0;
        if(foot.classList.contains('jt3-tools-away')){
            foot.classList.remove('jt3-tools-away');chat.classList.remove('jt3-tools-away');
        }
    }
    listen(chat,'wheel',readQuiet,{passive:true});
    listen(chat,'pointercancel',readQuiet,{passive:true});
    for(const el of [foot,form,entrance]){
        listen(el,'pointerenter',wake,{passive:true});listen(el,'focusin',wake);
        listen(el,'pointerdown',wake,{passive:true});
    }
    listen(form,'focusout',scheduleHide);
    listen(area,'input',()=>{if(focused&&!peek&&area.value)showForm(true)});
    listen(chat,'click',e=>{
        if(!enabled()||e.defaultPrevented)return;
        const margin=e.target.closest('button.jt3-margin');
        if(margin?.parentElement?.parentElement===chat){
            e.stopPropagation();
            const expanded=margin.parentElement.classList.toggle('jt3-expanded');
            margin.setAttribute('aria-expanded',String(expanded));
            margin.setAttribute('aria-label',expanded?'收起消息操作':'展开消息操作');return;
        }
        if(!focused)return;
        const b=e.target.closest('.jt2-folded');
        if(b){
            const el=b.closest('#chat>.mes');
            if(el&&b.parentElement===el){e.stopPropagation();el.classList.toggle('jt2-reveal');label(el)}
        }else if(peek&&!area.value&&!generation)showForm(false);
    });
    // Two animation opportunities let CSS cache real intrinsic heights first.
    // The 80-row threshold keeps normal short conversations completely native.
    let warm=0;
    function warmRows(){
        cancelAnimationFrame(warm);
        if(chat.children.length<80||!CSS.supports('contain-intrinsic-block-size','auto none')){
            chat.classList.remove('jt3-long');return;
        }
        warm=requestAnimationFrame(()=>{warm=requestAnimationFrame(()=>{
            warm=0;
            if(enabled()&&chat.children.length>=80)chat.classList.add('jt3-long');
        })});
    }
    function mount(){
        body.append(info);(byId('top-settings-holder')||body).append(entrance);chat.after(foot);
        byId('leftSendForm').after(fold);byId('send_form').append(loadLine);
        formObserver=new MutationObserver(()=>{cancelAnimationFrame(refreshJob);refreshJob=requestAnimationFrame(updateExtras)});
        formObserver.observe(byId('send_form'),{childList:true,subtree:true});
        generationObserver=new MutationObserver(gen);
        generationObserver.observe(body,{attributes:true,attributeFilter:['data-generating']});
        for(const el of [area,byId('mes_stop')])generationObserver.observe(el,{attributes:true,attributeFilter:['style','class']});
        chatObserver=new MutationObserver(changes=>{
            if(chat.classList.contains('jt3-long')!==(chat.children.length>=80))warmRows();
            if(!focused&&!prefs.get().actors&&prefs.get().mode!=='novel')return;
            const c=ctx();
            for(const entry of changes){
                if(near)for(const el of entry.removedNodes)if(el.nodeType===1)near.unobserve(el);
                for(const el of entry.addedNodes)if(el.nodeType===1)label(el,c);
            }
        });
        chatObserver.observe(chat,{childList:true});warmRows();
        gen();
    }
    function clear(){
        detach();
        wake();
        formObserver?.disconnect();generationObserver?.disconnect();chatObserver?.disconnect();
        clearTimeout(hoverTimer);clearTimeout(toastTimer);cancelAnimationFrame(refreshJob);
        chat.parentElement?.classList.remove('jt2-has-foot','jt3-extra-foot');
        near?.disconnect();near=null;
        cancelAnimationFrame(warm);chat.classList.remove('jt2-manual-scroll','jt3-long');
        for(const e of returns())e.remove();
        for(const e of chat.querySelectorAll(':scope > .mes')){
            delete e.dataset.jt2Actor;e.classList.remove('jt2-reveal','jt2-arrived','jt3-expanded');e.querySelector(':scope > .jt3-margin')?.remove();
            e.querySelector(':scope > .jt2-folded')?.remove();
        }
        actorMap.clear();names.clear();actorGroup=null;
        showSpeeds(false);lastAuto=null;info.hidden=true;focused=peek=generation=running=available=false;lastView=activePage='';
    }
    return {mount,attach,clear,paint,sync,panelPage,focus,nativeBar,message,decorate,reveal,gen,showForm,wake,
        get focused(){return focused},get peek(){return peek},get desktop(){return desktop},get native(){return native},get running(){return running}};
}
