import {make,icon,btn,titles} from './ui.js';

export function attach({panel,foot,entrance,chat,listen,route,enabled,view,close}){
    entrance.innerHTML='<b>Aa</b>';entrance.dataset.jt='reading';
    entrance.title='阅读设置';entrance.setAttribute('aria-label',entrance.title);
    let canPreview=false,chosenHeight='';
    const header=panel.querySelector('header'),grip=document.createElement('button');
    grip.type='button';grip.className='jt2-handle';grip.innerHTML='<span></span>';
    grip.dataset.jt='resize-sheet';grip.setAttribute('aria-label','调整面板高度');header.prepend(grip);
    const expandBox=document.createElement('button');
    expandBox.className='jt3-expand';expandBox.type='button';
    expandBox.innerHTML=icon('up',16)+'展开设置';header.append(expandBox);
    function resize(height){
        chosenHeight=height;
        if(height)panel.dataset.sheet=height;
        else delete panel.dataset.sheet;
        grip.setAttribute('aria-label',height==='half'?'展开阅读设置':'收起为半屏');
    }
    function expand(){
        resize(chosenHeight);
        const pane=panel.querySelector('.jt2-content');
        requestAnimationFrame(()=>{if(pane.isConnected)pane.scrollTop=0});
    }
    listen(expandBox,'click',expand);
    listen(panel,'jt3expand',expand);
    listen(panel,'jt3preset',()=>{
        if(!canPreview||panel.dataset.page!=='plans')return;
        const compact=panel.dataset.sheet==='preview';
        const base=panel.querySelector('.jt2-plan.is-base');
        const label=base?'保留偏好 · 展开':'展开设置';
        if(expandBox.textContent!==label)expandBox.innerHTML=icon('up',16)+label;
        if(compact)return;
        panel.dataset.sheet='preview';
        grip.setAttribute('aria-label','展开阅读设置');
        const pane=panel.querySelector('.jt2-content');
        requestAnimationFrame(()=>{if(pane.isConnected)pane.scrollTop=0});
    });
    const nav=make('nav','jt2-mobile-nav','','');nav.setAttribute('aria-label','快捷入口');
    panel.append(nav);
    foot.querySelector('.jt2-pace').insertAdjacentHTML('beforebegin',
        btn('toc','目录',icon('toc',18)+'<span>目录</span>','jt2-contents')+
        btn('reading','阅读设置',icon('reading',18)+'<span>阅读</span>','jt2-mreading'));
    foot.querySelector('.jt2-write').insertAdjacentHTML('beforebegin',btn('focus','沉浸阅读',icon('focus',18)+'<span>沉浸</span>','jt2-mfocus'));
    let drag,ignore=0,down,start,timer=0,skip=0,selected;
    listen(header,'pointerdown',e=>{
        if(!canPreview||!e.isPrimary||e.button!==0||e.target.closest('button:not(.jt2-handle)'))return;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY};
        (e.target.closest('.jt2-handle')||header).setPointerCapture(e.pointerId);
    });
    listen(header,'pointermove',e=>{
        if(drag?.id!==e.pointerId)return;
        const dy=e.clientY-drag.y;
        if(Math.abs(dy)>6)panel.style.translate='0 '+Math.max(-24,Math.min(96,dy*.4))+'px';
    });
    function release(e){
        if(drag?.id!==e.pointerId)return;
        panel.style.removeProperty('translate');
        const dy=e.clientY-drag.y,dx=e.clientX-drag.x;
        drag=null;
        if(e.type==='pointercancel'||Math.abs(dx)>Math.abs(dy)||Math.abs(dy)<28)return;
        ignore=performance.now()+380;
        if(dy>110||dy>40&&panel.dataset.sheet==='half')close();
        else resize(dy>0?'half':'full');
    }
    listen(header,'pointerup',release);listen(header,'pointercancel',release);
    listen(grip,'click',e=>{
        e.stopPropagation();
        if(ignore>performance.now()||!canPreview)return;
        if(panel.dataset.sheet==='preview')expand();
        else resize(panel.dataset.sheet==='half'?'full':'half');
    });
    // Some WebViews suppress a stationary tap immediately after closing a drawer.
    listen(entrance,'pointerdown',e=>{
        clearTimeout(timer);skip=0;
        start=e.pointerType==='touch'&&e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()}:null;
    });
    listen(entrance,'pointercancel',()=>{start=null});
    listen(entrance,'pointerup',e=>{
        const a=start;start=null;
        if(!a||a.id!==e.pointerId||performance.now()-a.t>500||Math.hypot(e.clientX-a.x,e.clientY-a.y)>9)return;
        const prev=view().page;
        timer=setTimeout(()=>{
            if(!enabled()||view().page!==prev||!entrance.isConnected||document.querySelector('dialog[open]'))return;
            skip=performance.now()+380;route('reading');
        },100);
    });
    listen(entrance,'click',e=>{
        clearTimeout(timer);
        if(e.detail&&performance.now()<skip){e.stopPropagation();return}
        route('reading');
    });
    const avoid='button,input,textarea,select,details,summary,a,video,audio,iframe,pre,code,canvas,[contenteditable],.interactable,.mes_buttons,.swipe_right,.swipe_left,[data-jt2-ignore],.mes_text [role],.mes_text div:not([data-jt2-prose])';
    // The journal pauses rolling on pointerdown. Remember the state before
    // that happens, so the very same tap cannot hide the new Continue button.
    listen(chat,'pointerdown',e=>{
        const {page,running}=view();
        down=e.isPrimary&&!running?{x:e.clientX,y:e.clientY,t:performance.now(),page}:null;
    },{capture:true,passive:true});
    listen(chat,'pointercancel',()=>{down=null},{passive:true});
    listen(chat,'click',e=>{
        const a=down;down=null;
        if(!a||a.page||view().generating||view().running||e.target.closest('button.jt3-margin')||e.defaultPrevented||e.target.closest(avoid)||!getSelection()?.isCollapsed)return;
        if(performance.now()-a.t>430||Math.hypot(a.x-e.clientX,a.y-e.clientY)>8)return;
        const b=chat.getBoundingClientRect(),x=(e.clientX-b.left)/b.width;
        // Extend a short tap over the edge of plain text only. The actual
        // pointer target stays in the gutter for selection, swipes and links.
        if((x<=.22||x>=.78)&&!foot.classList.contains('jt3-tools-away')){
            const edge=e.target.closest('#chat>.mes')?.querySelector(':scope>.jt3-margin');
            if(edge){
                const r=edge.getBoundingClientRect();
                if(r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
                    edge.click();return;
                }
            }
        }
        if(x>.22&&x<.78){
            if(foot.contains(document.activeElement))document.activeElement.blur();
            chat.classList.toggle('jt3-tools-away',foot.classList.toggle('jt3-tools-away'));
        }
    });
    function render(page,layout){
        canPreview=layout.screenWidth<=789&&layout.screenHeight>=481;
        if((page!=='plans'||!canPreview)&&panel.dataset.sheet==='preview')expand();
        if(!page){selected=null;return}
        if(!panel.dataset.sheet&&chosenHeight&&canPreview)resize(chosenHeight);
        if(selected===page)return;
        selected=page;
        const list=page==='toc'||page==='marks';
        nav.innerHTML=['toc','marks','reading','shelf'].map(k=>
            k==='reading'&&!list?btn('done','完成阅读设置',icon('check',18)+'完成','jt2-mobile-done'):
            btn(k==='reading'?'plans':k,titles[k],icon(k,18)+titles[k],'','aria-pressed="'+(page===k)+'"')).join('');
    }
    return {render,dispose(){
        clearTimeout(timer);nav.remove();grip.remove();expandBox.remove();panel.style.removeProperty('translate');
        delete panel.dataset.sheet;foot.classList.remove('jt3-tools-away');chat.classList.remove('jt3-tools-away');
    }};
}
