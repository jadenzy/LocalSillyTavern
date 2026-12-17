import {velocity,catalog} from './presets.js';
import {looks} from './palettes.js';
import {look,clamp,byId,activeLook} from './state.js';
import {node} from './ui.js';

const url=file=>new URL('art/'+file,import.meta.url).href;
export const isTheme=()=>{
    const root=getComputedStyle(document.documentElement);
    return !!(root.getPropertyValue('--jt-page').trim()&&root.getPropertyValue('--jt-serif').trim());
};
export function current(){
    const root=getComputedStyle(document.documentElement);
    const edition=look(root.getPropertyValue('--jt-edition').trim());
    const color=root.getPropertyValue('--jt-page').trim().toLowerCase();
    return edition||looks.find(p=>p.vars['--jt-page'].toLowerCase()===color)||
        looks.find(p=>p.name===byId('themes')?.value)||looks[0];
}
export function selectTheme(name){
    const selector=byId('themes');
    if(!selector||![...selector.options].some(o=>o.value===name&&!o.disabled))return false;
    if(selector.value!==name){
        selector.value=name;
        selector.dispatchEvent(new Event('change',{bubbles:true}));
    }
    return true;
}
export function createAppearance({prefs,compact,listen,enabled,update,fonts}){
    const body=document.body,root=document.documentElement;
    const color=node('style'),probe=node('div'),wind=node('div');
    color.id='jt2-colors';wind.id='jt2-weather';wind.setAttribute('aria-hidden','true');
    probe.style.cssText='position:fixed!important;top:0;left:0;display:block!important;visibility:hidden!important;pointer-events:none;contain:strict;z-index:-100;box-sizing:content-box;border:0;min-width:0;max-width:none;';
    probe.setAttribute('aria-hidden','true');
    const dark=matchMedia('(prefers-color-scheme: dark)'),still=matchMedia('(prefers-reduced-motion: reduce)');
    const silk=new Image(),canvas=node('canvas'),cache=new Map();
    let warming=0,warmed=false,textureStyle;
    let layout={},applied='',weather='',previous='',baseKey='',base;
    let restingWidth=0,restingHeight=0,restingHeader='';
    const css=new Set();
    function set(k,v){
        k='--jt2-'+k;
        // A PNG can be tens of kilobytes. Keep it off the host's inline
        // style attribute, which other extensions observe on every resize.
        if(k==='--jt2-paper'&&textureStyle){
            textureStyle.setProperty(k,v);return;
        }
        css.add(k);
        if(body.style.getPropertyValue(k)!==String(v))body.style.setProperty(k,String(v));
    }
    function paper(grain){
        if(!grain||compact.options.lite)return 'none';
        if(grain===100||!silk.naturalWidth)return 'url("'+url('silk.png')+'")';
        if(!cache.has(grain)){
            canvas.width=silk.naturalWidth;canvas.height=silk.naturalHeight;
            const gc=canvas.getContext('2d');gc.globalAlpha=grain/100;
            gc.drawImage(silk,0,0);
            cache.set(grain,'url("'+canvas.toDataURL('image/png')+'")');
            if(cache.size>8)cache.delete(cache.keys().next().value);
        }
        return cache.get(grain);
    }
    // Five small 144px textures. Only warm them when a reader actually opens
    // the presets. Skip idle preparation on lightweight and unsupported hosts.
    function warm(){
        if(warming||warmed||compact.options.lite||!silk.naturalWidth||!window.requestIdleCallback)return;
        const steps=catalog.map(item=>item.options.grain).filter(n=>n&&n<100&&!cache.has(n));
        const pass=()=>{
            warming=0;
            if(!enabled()||compact.options.lite)return;
            if(steps.length)paper(steps.shift());
            if(steps.length)warming=requestIdleCallback(pass);else warmed=true;
        };
        if(steps.length)warming=requestIdleCallback(pass);
    }
    listen(silk,'load',()=>{if(enabled())set('paper',paper(prefs.get().grain))});
    silk.src=url('silk.png');
    function measure(){
        // Measure the native custom properties at the root, before the 1.x browser overrides.
        const native=getComputedStyle(root);
        const get=k=>native.getPropertyValue('--jt-'+k).trim();
        const key=[innerWidth,innerHeight,...['size','leading','gap','margin','indent','sheet-width'].map(get),
            native.getPropertyValue('--fontScale'),native.getPropertyValue('--sheldWidth')].join(';');
        if(baseKey===key&&base)return base;
        baseKey=key;
        probe.style.width='var(--jt-sheet-width)';
        probe.style.height='var(--jt-margin)';
        probe.style.fontSize='calc(var(--jt-size) * var(--fontScale, 1))';
        // Outside body so the measurement is independent from the last 1.x/2.x width.
        root.append(probe);
        const metrics=getComputedStyle(probe);
        base={size:Math.round((parseFloat(metrics.fontSize)||18)*2)/2,line:parseFloat(get('leading'))||1.94,
            gap:parseFloat(get('gap'))||.86,indent:parseFloat(get('indent'))!==0,
            margin:Math.round(parseFloat(metrics.height)||20),width:Math.round((parseFloat(metrics.width)||860)/10)*10};
        probe.remove();return base;
    }
    function landscape(motion){
        if(weather===motion)return;
        weather=motion;wind.replaceChildren();wind.remove();
        if(!motion)return;
        wind.dataset.effect=motion;
        for(const side of ['west','east']){
            const layer=node('div','jt2-'+side);
            for(let i=0;i<(motion==='mist'?3:motion==='snow'?24:12);i++){
                const item=node('i');
                const speed=motion==='snow'?11:motion==='mist'?26:motion==='ripples'?7:14;
                item.style.cssText='left:'+(4+Math.random()*89)+'%;top:'+(motion==='snow'||motion==='leaves'||motion==='maple'?-3:motion==='ripples'?70+Math.random()*26:10+Math.random()*76)+'%;animation-delay:-'+(Math.random()*24)+'s;animation-duration:'+(speed*(.8+Math.random()*.7))+'s;--jt2-drift:'+(Math.random()*88-48)+'px;--jt2-scale:'+(.55+Math.random()*.7);
                layer.append(item);
            }
            wind.append(layer);
        }
        byId('bg1')?.after(wind);
    }
    function paint(open=false){
        const p=prefs.get(),native=current(),b=measure();
        const scheme=activeLook(p,new Date(),dark.matches)||look(p.tint)?.id||prefs.scheme()||native.id;
        const paperId=p.paper==='match'?scheme:p.paper,art=p.art==='match'?scheme:p.art;
        const palette=look(paperId),scene=look(art);
        const {desktop,narrow,standard,side,panelWidth,dock,air,width,left,gutter,icons}=compact.geometry(p,b,open);
        const {lite,pin}=compact.options;
        // Snapshot visualViewport before writing any CSS variables. On Android
        // even a single scale/offset read can flush a full style recalculation.
        const view=window.visualViewport,screenHeight=innerHeight,screenWidth=innerWidth;
        const keyboard=Boolean(view&&document.activeElement?.matches('input,textarea,[contenteditable=true]')&&
            view.scale<=1.02&&screenHeight-view.height>80);
        // TT gives the WebView the space *above* its IME. visualViewport and
        // innerHeight then shrink together. Keep the native insets untouched.
        const typing=narrow&&document.activeElement===byId('send_textarea');
        if(restingWidth!==screenWidth||!typing){
            restingWidth=screenWidth;restingHeight=screenHeight;
            restingHeader=narrow?getComputedStyle(root).getPropertyValue('--jt-height').trim():'';
        }
        const nativeTyping=typing&&!keyboard&&restingHeight-screenHeight>96&&
            Boolean(globalThis.__TAURITAVERN__||globalThis.__TAURITAVERN_MAIN_READY__);
        const visualHeight=Math.floor(keyboard?view.height:screenHeight);
        const visualTop=Math.floor(keyboard?view.offsetTop:0);
        const ratio=left/screenHeight;
        layout={scheme,art,paper:paperId,speed:velocity(p,b),base:b,narrow,visibleWidth:width,font:fonts.name,
            desktop,standard,side,icons,lite,screenWidth,screenHeight,night:palette.dark};
        // Prepare the bundled palettes once. Changing a preset then only selects
        // tokens already present, without replacing a stylesheet mid-interaction.
        if(!color.isConnected){
            color.textContent='body.jt2-active{}\n'+looks.map(theme=>{
                const vars=Object.entries(theme.vars).map(([k,v])=>k+':'+v).join(';');
                const paper='body.jt2-active[data-jt2-paper="'+theme.id+'"]{'+vars+';--jt-paper:var(--jt2-paper);--jt2-light:'+(theme.dark?'#f1d8ad':'#fffcf1')+';color-scheme:'+(theme.dark?'dark':'light')+';}';
                const sides='body.jt2-active[data-jt2-art="'+theme.id+'"],body.jt2-active[data-jt2-paper="'+theme.id+'"]:is([data-jt2-art="plain"],[data-jt2-art="original"]){--jt-west:url("'+url(theme.id+'L.webp')+'");--jt-east:url("'+url(theme.id+'R.webp')+'");--jt2-desk:'+theme.desk+';}';
                return paper+sides;
            }).join('\n');
            document.head.append(color);
            textureStyle=color.sheet?.cssRules[0]?.style;
            if(textureStyle&&css.delete('--jt2-paper'))body.style.removeProperty('--jt2-paper');
            applied='';
        }
        const token=p.grain+'-'+lite;
        if(token!==applied){applied=token;set('paper',paper(p.grain))}
        const font=p.font==='local'&&fonts.name?'"JiangtingStudyLocal", var(--jt2-song)':p.font==='kai'?'"STKaiti","KaiTi","Kaiti SC","BiauKai",var(--jt2-song)':p.font==='sans'?'var(--jt-sans)':'var(--jt2-song)';
        const setpx=(k,v)=>set(k,v+'px');
        setpx('width',width);setpx('left',left);setpx('panel',panelWidth);setpx('margin',gutter);
        body.classList.toggle('jt2-keyboard',keyboard);
        // A small WebView during IME animation is not a landscape phone.
        // Use the real toolbar height measured before typing.
        if(nativeTyping&&restingHeader)set('resting-header',restingHeader);
        body.classList.toggle('jt3-typing',nativeTyping);
        setpx('visual-height',visualHeight);setpx('visual-top',visualTop);
        set('west-pos',(art==='day'||art==='night')&&ratio<.16?clamp(27+ratio*75,28,39)+'%':'39%');
        setpx('air',air);setpx('dock',dock);setpx('size',p.size??b.size);
        set('letter',p.letter+'em');set('line',p.line??b.line);set('gap',(p.gap??b.gap)+'em');
        set('indent',(p.indent??b.indent)?'2em':'0');set('weight',p.weight);set('align',p.align);
        set('song','var(--jt-serif)');set('family',font);
        const hostLayout=compact.current;
        if(body.dataset.jt3Layout!==hostLayout)body.dataset.jt3Layout=hostLayout;
        body.classList.toggle('jt3-icons',icons);
        body.classList.toggle('jt3-pin',desktop&&pin);
        body.classList.toggle('jt3-lite',lite);
        body.classList.toggle('jt3-sheet',!side);
        const attrs={paper:paperId,art,prose:p.prose,title:p.title,hand:p.hand,player:p.player,mode:p.mode,shortcuts:p.shortcuts};
        for(const [k,v] of Object.entries(attrs))if(body.getAttribute('data-jt2-'+k)!==v)body.setAttribute('data-jt2-'+k,v);
        for(const [k,v] of Object.entries({desk:desktop,standard,side:side&&open,dark:palette.dark,
            actors:p.actors,quote:p.quote,aside:p.aside,fold:p.toolFold,open:desktop&&open,
            safe:p.prose==='card','noavatar':!p.avatar,quiet:p.quietMeta}))
            body.classList.toggle('jt2-'+k,v);
        landscape(!lite&&p.motion&&desktop&&!still.matches&&scene?scene.motion:'');
        previous=scheme;
        if(p.auto==='clock'&&!tick)tick=setInterval(resync,30000);
        if(p.auto!=='clock'&&tick){clearInterval(tick);tick=0}
        return layout;
    }
    const resync=()=>{
        if(!enabled())return;
        const change=activeLook(prefs.get(),new Date(),dark.matches);
        if(change&&change!==previous)update();
    };
    let tick=0;
    listen(dark,'change',resync);listen(still,'change',()=>{if(enabled())update()});
    listen(document,'visibilitychange',()=>{if(!document.hidden)resync()});
    function clear(){
        if(warming)window.cancelIdleCallback?.(warming);
        warming=0;
        clearInterval(tick);tick=0;
        restingWidth=restingHeight=0;
        for(const cl of ['jt3-icons','jt3-pin','jt3-lite','jt3-sheet','jt3-tools-away','jt3-typing'])body.classList.remove(cl);
        delete body.dataset.jt3Layout;
        landscape('');color.remove();textureStyle=null;applied=previous=baseKey='';
        for(const k of css)body.style.removeProperty(k);
        for(const a of ['art','paper','prose','title','player','hand','mode','shortcuts'])body.removeAttribute('data-jt2-'+a);
    }
    return {paint,get:()=>layout,clear,warm,
        destroy(){clearInterval(tick);clear();cache.clear()}
    };
}
