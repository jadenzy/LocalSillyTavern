import {make,icon,btn,tool} from './ui.js';
import {byId,defaults,drawers} from './state.js';

export function attach({panel,foot,entrance,form,listen,route,view,tap,wake,hide,show}){
    const dock=make('nav','jt2-dock','');
    dock.setAttribute('aria-label','书房工具栏');
    const footer=document.createElement('footer');
    footer.innerHTML='<small id="jt2-hint"></small>'+btn('done','完成','完成','jt2-filled');
    panel.append(footer);
    const expand=document.createElement('button');
    expand.className='jt3-expand';expand.type='button';
    expand.innerHTML=icon('up',16)+'展开设置';
    panel.querySelector('header').append(expand);
    let overlays=false;
    const restore=()=>{if(panel.dataset.sheet==='preview')delete panel.dataset.sheet};
    listen(expand,'click',restore);
    listen(panel,'jt3expand',restore);
    listen(panel,'jt3preset',()=>{
        if(overlays&&panel.dataset.page==='plans'){
            panel.dataset.sheet='preview';
            panel.querySelector('.jt2-content').scrollTop=0;
        }
    });
    entrance.innerHTML=icon('reading',20)+'<span>书房</span>';entrance.dataset.jt='return';
    entrance.title='返回书房工具';entrance.setAttribute('aria-label',entrance.title);
    document.body.append(dock);
    listen(dock,'click',tap);listen(entrance,'click',tap);
    // The host closes an open drawer on any outside press. Let its own toggle handle these buttons instead.
    for(const name of ['mousedown','touchstart'])listen(dock,name,e=>{
        if(drawers[e.target.closest('[data-jt]')?.dataset.jt])e.stopPropagation();
    },{passive:true});
    const panes=Object.entries(drawers).map(([k,id])=>[k,byId(id)?.querySelector(':scope>.drawer-content')]).filter(([,el])=>el);
    const markDrawers=()=>{
        for(const [k,el] of panes)dock.querySelector('[data-jt='+k+']')?.setAttribute('aria-pressed',String(el.classList.contains('openDrawer')));
    };
    const drawerObserver=new MutationObserver(markDrawers);
    for(const [,el] of panes)drawerObserver.observe(el,{attributes:true,attributeFilter:['class']});
    listen(dock,'pointerenter',wake,{passive:true});listen(dock,'focusin',wake);
    listen(form,'pointerenter',wake);listen(form,'pointerleave',hide);
    listen(foot,'pointerleave',hide);
    listen(foot,'pointermove',e=>{
        const v=view();if(!v.focused||v.peek||v.generating||e.pointerType!=='mouse'||v.page)return;
        if(e.clientY>innerHeight-8)show(true);
    },{passive:true});
    listen(document,'keydown',e=>{
        if(e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable]')||e.isComposing||!e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
        if(document.querySelector('dialog[open]'))return;
        const action={KeyR:'reading',KeyI:'focus',KeyB:'marks'}[e.code];
        if(action){e.preventDefault();route(action)}
    });
    let signature='',highlight='';
    function render(page,layout,p){
        overlays=!layout.side&&layout.standard&&layout.screenHeight>=360;
        if(!overlays||page!=='plans')restore();
        const order=p.order||defaults,v=view();
        const sig=[...order,layout.night,v.running,v.focused,layout.icons].join('.');
        if(sig!==signature){
            signature=sig;highlight=null;
            const group=k=>['shelf','toc','marks'].includes(k)?1:k==='bar'||drawers[k]?3:2;
            dock.classList.toggle('jt3-many',order.length>8);
            dock.innerHTML=order.map((k,i)=>{
                const badge=k==='night'&&layout.night?'day':k==='focus'&&v.focused?'exit':k==='auto'&&v.running?'pause':k;
                return (i&&group(order[i-1])!==group(k)?'<i aria-hidden="true"></i>':'')+tool(k,badge);
            }).join('');
        }
        const chosen=!page||page==='toc'||page==='marks'?page:'reading';
        if(highlight===chosen)return;
        highlight=chosen;
        for(const b of dock.querySelectorAll('button')){
            const id=b.dataset.jt;
            b.setAttribute('aria-pressed',String(id===chosen||id==='focus'&&v.focused||id==='auto'&&v.running));
        }
        markDrawers();
    }
    return {render,dispose(){drawerObserver.disconnect();restore();expand.remove();dock.remove();footer.remove()}};
}
