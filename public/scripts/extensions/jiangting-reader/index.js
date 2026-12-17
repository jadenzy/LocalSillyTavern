/* 江汀书房 3.1.0 · One native extension for SillyTavern and TauriTavern.
 * Keep the recovery entry independent from the reader module graph. */
const version='3.1.0';
const owner=Symbol.for('jiangting.study.v2.host');
// Some host drawers load a hidden copy of the document. Never mount on its
// duplicate chat, editor, settings or toolbar. Cache the exceptional path only.
const known=new WeakMap();
function id(name){
    const first=document.getElementById(name);
    if(!first)return null;
    const hit=known.get(first);
    if(hit?.isConnected)return hit;
    const nested=el=>el.closest('#bg_tabs,.mes_text,template');
    if(!nested(first))return first;
    if(!/^[\w-]+$/.test(name))return null;
    const node=Array.from(document.querySelectorAll('#'+name)).find(el=>!nested(el));
    if(node)known.set(first,node);
    return node||null;
}
const tt=()=>Boolean(globalThis.__TAURITAVERN__||globalThis.__TAURITAVERN_MAIN_READY__);
const readySignal=()=>globalThis.__TAURITAVERN__?.ready??globalThis.__TAURITAVERN_MAIN_READY__;
const anchors=['sheld','chat','themes','form_sheld','send_form','nonQRFormItems','leftSendForm','send_textarea','mes_stop'];
const optional=['top-settings-holder','custom-style','extensions_settings2','extensions_settings'];
const slots=['jt2-return','jt2-fold','jt2-foot','jt2-generating','jt2-flow','jt2-composer','jt2-panel',
    'jt2-dock','jt2-toast','jt2-shelf','jt2-font-upload','jt2-profile-upload','jt2-excerpt','jt2-colors'];
let current=null,reader=null,attempt=0,told=false;
function loadReader(){
    if(!reader){
        const url=new URL('reader.js',import.meta.url);
        if(attempt)url.searchParams.set('retry',String(attempt));
        reader=import(url.href).catch(error=>{reader=null;attempt++;throw error});
    }
    return reader;
}
export async function install(){
    return (await loadReader()).install();
}
export function deactivate(){
    told=true;
    current?.stop();current=null;
}
export function activate(){
    told=true;
    if(current&&globalThis[owner]===current){current.check();return}
    globalThis[owner]?.stop();
    current=supervise();globalThis[owner]=current;
    current.check();
}
// Some WebViews reload the enabled script without reissuing its activate hook.
// A hook-only import on install, disable or delete must never enable a plugin.
if(tt()){
    const source=Array.from(document.scripts).find(s=>s.type==='module'&&s.src===import.meta.url&&s.id.endsWith('-js'));
    if(source){
        const delays=[900,350,650,1200,2200,3800,6000];
        let index=0,job=0;
        function tryEnabled(){
            clearTimeout(job);
            if(told||globalThis[owner]||!source.isConnected)return;
            let disabled;
            try{disabled=globalThis.SillyTavern?.getContext?.()?.extensionSettings?.disabledExtensions}
            catch{/* The host may not have initialized the extension store yet. */}
            if(!Array.isArray(disabled)){
                if(index<delays.length)job=setTimeout(tryEnabled,delays[index++]);
                return;
            }
            const folder=new URL(source.src).pathname.split('/extensions/')[1]?.replace(/\/[^/]*$/,'');
            if(folder&&!disabled.includes(decodeURIComponent(folder)))activate();
        }
        job=setTimeout(tryEnabled,delays[index++]);
    }
}
function supervise(){
    let stopped=false,core=null,api=null,bound=[],nodes=[],pending=0,delay=0,tries=0;
    let signal=null,settled=false,failed=false,loading=false,status='',note='',waiting=false;
    const controller=new AbortController();
    const listen=(target,event,fn)=>target.addEventListener(event,fn,{signal:controller.signal});
    // Keep the recovery log available even when the reader fails to import.
    // Call sites pass fixed messages and vetted settings, never host error text.
    const events=[];
    let doctor=null,opening=false,connection='',diagnosticLoads=0;
    function log(text,level='info'){
        if(stopped)return;
        const last=events.at(-1),at=Date.now();
        if(last?.text===text&&at-last.at<2500&&last.level===level){last.count++;last.at=at;return}
        if(events.length>=60)events.shift();
        events.push({at,level,text,count:1});
    }
    const sourceRoot=new URL('.',import.meta.url).href;
    let probeJob=0,lastAlert='';
    function indicate(issue){
        if(!stopped&&document.body)document.body.classList.toggle('jt3-notice',issue);
        if(!issue)lastAlert='';
        const hint=id('jt2-panel')?.querySelector('.jt3-log-link');
        if(hint)hint.textContent=issue?'建议检查':'自检与日志';
    }
    function probe(){
        clearTimeout(probeJob);
        probeJob=setTimeout(async()=>{
            if(stopped||document.hidden||!core?.enabled()||doctor?.opened()||document.body.dataset.generating==='true')return;
            try{
                const {quickCheck}=await import('./checks.js');
                if(stopped||!core?.enabled())return;
                const warnings=quickCheck(id('completion_prompt_manager'),sourceRoot,box,version);
                if(!warnings.length)return;
                const message=warnings.join(' · ');
                if(message!==lastAlert)log('自动检查 · '+message,'warn');
                lastAlert=message;indicate(true);
            }catch{
                if(lastAlert!=='checks'){
                    lastAlert='checks';log('自动检查未能完成','warn');indicate(true);
                }
            }
        },580);
    }
    function ownError(e){
        if(!e.isTrusted)return;
        const source=e.filename||e.target?.src||e.target?.href;
        if(typeof source!=='string'||!source.startsWith(sourceRoot))return;
        const file=source.slice(sourceRoot.length).split(/[?#]/)[0];
        const asset=/^(?:index|reader|desktop|mobile|study|frames|diagnostics|checks|appearance|ui|panels)\.(?:js|css)$/.test(file)?file:'书房资源';
        log(asset+(e.lineno?' 第 '+Number(e.lineno)+' 行异常':' 加载失败'),'error');
        indicate(true);
    }
    window.addEventListener('error',ownError,{capture:true,signal:controller.signal});
    log('书房启动 · '+version);
    async function diagnose(){
        if(stopped||opening||doctor?.opened())return;
        opening=true;
        try{
            if(!doctor){
                const url=new URL('./diagnostics.js',import.meta.url);
                if(diagnosticLoads)url.searchParams.set('retry',String(diagnosticLoads));
                const module=await import(url.href);
                if(stopped)return;
                doctor=module.createDiagnostics({
                    version,events,log,id,tt,sourceRoot,indicate,
                    status:()=>({active:!!core?.enabled(),bad:!!core?.layoutFailed()||failed||['载入失败','连接中断'].includes(status),
                        connection,missing:api?.missingThemes?.(),state:core?.inspect?.(),outdated:!!core&&!core.inspect}),
                    frames:()=>core?.enabled()?core.checkFrames?.():null
                });
            }
            if(!stopped){
                const fallback=get('[data-log]');
                fallback.hidden=true;fallback.textContent='';
                doctor.open();
            }
        }catch{
            if(stopped)return;
            diagnosticLoads++;doctor?.destroy();doctor=null;
            log('诊断界面加载失败','error');
            const msg='诊断中心未能载入，请检查扩展文件并刷新。';
            note=msg;report();globalThis.toastr?.warning(msg);
            const fallback=get('[data-log]');
            fallback.textContent=events.slice(-8).map(e=>e.text).join('\n');
            fallback.hidden=false;
        }finally{opening=false}
    }
    const audit={log,diagnose,probe};
    const box=document.createElement('details');box.id='jt2-host';
    box.innerHTML='<summary><strong>江汀 · 书房</strong><span></span></summary>'+
        '<div><small></small><p role="status"></p><div class="jt2-host-actions">'+
        '<button type="button" class="menu_button" data-open>阅读设置</button>'+
        '<button type="button" class="menu_button" data-diagnose>诊断中心</button>'+
        '<button type="button" class="menu_button" data-retry>重新连接</button>'+
        '<button type="button" class="menu_button" data-install>补齐主题</button></div><output data-log hidden></output></div>';
    const get=key=>box.querySelector(key),open=get('[data-open]'),add=get('[data-install]');
    function report(){
        if(stopped)return;
        const ready=core?.enabled()===true,host=tt()?'TauriTavern':'SillyTavern';
        const name=core?.layoutFailed()?'界面未载入':ready?'已连接':core?'待选主题':status||'连接中';
        if(connection!==name){
            connection=name;
            log('酒馆 · '+name,failed||core?.layoutFailed()||['载入失败','连接中断'].includes(name)?'error':'info');
        }
        const hint=core?.layoutFailed()?'请点重新连接，或确认设备界面文件是否完整。':ready?'可从这里打开书房。折叠按钮仅在有插件栏时显示。':
            core?'请在「用户设置 → UI 主题」选用江汀主题。':'等待酒馆载入。若长时间没有变化，请检查扩展是否启用。';
        const set=(q,v)=>{if(get(q).textContent!==v)get(q).textContent=v};
        set('summary span',name);set('small',host+'  ·  v'+version);
        set('p',note||hint);open.disabled=!ready;
        const missing=api?.missingThemes();
        add.hidden=missing===0||missing==null;box.dataset.connected=ready?'yes':'no';
    }
    function mountEntry(){
        const parent=id('extensions_settings2')||id('extensions_settings');
        if(parent&&box.parentElement!==parent){
            parent.querySelector(':scope > #jt2-host')?.remove();
            parent.append(box);
        }
    }
    function later(){
        if(!delay&&tries<7)delay=setTimeout(()=>{delay=0;tries++;check()},[80,180,360,720,1450,2800,5200][tries]);
    }
    function schedule(){
        if(stopped||pending)return;
        pending=requestAnimationFrame(()=>{pending=0;check()});
    }
    const observer=new MutationObserver(changes=>{
        // During normal operation only watch mount points, never the chat subtree.
        if(!waiting||changes.some(c=>!c.target.closest?.('#chat,.jt2-ui,#jt2-host')))schedule();
    });
    function observe(found,incomplete){
        waiting=incomplete;observer.disconnect();
        const watched=new Set([document.documentElement,document.body,document.head]);
        for(const el of found){
            if(!el)continue;
            for(let p=el.parentElement;p&&!watched.has(p);p=p.parentElement)watched.add(p);
        }
        for(const el of [id('sheld'),id('send_form'),id('nonQRFormItems'),id('top-settings-holder'),box.parentElement])watched.add(el);
        for(const el of watched)if(el)observer.observe(el,{childList:true,
            ...(el===document.documentElement?{attributes:true,attributeFilter:['data-tt-drawer-bar']}:{}),
            ...(incomplete&&el===document.body?{subtree:true}:{})});
        if(incomplete&&id('themes'))observer.observe(id('themes'),{childList:true});
    }
    function unmount(){
        const active=core;core=null;bound=[];nodes=[];
        try{active?.destroy()}catch(e){log('清理界面时出错','warn');console.warn('[江汀书房] 清理界面时出错',e)}
    }
    function stateChanged(active){
        nodes=active?slots.map(id).filter(Boolean).map(el=>({el,parent:el.parentElement,next:el.nextElementSibling})):[];
        if(active)note='';
        report();
    }
    function repair(){
        if(!core?.enabled())return;
        // Reuse our live nodes and listeners if a host rebuild removed a control.
        for(let i=nodes.length-1;i>=0;i--){
            const {el,parent,next}=nodes[i];
            if(!parent?.isConnected||el.parentElement===parent)continue;
            const clone=id(el.id);
            if(clone&&clone!==el&&clone.parentElement===parent)clone.remove();
            parent.insertBefore(el,next?.parentElement===parent?next:null);
        }
    }
    function retry(){
        if(stopped)return;
        log('手动重新连接');
        tries=0;failed=false;note='';status='';
        clearTimeout(delay);delay=0;
        if(!settled)signal=null;
        if(core)core.sync();
        check();
    }
    function check(){
        if(stopped)return;
        const found=anchors.map(id),extra=optional.map(id);
        const refs=[...found,extra[0],extra[1],document.body,document.documentElement.hasAttribute('data-tt-drawer-bar')];
        if(core&&refs.some((n,i)=>bound[i]!==n)){log('酒馆重建了界面，正在重新挂载');unmount()}
        mountEntry();
        const gate=readySignal();
        if(gate&&typeof gate.then==='function'&&gate!==signal){
            signal=gate;settled=false;
            Promise.resolve(gate).then(()=>{
                if(!stopped&&gate===signal){settled=true;note='';schedule()}
            },()=>{
                if(stopped||gate!==signal)return;
                failed=true;status='宿主未就绪';note='TT 初始化未完成。请等酒馆打开后点「重新连接」。';report();
            });
        }
        let context;
        try{context=globalThis.SillyTavern?.getContext?.()}catch{/* Host still starting. */}
        // A native drawer can be rebuilt independently from the active sheet.
        const sheetReady=id('themes')?.options.length||getComputedStyle(document.documentElement).getPropertyValue('--jt-page').trim();
        const missing=found.some((n,i)=>!n&&anchors[i]!=='themes')||!sheetReady||!context?.eventSource?.on||!context?.eventTypes;
        observe([...found,...extra],missing);
        if(missing||gate&&!settled){
            if(!failed)status=missing?'等待界面':'等待宿主';
            report();if(!failed)later();return;
        }
        if(core){repair();report();return}
        if(failed||loading)return;
        if(!api){
            loading=true;status='加载中';report();
            loadReader().then(mod=>{
                if(stopped)return;
                api=mod;loading=false;check();
            },e=>{
                if(stopped)return;
                loading=false;status='载入失败';note='未能读取书房组件。可重新连接，若仍失败请检查扩展文件是否完整。';
                console.warn('[江汀书房] 未能载入组件',e);report();
                if(attempt<3)later();else failed=true;
            });
            return;
        }
        clearTimeout(delay);delay=0;
        try{
            // A host can clone the whole composer, including stale buttons.
            for(const key of slots){
                const stale=id(key);
                if(stale&&(stale.classList.contains('jt2-ui')||key==='jt2-colors'))stale.remove();
            }
            bound=refs;
            core=api.createReader(stateChanged,id,audit);
            note='';status='';report();
            api.ensureThemes(audit);
        }catch(e){
            unmount();status='连接中断';note='书房未能挂载。请重新连接，阅读偏好不会重置。';
            console.warn('[江汀书房] 界面未就绪',e);report();
            if(tries<3)later();else failed=true;
        }
    }
    listen(open,'click',()=>core?.open());
    listen(document,'click',e=>{
        if(e.target.closest?.('#ai-config-button > .drawer-toggle'))probe();
    });
    listen(get('[data-diagnose]'),'click',diagnose);
    listen(get('[data-retry]'),'click',()=>{
        retry();
        if(core?.enabled()&&!core.layoutFailed()){note='已检查并恢复书房入口，阅读偏好已保留。';report()}
    });
    listen(add,'click',async()=>{
        add.disabled=true;note='正在补齐缺少的主题…';report();
        try{
            const n=await install();
            note=n>0?'已补齐主题，请刷新酒馆后选择。':n===0?'主题已齐备。':'未完成，请刷新酒馆后重试。';
            log(n==null?'补齐主题失败':'检查主题完成 · 新增 '+n+' 套',n==null?'warn':'info');
        }catch{note='主题载入失败，请刷新酒馆后重试。'}
        finally{add.disabled=false;report()}
    });
    listen(document,'DOMContentLoaded',schedule);
    listen(window,'pageshow',schedule);
    listen(document,'visibilitychange',()=>{if(!document.hidden)schedule()});
    return {check,stop(){
        if(stopped)return;
        indicate(false);stopped=true;observer.disconnect();controller.abort();clearTimeout(probeJob);clearTimeout(delay);cancelAnimationFrame(pending);
        doctor?.destroy();events.length=0;
        unmount();box.remove();
        if(globalThis[owner]===this)delete globalThis[owner];
    }};
}
