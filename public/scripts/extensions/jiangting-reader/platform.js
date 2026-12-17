import {read,write,clamp} from './state.js';

// Keep layout and local choices separate from the role's typography.
// A narrow desktop window may need a sheet, but it is still a desktop device.
export function createPlatform(scope,notify,changed,listen){
    const key=scope+'.interface3',saved=read(key,{});
    const options={layout:['mobile','desktop'].includes(saved?.layout)?saved.layout:'auto',
        icons:saved?.icons===true,pin:saved?.pin===true,lite:saved?.lite===true,
        frames:['light','off'].includes(saved?.frames)?saved.frames:'auto'};
    const touch=matchMedia('(pointer: coarse)'),hover=matchMedia('(hover: hover)');
    let active=null,pending=null,disposed=false;
    const failures={mobile:0,desktop:0};
    const modules=new Map();
    const standard=()=>!document.body.matches('.movingUI,.waifuMode');
    function wanted(){
        if(!standard()||innerWidth<570)return 'mobile';
        if(options.layout!=='auto')return options.layout;
        if(touch.matches&&!hover.matches)return innerWidth<1200||innerHeight<560?'mobile':'desktop';
        return innerWidth<740?'mobile':'desktop';
    }
    for(const mq of [touch,hover])listen(mq,'change',changed);
    function set(name,value){
        if(name==='layout'?!['auto','mobile','desktop'].includes(value):
            name==='frames'?!['auto','light','off'].includes(value):
            !['icons','pin','lite'].includes(name)||typeof value!=='boolean')return;
        if(options[name]===value)return;
        options[name]=value;
        if(!write(key,options))notify('设备选项仅在本次打开时有效。');
        changed();
    }
    function cancel(){
        if(!pending)return;
        const job=pending;pending=null;clearTimeout(job.timeout);job.done();job.link.remove();
    }
    function load(commit,fail,attempt=0){
        if(disposed)return;
        const id=wanted();
        if(pending?.id===id)return;
        cancel();
        if(active?.id===id){commit(false);return}
        const link=document.createElement('link'),job={id,link};
        const source=ext=>{
            const url=new URL(id+'.'+ext,import.meta.url);
            if(failures[id])url.searchParams.set('reconnect',String(failures[id]));
            return url.href;
        };
        link.rel='stylesheet';link.media='not all';link.href=source('css');
        link.dataset.jt3=id;
        const css=new Promise((resolve,reject)=>{
            job.done=link.onload=resolve;
            link.onerror=()=>reject(Error(id+'.css'));
        });
        const expiry=new Promise((_,reject)=>{
            job.timeout=setTimeout(()=>reject(Error('载入超时 '+id)),9000);
        });
        pending=job;document.head.append(link);
        const ui=modules.get(id)||import(source('js'));
        Promise.race([Promise.all([ui,css]),expiry]).then(([module])=>{
            if(disposed||pending!==job)return;
            pending=null;clearTimeout(job.timeout);
            modules.set(id,module);
            if(id!==wanted()){link.remove();return load(commit,fail)}
            const previous=active;
            active={id,ui:module,link};link.media='all';
            previous?.link.remove();
            try{commit(true)}catch(error){fail(error)}
        },error=>{
            if(disposed||pending!==job)return;
            cancel();failures[id]++;
            // Dynamic imports cache rejections. Only failed resources get a fresh URL.
            if(!attempt&&id===wanted()){load(commit,fail,1);return}
            fail(error);
        });
    }
    function geometry(p,b,open){
        const narrow=active.id==='mobile',desktop=!narrow;
        const panelWidth=clamp(Math.round(innerWidth*.255),354,402);
        const icons=desktop&&(options.icons||innerWidth<955||innerHeight<540);
        const dock=desktop?(icons?44:clamp(Math.round(innerWidth*.041),56,66)):0;
        const air=desktop?clamp(Math.round(innerWidth*.0115),9,22):0;
        const right=desktop?dock+air+12:0;
        const desired=narrow?innerWidth:Math.min(p.width??b.width,Math.max(500,innerWidth-2*right));
        // On a mouse window keep the current line breaks. A rail only fits
        // when it can coexist with both the whole reading column and dock.
        // Keep the same panel location across all six presets (840–960 px).
        // A wider custom column still gets its full requested width.
        const side=standard()&&(desktop?innerWidth>=Math.max(960,desired)+right+panelWidth+20:innerWidth>=880);
        const panel=side&&open?panelWidth+(desktop?20:12):0;
        const space=innerWidth-panel;
        // Opening the rail should shift an existing column without wrapping it.
        const width=Math.round(Math.min(desired,space-right));
        const left=Math.max(0,Math.round(Math.min((innerWidth-width)/2,space-right-width)));
        const gutter=narrow?Math.min(p.margin??b.margin,innerWidth<420?36:56):Math.min(b.margin,Math.round(width*.093));
        return {narrow,desktop,side,standard:standard(),panelWidth,icons,dock,air,width,left,gutter};
    }
    function clear(){cancel();active?.link.remove();active=null}
    return {load,set,options,standard,wanted,geometry,clear,
        get current(){return active?.id},
        get touch(){return touch.matches||!hover.matches},
        get matches(){return (active?.id||wanted())==='mobile'},
        get ui(){return active?.ui},
        destroy(){disposed=true;clear();modules.clear()}
    };
}
