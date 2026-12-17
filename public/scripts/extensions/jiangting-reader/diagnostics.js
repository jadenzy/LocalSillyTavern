import {inspect} from './checks.js';

// This dialog has no dependency on the reader's UI or the selected theme.
// A failed reader import must not take its own recovery tools down with it.
const labels={ok:'正常',warn:'留意',error:'异常',skip:'未检查',info:'记录'};
const symbols={
    ok:'M5 12l4 4L19 6', warn:'M12 6v7m0 4v1', error:'M6 6l12 12M18 6 6 18',skip:'M6 12h12',
    refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
    copy:'M8 8h12v13H8zM4 16H3V3h12v1',
    save:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5', close:'M6 6l12 12M18 6 6 18',
    trace:'M2 12h5l3-8 4 16 3-8h5'
};
const icon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="'+symbols[key]+'"/></svg>';
const button=(key,inside,extra='')=>'<button type="button" data-act="'+key+'" '+extra+'>'+inside+'</button>';
const time=at=>new Date(at).toTimeString().slice(0,8);
const node=(tag,cls,text='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el};
function descriptor(env){
    const {host,frontend,browser,viewport,paper,mode,layout,lite,frames}=env;
    return [(host==='TauriTavern'?'TauriTavern · ST':host)+(frontend==='未知'?'':' '+frontend),browser,viewport,
        layout&&layout+'布局',paper,mode,lite?'轻量渲染':'',frames].filter(Boolean).join(' · ');
}
function hits(items,level){return items.filter(x=>x.level===level).length}
function summary(items){
    const errors=hits(items,'error'),warn=hits(items,'warn'),skip=hits(items,'skip');
    return {level:errors?'error':warn?'warn':skip===items.length?'skip':'ok',
        title:errors?errors+' 项异常'+(warn?'，'+warn+' 项需留意':''):warn?warn+' 项需留意':
            skip===items.length?'暂无可检查项目':'本次未发现异常',
        hint:hits(items,'ok')+' 项正常'+(skip?' · '+skip+' 项未检查':'')};
}
const line=e=>time(e.at)+'  '+labels[e.level]+'  '+e.text+(e.count>1?' ×'+e.count:'');
function makeReport(snapshot,events,include){
    const results=snapshot.results.map(({plugins,...entry})=>{
        if(!plugins?.length)return entry;
        return include?{...entry,plugins}:{...entry,pluginCount:plugins.length};
    });
    return {format:'jiangting-diagnostics',schema:1,checked:new Date(snapshot.at).toISOString(),env:snapshot.env,results,
        events:events.map(({at,level,text,count})=>({at:new Date(at).toISOString(),level,text,count}))};
}
function readable(report){
    const rows=['江汀书房 '+report.env.extension+' · '+report.checked,descriptor(report.env),'',summary(report.results).title];
    for(const r of report.results){
        rows.push('['+labels[r.level]+'] '+r.title+'　'+r.summary);
        if(r.detail&&['warn','error'].includes(r.level))rows.push(r.detail);
        if(r.sources?.length)rows.push('涉及样式 · '+r.sources.join('、'));
        if(r.plugins?.length)rows.push('疑似重叠 · '+r.plugins.join('、'));
        if(r.pluginCount)rows.push('疑似重叠的扩展名已隐藏 · '+r.pluginCount+' 个');
        if(r.partial)rows.push('部分样式未能检查');
    }
    return [...rows,'','本页运行记录（新到旧）',...report.events.slice().reverse().map(line)].join('\n');
}
export function createDiagnostics(context){
    const {version,events,log}=context;
    const box=node('dialog','jt2-ui');
    box.id='jt3-diagnostics';
    box.setAttribute('aria-labelledby','jt3-diag-title');
    box.innerHTML='<header><h2 id="jt3-diag-title">'+icon('trace')+'诊断中心</h2><small>v'+version+'</small>'+
        button('close',icon('close'),'aria-label="关闭诊断中心"')+'</header>'+
        '<nav aria-label="诊断内容">'+button('checks','检查结果')+button('logs','运行日志 <span></span>')+'</nav>'+
        '<div class="jd-scroll" tabindex="0" aria-label="诊断详情">'+
            '<section class="jd-checks"><div class="jd-overview"><div><strong></strong><small></small></div>'+
                button('refresh',icon('refresh')+'重新检查')+'</div><div class="jd-items"></div><p class="jd-env"></p></section>'+
            '<section class="jd-logs" hidden><div class="jd-log-head"><span>仅本页 · 最多 60 条</span>'+button('clear','清空记录')+'</div>'+
                '<div class="jd-confirm" hidden>清空本页的运行记录？'+button('keep','取消')+button('confirm','清空')+'</div>'+
                '<ol></ol><p class="jd-empty" hidden>本页暂无记录。</p></section>'+
        '</div><footer><label hidden><input type="checkbox">报告附上疑似冲突的扩展目录名</label>'+
            '<span class="jd-note" role="status" aria-live="polite"></span>'+
            '<textarea readonly hidden aria-label="诊断报告文本" spellcheck="false"></textarea>'+
            '<div>'+button('copy',icon('copy')+'复制报告')+button('save',icon('save')+'导出报告')+'</div></footer>';
    const q=s=>box.querySelector(s),btn=k=>q('[data-act="'+k+'"]');
    const note=q('.jd-note'),scroll=q('.jd-scroll'),consent=q('footer input'),manual=q('textarea');
    const hint='仅在本机检查。报告不含聊天、提示词原文、草稿或密钥。';
    let snapshot=null,page='',timer=0,previous=null,epoch=0;
    function notify(msg){
        clearTimeout(timer);
        note.textContent=msg||hint;
        if(msg)timer=setTimeout(()=>{note.textContent=hint},4200);
    }
    function view(){
        const tally=summary(snapshot.results);
        const head=q('.jd-overview');head.dataset.level=tally.level;
        head.querySelector('strong').textContent=tally.title;
        head.querySelector('small').textContent=tally.hint+' · '+time(snapshot.at);
        const list=q('.jd-items');list.replaceChildren();
        for(const r of snapshot.results){
            const expand=!!r.detail&&r.level==='ok';
            const row=node(expand?'details':'div','jd-row'),badge=node('i','jd-sign'),content=node('div','jd-body');
            const heading=node(expand?'summary':'div','jd-heading');
            row.dataset.level=r.level;badge.innerHTML=icon(r.level);
            const caption=node('div','jd-line');
            caption.append(node('strong','',r.title),node('small','',labels[r.level]));
            content.append(caption,node('p','',r.summary));
            if(r.plugins?.length||r.sources?.length){
                const sources=[...(r.plugins||[]).map(name=>'扩展「'+name+'」'),...(r.sources||[])];
                content.append(node('p','jd-suspect','可能重叠的来源 · '+sources.join('、')));
            }
            if(r.detail&&!expand)content.append(node('p','jd-advice',r.detail));
            if(r.partial)content.append(node('p','','部分样式不可读取或超出本次检查范围。'));
            heading.append(badge,content);row.append(heading);
            if(expand)row.append(node('p','jd-more',r.detail));
            list.append(row);
        }
        consent.closest('label').hidden=!snapshot.results.some(r=>r.plugins?.length);
        q('.jd-env').replaceChildren(...descriptor(snapshot.env).split(' · ').map(t=>node('span','',t)));
        btn('logs').querySelector('span').textContent=events.length;
    }
    function scan(){
        snapshot=inspect(context);
        const {title,level}=summary(snapshot.results);
        context.indicate(level==='warn'||level==='error');
        log('自检 · '+title,level==='ok'||level==='skip'?'info':level);
        consent.checked=false;manual.hidden=true;manual.value='';
        view();scroll.scrollTop=0;
    }
    function drawLog(){
        const list=q('ol');list.replaceChildren();
        for(const e of events.slice().reverse()){
            const li=node('li','');li.dataset.level=e.level;
            li.append(node('time','',time(e.at)),node('span','',e.text+(e.count>1?' ×'+e.count:'')));list.append(li);
        }
        btn('logs').querySelector('span').textContent=events.length;
        btn('clear').disabled=!events.length;q('.jd-empty').hidden=!!events.length;
        q('.jd-confirm').hidden=true;
    }
    function show(next){
        page=next;
        for(const key of ['logs','checks']){
            btn(key).setAttribute('aria-pressed',String(key===page));
            q('.jd-'+key).hidden=key!==page;
        }
        if(page==='logs')drawLog();
        manual.hidden=true;manual.value='';notify();scroll.scrollTop=0;
    }
    function packet(){return makeReport(snapshot,events,!consent.closest('label').hidden&&consent.checked)}
    async function copy(){
        const report=readable(packet()),seq=epoch;
        try{
            await navigator.clipboard.writeText(report);
            if(epoch===seq)notify('诊断报告已复制。');
        }catch{
            if(seq!==epoch||!box.open)return;
            manual.value=report;manual.hidden=false;manual.focus({preventScroll:true});manual.select();
            notify('浏览器未允许复制，请长按文本或按 Ctrl + C。');
        }
    }
    function save(){
        let url='';
        try{
            const blob=new Blob([JSON.stringify(packet(),null,2)],{type:'application/json'});
            url=URL.createObjectURL(blob);
            const a=node('a','');a.href=url;
            a.download='江汀书房-诊断-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.json';
            box.append(a);
            try{a.click()}finally{a.remove()}
            notify('已请求下载 JSON 文件。若没有下载，请用「复制报告」。');
        }catch{notify('此客户端不支持下载，请改用「复制报告」。')}
        finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),15000)}
    }
    function close(){
        clearTimeout(timer);epoch++;
        if(box.open)box.close();
        box.remove();snapshot=null;manual.value='';manual.hidden=true;consent.checked=false;
        if(previous?.isConnected&&document.activeElement===document.body)previous.focus?.({preventScroll:true});
        previous=null;
    }
    function open(){
        if(box.open)return;
        previous=document.activeElement;
        document.body.append(box);
        // A cached pre-3.1 stylesheet has no dialog rules. Keep this warning
        // readable even when the very asset it diagnoses is unavailable.
        if(getComputedStyle(box).getPropertyValue('--jt3-sheet-version').trim()!==version){
            box.style.cssText='margin:auto;padding:16px;width:min(92vw,484px);max-width:94vw;max-height:86dvh;overflow:auto;background:var(--jt-panel,#fff9ec);color:var(--jt-ink,#302822);border:1px solid currentColor;border-radius:12px';
            for(const el of box.querySelectorAll('button'))el.style.cssText='margin:3px;padding:6px;border:1px solid currentColor';
        }else{
            box.removeAttribute('style');
            for(const el of box.querySelectorAll('button'))el.removeAttribute('style');
        }
        scan();show('checks');
        box.showModal();btn('checks').focus({preventScroll:true});
    }
    box.addEventListener('close',()=>{if(!box.open&&box.isConnected)close()});
    box.addEventListener('cancel',e=>{e.preventDefault();close()});
    box.addEventListener('keydown',e=>{e.stopPropagation()});
    consent.addEventListener('change',()=>{manual.hidden=true;manual.value='';epoch++;notify()});
    box.addEventListener('click',e=>{
        e.stopPropagation();
        const key=e.target.closest('button')?.dataset.act;
        if(!key)return;
        epoch++;
        switch(key){
            case 'close':close();break;
            case 'logs':case 'checks':show(key);break;
            case 'refresh':scan();notify('已重新检查当前界面。');break;
            case 'clear':q('.jd-confirm').hidden=false;btn('keep').focus();break;
            case 'keep':q('.jd-confirm').hidden=true;btn('clear').focus();break;
            case 'confirm':events.length=0;manual.value='';manual.hidden=true;drawLog();btn('logs').focus();notify('本页运行记录已清空。');break;
            case 'copy':void copy();break;
            case 'save':save();break;
        }
    });
    return {open,opened:()=>box.open,destroy:close};
}
