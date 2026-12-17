/* One owner for programmatic scrolling. No listeners or timers while stopped. */
import {clamp} from './state.js';

// Keep all distance on the host's native scrollport. At slow speeds an integer
// pixel can span several refreshes. Sample a paused ±1px effect for that residual
// instead of invalidating chat.style, and remove it immediately on interruption.
function fractionalEffect(chat,lite){
    if(lite||typeof chat.animate!=='function'||!('translate' in chat.style)||
        getComputedStyle(chat).translate!=='none'||matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
    let effect;
    try{
        effect=chat.animate([{translate:'0 -1px'},{translate:'0 1px'}],{duration:2000,fill:'both'});
        effect.pause();effect.currentTime=1000;
        return effect;
    }catch{effect?.cancel();return null}
}

export function createScroller(chat,{speed,alive,blocked,heartbeat,done}){
    let frame=0,effect=null;
    function stop(){
        if(!frame)return;
        cancelAnimationFrame(frame);frame=0;
        effect?.cancel();effect=null;
        chat.classList.remove('jt2-rolling');
    }
    function start(lite){
        if(frame)return;
        const quantum=.5/Math.max(1,devicePixelRatio);
        let previous=0,check=0,save=performance.now();
        let target=chat.scrollTop,actual=target,limit=chat.scrollHeight-chat.clientHeight;
        effect=fractionalEffect(chat,lite);
        chat.classList.add('jt2-rolling');
        function move(t){
            if(document.hidden||!alive()){done();return}
            if(t-check>=500||!check){
                if(blocked()||document.querySelector('dialog[open]')){done();return}
                check=t;limit=chat.scrollHeight-chat.clientHeight;
                const store=t-save>12000;
                heartbeat(store);
                if(store)save=t;
                if(!frame)return;
            }
            if(previous)target+=clamp(t-previous,0,65)*speed()/1000;
            previous=t;
            if(target>=limit-.1){
                limit=chat.scrollHeight-chat.clientHeight;
                if(target>=limit-.1){chat.scrollTop=limit;done();return}
            }
            if(Math.abs(target-actual)>=quantum){
                chat.scrollTop=target;actual=chat.scrollTop;
            }
            if(effect)effect.currentTime=1000*(1+clamp(actual-target,-1,1));
            frame=requestAnimationFrame(move);
        }
        frame=requestAnimationFrame(move);
    }
    return {start,stop,get active(){return frame!==0}};
}
