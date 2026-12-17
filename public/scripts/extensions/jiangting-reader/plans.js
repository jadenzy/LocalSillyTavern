import {look,read,write,normalize} from './state.js';
import {icon,btn,node,text} from './ui.js';
import {catalog,kept,recipe,planState,spaces,labels,nearestSpace,previewRecipe} from './presets.js';
import {looks} from './palettes.js';

const art=id=>new URL('art/'+id+'-mini.webp',import.meta.url).href;
const color=(id,name)=>look(id).vars['--jt-'+name];
const paper=item=>look(item.layout.paper)||look(item.layout.tint)||look(item.theme)||looks[0];
const style=id=>'--sheet:'+color(id,'page')+';--ink:'+color(id,'ink')+';--mark:'+color(id,'accent');
function card(item,small){
    const p=recipe(item,small);
    const view=p.mode==='talk'?'<i>过江吗？</i><i>等一等。</i>':
        (p.mode==='scene'?'<b>沈砚舟</b>':'')+'<span>雨停在酉时三刻。</span><em>“过江吗？”</em>';
    return btn('plan-'+item.id,item.name,
        '<strong>'+item.name+'</strong><small>'+item.caption+'</small>'+
        '<span class="jt3-mini" aria-hidden="true">'+view+'</span><i>'+icon('check',12)+'</i>',
        'jt2-plan jt3-'+p.mode,'data-plan="'+item.id+'"');
}
function sampleCard(el,item,small,current,locks,layout){
    const {p,id,caption}=previewRecipe(item,small,current,locks,layout);
    const title=[item.name,look(id).title,labels[p.mode],labels[p.font],p.size+' px'].join('，');
    if(el.title===title&&el.querySelector('small').textContent===caption)return;
    el.title=title;el.setAttribute('aria-label',title);
    text('small',caption,el);
    el.dataset.face=p.font;
    const quote=look(id).vars['--SmartThemeQuoteColor'];
    el.style.cssText=style(id)+';--sample:'+Math.min(p.mode==='novel'?14:11.5,Math.max(10,p.size*.65))+
        'px;--sample-line:'+Math.min(1.46,p.line*.74)+';--shift:'+(p.indent?'1em':'0')+
        ';--sample-quote:'+(p.quote?quote:'var(--ink)')+';--sample-weight:'+p.weight+
        ';--field:'+color(id,'field')+';--note:'+color(id,'note');
}
const smallButton=(k,title,key)=>btn(k,title,icon(key,17),'jt2-icon');
const group=(prefix,choices,title)=>'<div class="jt2-segment" role="group" aria-label="'+title+'">'+choices.map(([id,name])=>
    btn(prefix+'-'+id,name,name,'','data-choice="'+id+'" data-pick="'+prefix+'"')).join('')+'</div>';
const coverMenu='<label class="jt2-coverpick">封面<select id="jt2-cover" aria-label="选择方案封面">'+
    '<option value="">跟随纸色</option>'+looks.map(l=>'<option value="'+l.id+'">'+l.title+'</option>').join('')+'</select></label>';
const row=(name,body)=>'<div class="jt2-fast"><span>'+name+'</span>'+body+'</div>';
const schemelink=btn('profiles','我的方案',icon('stack',16)+'我的方案'+icon('right',14),'jt2-link');
function home(small){
    return '<div class="jt2-plan-head"><strong id="jt3-current"></strong><small class="jt2-scope"></small>'+schemelink+'</div>'+
        '<div id="jt2-plans">'+catalog.map(item=>card(item,small)).join('')+'</div>'+
        '<div id="jt2-favorites" hidden></div>'+
        '<div class="jt2-adjust">'+
        row('字号','<div class="jt2-size-step">'+btn('smaller','缩小字号',icon('minus',18))+'<output id="jt2-spec"></output>'+btn('bigger','放大字号',icon('plus',18))+'</div>')+
        row('间距',group('space',spaces,'段落间距'))+
        row('日夜',group('period',[['light','日间'],['dark','夜间'],['system','自动']],'日夜切换'))+'</div>'+
        '<details class="jt2-more"><summary>搭配选项<small id="jt3-keep-note"></small>'+icon('down',16)+'</summary>'+
        '<div class="jt2-keep-row"><span>切换时保留</span>'+[['color','主题'],['font','字体'],['size','字号']].map(([k,t])=>
            btn('pinchoice-'+k,'保留'+t,icon('check',13)+t,'','data-pin="'+k+'"')).join('')+'</div>'+
        '<div class="jt2-pref"><div>单独记住这张卡<small id="jt2-role-state"></small></div>'+btn('role','单独记住这张卡','<span></span>','jt2-toggle','role="switch"')+'</div></details>'+
        '<div class="jt2-pair">'+btn('newplan','保存当前搭配',icon('plus',16)+'保存搭配','jt2-link')+btn('import','导入预览',icon('load',16)+'导入方案','jt2-link')+'</div>';
}
function preview(item){
    const info=node('section','jt2-sample'),l=item.layout,m=paper(item);
    info.style.cssText=style(m.id);
    const title=node('strong','',item.name);
    const meta=node('small','',[m.title,labels[l.mode],labels[l.font],l.size?l.size+' px':'默认字号',l.line?l.line+' 倍行距':''].filter(Boolean).join(' · '));
    const sample=node('div','jt2-lines');
    const a=node('p','','船头一盏晚灯，映得江水微红。'),b=node('p','','“今晚还过江吗？”');
    sample.style.fontFamily=l.font==='sans'?'var(--jt-sans)':l.font==='kai'?'KaiTi, STKaiti, var(--jt-serif)':'var(--jt-serif)';
    sample.style.fontSize=Math.min(24,l.size||17)+'px';sample.style.lineHeight=l.line||1.8;
    if(l.indent)a.style.textIndent='2em';
    if(l.mode==='talk')b.style.textAlign='right';
    if(l.quote)b.style.color=m.vars['--SmartThemeQuoteColor'];
    sample.append(a,b);info.append(title,meta,sample);
    return info;
}

export function createPlans({prefs,fonts,appearance,panel,update,notify,open,ask,file,flash}){
    const q=s=>panel.querySelector(s);
    const pinsKey=()=>prefs.scope+'.keep3.'+prefs.slot();
    const pins=()=>read(pinsKey())||{};
    let undo=null,pending=null,editing=null,ticket=0,savedFrom='plans';
    const names=()=>prefs.list().map((s,i)=>({s,i})).sort((a,b)=>Number(b.s.star)-Number(a.s.star));
    const clean=()=>{pending=null;editing=null;ticket++};
    function page(name,previous){
        clean();
        if(name==='plans'){
            appearance.warm();
            q('.jt2-content').innerHTML=home(prefs.slot()==='small');
            const list=q('#jt2-favorites');
            for(const {s,i} of names().filter(v=>v.s.star)){
                const b=node('button','',s.name);b.type='button';b.dataset.jt='apply-'+i;
                b.insertAdjacentHTML('afterbegin',icon('star',13));list.append(b);list.hidden=false;
            }
        }
        if(name==='profiles'){
            if(previous==='options'||previous==='plans')savedFrom=previous;
            const back=q('header h2 [data-jt]');back.dataset.jt=savedFrom;back.title=back.ariaLabel='返回'+(savedFrom==='options'?'偏好':'方案');
            q('#jt2-scheme-name').closest('.jt2-inputline').insertAdjacentHTML('afterend','<div class="jt2-plan-edit">'+coverMenu+btn('cancelplan','取消编辑','取消编辑','jt2-link','hidden')+'</div>');
            schemes();
        }
    }
    function controls(name,feedback=false){
        if(!name)return;
        if(undo&&undo.target!==prefs.target())undo=null;
        const undoBtn=q('[data-jt=undo]');
        const hideUndo=!undo||!['plans','profiles'].includes(name);
        if(undoBtn.hidden!==hideUndo)undoBtn.hidden=hideUndo;
        if(name!=='plans')return;
        const p=prefs.get(),l=appearance.get(),b=l.base,locks=pins(),size=p.size??b.size;
        const small=prefs.slot()==='small',state=planState(p,small,locks,b);
        for(const el of panel.querySelectorAll('[data-plan]')){
            if(!feedback)sampleCard(el,catalog.find(item=>item.id===el.dataset.plan),small,p,locks,l);
            const selected=String(el.dataset.plan===state.id&&!state.modified);
            if(el.getAttribute('aria-pressed')!==selected)el.setAttribute('aria-pressed',selected);
            el.classList.toggle('is-base',el.dataset.plan===state.id&&state.modified);
        }
        // Immediately show the new check mark. Refresh all other fields just
        // once, after the actual paper, night mode and type metrics are known.
        if(feedback)return;
        text('.jt2-scope',prefs.linked()?'本卡':'通用',panel);
        text('#jt3-current',state.name+(state.retained?' · 已保留':state.id&&state.modified?' · 已修改':''),panel);
        const retained=[locks.color?'主题':'',locks.font?'字体':'',locks.size?'字号':''].filter(Boolean);
        text('#jt3-keep-note',retained.length?'保留'+retained.join('、'):'整套应用',panel);
        const values={period:p.auto==='off'?(l.night?'dark':'light'):'system',space:nearestSpace(p,b)};
        for(const el of panel.querySelectorAll('[data-pin],[data-pick]')){
            const {pin,pick,choice}=el.dataset,pressed=String(pin?!!locks[pin]:values[pick]===choice);
            if(el.getAttribute('aria-pressed')!==pressed)el.setAttribute('aria-pressed',pressed);
        }
        const output=q('#jt2-spec'),minus=q('[data-jt=smaller]'),plus=q('[data-jt=bigger]');
        if(output.value!==size+' px')output.value=size+' px';
        if(minus.disabled!==(size<=14))minus.disabled=size<=14;
        if(plus.disabled!==(size>=32))plus.disabled=size>=32;
    }
    function apply(layout,name,preview=false){
        const before=prefs.get(),patch=normalize(layout,false);
        delete patch.drafts;
        // A second tap on the preview must not consume the previous undo.
        const changed=Object.keys(patch).filter(k=>patch[k]!==before[k]);
        if(!changed.length){
            if(pending)controls(panel.dataset.page);
            notify('当前已是「'+name+'」');return;
        }
        const original=Object.fromEntries(changed.map(k=>[k,before[k]]));
        undo={target:prefs.target(),original,name};
        prefs.patch(patch);
        if(preview){
            controls('plans',true);
            update('preset');
        }else update();
        const state=planState(prefs.get(),prefs.slot()==='small');
        const local=patch.font==='local'&&!fonts.name;
        notify(local?'请另行导入本地字体':state.modified&&state.id?'已应用并保留偏好':'已应用「'+name+'」');
    }
    function use(item){
        const patch={...item.layout};
        if(look(item.theme)&&!look(patch.tint))patch.tint=item.theme;
        apply(prefs.linked()?prefs.forRole(patch):patch,item.name);
    }
    function cancelEdit(){
        editing=null;q('#jt2-scheme-name').value='';q('#jt2-cover').value='';
        q('[data-jt=cancelplan]').hidden=true;
        text('[data-jt=save-profile]','保存',panel);
    }
    function schemes(){
        const list=prefs.list(),box=q('#jt2-schemes');if(!box)return;
        text('#jt2-slots',list.length+' / 12',panel);
        box.replaceChildren();
        if(!list.length)box.append(node('div','jt2-blank','调好喜欢的搭配，给它起个名字就能收藏。'));
        for(const {s,i} of names()){
            const row=node('div','jt2-scheme-row');
            const main=node('button','jt2-saved');main.type='button';main.dataset.jt='apply-'+i;
            const img=node('img'),l=s.layout,m=paper(s);
            img.src=art(s.cover||m.id);img.alt='';img.draggable=false;
            const info=node('span');
            info.append(node('b','',s.name),node('small','',[m.title,labels[l.font],l.size?l.size+' px':'默认字号'].join(' · ')));
            main.append(img,info);row.append(main);
            row.insertAdjacentHTML('beforeend',btn('starplan-'+i,s.star?'取消收藏':'收藏到方案首页',icon('star',17),'jt2-icon','aria-pressed="'+s.star+'"')+
                smallButton('manageplan-'+i,'管理方案','hub')+
                '<div class="jt2-plan-actions" hidden>'+btn('renameplan-'+i,'更名或换封面','更名与封面','jt2-link')+
                btn('single-'+i,'单独导出','单独导出','jt2-link')+smallButton('discard-'+i,'移除方案','trash')+'</div>');
            box.append(row);
        }
    }
    function download(i){
        const one=i!=null,packet=one?prefs.single(i):prefs.pack(appearance.get().scheme);
        const href=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}));
        const a=node('a');a.href=href;
        a.download=one?'江汀方案-'+packet.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_')+'.json':'江汀书房-排版方案.json';
        a.click();setTimeout(()=>URL.revokeObjectURL(href),12000);
    }
    function cancelPreview(){
        pending=null;
        q('#jt2-incoming')?.remove();
        q('.jt2-content')?.classList.remove('jt2-previewing');
    }
    async function inspect(input){
        if(!input)return;
        const seq=++ticket,from=prefs.target();
        try{
            if(input.size>512*1024)throw Error('请选择 512 KB 以内的方案文件。');
            const data=JSON.parse(await input.text());
            if(seq!==ticket||panel.hidden||from!==prefs.target())return;
            const item=prefs.inspect(data);
            if(panel.dataset.page!=='profiles')open('profiles');
            cancelEdit();cancelPreview();ask();flash('');
            pending={item,from};
            const box=node('div');box.id='jt2-incoming';
            box.append(node('strong','','导入预览'),preview(item));
            box.append(node('p','jt2-help',item.one?'只含一套搭配。可先收藏，当前排版保持不变。':
                '含 '+item.profiles.length+' 套已存方案和一套当前设置。重复名称和超出 12 套的部分将跳过。'));
            if(item.one){
                const name=node('input');name.type='text';name.value=item.name;name.maxLength=28;name.id='jt2-incoming-name';name.setAttribute('aria-label','收藏名称');box.append(name);
            }
            box.insertAdjacentHTML('beforeend','<div class="jt2-import-actions">'+
                btn('abortplan','取消导入','取消','jt2-link')+
                (item.one?btn('collect','仅收藏方案','仅收藏','jt2-link'):'')+
                btn('acceptplan','确认应用',item.one?'应用方案':'导入并应用','jt2-filled')+'</div>');
            const content=q('.jt2-content');content.classList.add('jt2-previewing');content.prepend(box);content.scrollTop=0;
        }catch(e){if(seq===ticket)notify(e instanceof SyntaxError?'文件格式不正确。':e.message)}
    }
    function act(b){
        const k=b.dataset.jt,[action,key]=k.split('-'),i=Number(key),p=prefs.get();
        const chosen=prefs.list()[i];
        if(action==='plan'){
            const item=catalog.find(s=>s.id===key);if(!item)return;
            const layout=recipe(item,prefs.slot()==='small');
            apply(kept(layout,p,pins(),appearance.get().base),item.name,true);
            panel.dispatchEvent(new Event('jt3preset'));
        }else if(action==='pinchoice'){
            const v=pins();v[key]=!v[key];
            if(!write(pinsKey(),v))notify('未能保存保留选项。');
            controls('plans');
        }else if(action==='space'){
            const [, ,line,gap]=spaces.find(r=>r[0]===key);
            prefs.patch({line,gap});update();
        }else if(action==='period'){
            const auto=key==='system'?(p.auto==='clock'?'clock':'system'):'off';
            prefs.patch({auto,paper:'match',art:'match',...(auto==='off'?{tint:p[key]}:{})});update();
            if(auto==='clock')notify('沿用你设置的日夜时间。');
        }else if(k==='undo'){
            if(!undo||undo.target!==prefs.target()){undo=null;update();return}
            const patch=undo.original;undo=null;prefs.patch(patch);
            if(panel.dataset.sheet==='preview')panel.dispatchEvent(new Event('jt3expand'));
            update();notify('已恢复切换前的设置。');
        }else if(k==='newplan'){
            open('profiles');q('#jt2-scheme-name').focus({preventScroll:true});
        }else if(k==='save-profile'){
            const name=q('#jt2-scheme-name').value,cover=q('#jt2-cover').value;
            if(editing!=null)prefs.revise(editing,{name,cover});
            else prefs.remember(name,appearance.get().scheme,cover);
            cancelEdit();schemes();notify('方案已保存。');
        }else if(k==='cancelplan')cancelEdit();
        else if(k==='export')download();
        else if(k==='import')file.click();
        else if(k==='abortplan'){cancelPreview();flash('')}
        else if(k==='collect'||k==='acceptplan'){
            if(!pending||pending.from!==prefs.target()){cancelPreview();notify('已切换角色或屏宽，请重新导入。');return}
            const {item}=pending;
            if(k==='collect'){
                prefs.collect(item,q('#jt2-incoming-name').value);
                notify('已保存到我的方案，当前排版未变。');
            }else{
                const count=prefs.mergeProfiles(item.profiles);use(item);
                if(!item.one)notify('已应用排版，新增 '+count+' 个方案。');
            }
            cancelPreview();schemes();
        }else if(chosen&&action==='apply')use(chosen);
        else if(chosen&&action==='manageplan'){
            const menu=b.parentElement.querySelector('.jt2-plan-actions'),show=menu.hidden;
            for(const other of panel.querySelectorAll('.jt2-plan-actions'))other.hidden=true;
            menu.hidden=!show;b.setAttribute('aria-expanded',String(show));
            if(show)menu.scrollIntoView({block:'nearest'});
        }else if(chosen&&action==='starplan'){
            prefs.revise(i,{star:!chosen.star});schemes();
        }else if(chosen&&action==='single')download(i);
        else if(chosen&&action==='renameplan'){
            editing=i;const input=q('#jt2-scheme-name');
            input.value=chosen.name;q('#jt2-cover').value=chosen.cover||'';
            q('[data-jt=cancelplan]').hidden=false;text('[data-jt=save-profile]','更新',panel);
            q('.jt2-content').scrollTop=0;input.focus({preventScroll:true});input.select();
        }else if(chosen&&action==='discard'){
            ask('从本机移除「'+chosen.name+'」？',()=>{
                if(prefs.list()[i]!==chosen){notify('方案已变动，请重新选择。');return}
                try{prefs.remove(i);cancelEdit();schemes()}catch(e){notify(e.message)}
            });
        }else return false;
        return true;
    }
    return {page,controls,inspect,clear(){clean();cancelPreview()},
        perform(b){try{return act(b)!==false}catch(e){notify(e.message);return true}}};
}
