import {make,node,icon,btn} from './ui.js';

// One top-layer dialog at a time. All variable copy is attached as text or values.
export function createDialog({listen,journal,closePanel}){
    const box=make('dialog','jt2-pop','<header><h2 id="jt2-pop-title"></h2>'+btn('close','关闭',icon('close',18),'jt2-icon')+'</header><section></section><footer></footer>');
    const title=box.querySelector('h2'),main=box.querySelector('section'),end=box.querySelector('footer');
    box.setAttribute('aria-labelledby',title.id);
    let dispose=null;
    function close(){
        if(box.open)box.close();
        const previous=dispose;dispose=null;
        box.remove();main.replaceChildren();end.replaceChildren();previous?.();
    }
    function open(name,label,render){
        close();journal.pause();closePanel();
        box.dataset.name=name;title.textContent=label;
        document.body.append(box);
        const focus=render(main,end,fn=>{dispose=fn});
        box.showModal();
        (focus||box.querySelector('header button'))?.focus({preventScroll:true});
    }
    listen(box,'cancel',e=>{e.preventDefault();close()});
    listen(box,'close',()=>{if(!box.open&&box.isConnected)close()});
    listen(box,'keydown',e=>{e.stopPropagation()});
    listen(box,'click',e=>{
        e.stopPropagation();
        if(e.target.closest('[data-jt=close]'))close();
    });
    return {open,close,active:()=>box.open?box.dataset.name:'',box};
}
export function action(label,run,css='jt2-link',symbol=''){
    const b=node('button',css);b.type='button';
    if(symbol)b.innerHTML=icon(symbol,16);
    b.append(document.createTextNode(label));
    b.addEventListener('click',run);return b;
}
export function field(label,value,limit,tag='input'){
    const el=node(tag,'jt2-field');
    if(tag==='input')el.type='text';
    el.autocomplete='off';el.maxLength=limit;el.value=value;
    el.setAttribute('aria-label',label);el.placeholder=label;
    return el;
}
