import {rates,velocity} from './presets.js';
import { looks } from './palettes.js';
import { defaults,range,tools,drawers,look,clamp } from './state.js';

export const glyphs={
    hub:'M4 12h.2m7.8 0h.2m7.8 0h.2 M3 12a1 1 0 102 0 1 1 0 10-2 0M11 12a1 1 0 102 0 1 1 0 10-2 0 M19 12a1 1 0 102 0 1 1 0 10-2 0',
    quote:'M10 5Q4 7 4 13v5h6v-6H7q0-3 3-4zM20 5q-6 2-6 8v5h6v-6h-3q0-3 3-4z',
    big:'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M8 16l8-8M10 8h6v6',
    copy:'M9 8h11v13H9zM5 16H3V3h11v2',
    reply:'M10 5l-7 6 7 6v-4q8-1 11 6 0-11-11-11z',
    brand:'M3 17Q7 12 11 15T21 14 M4 21Q8 17 12 19T21 18 M2 12L8 5L12 10L16 7L22 13 M17 3h.01',
    shelf:'M3 5h4v15H3z M9 3h4v17H9z M15 6l4-1 3 14-4 1z',
    toc:'M8 5h13M8 12h13M8 19h13 M3 5h.3M3 12h.3M3 19h.3',
    marks:'M6 4a1 1 0 011-1h10a1 1 0 011 1v17l-6-4-6 4z M9 8h6',
    reading:'M3 5Q7 3 12 6Q17 3 21 5V20Q17 18 12 21Q7 18 3 20Z M12 6V21M6.1 9H9M7.6 9v5M15 9h3M15 13h3',
    night:'M20.7 15.1A9.1 9.1 0 018.9 3.3 9.2 9.2 0 1020.7 15.1Z M16 4v5M13.5 6.5h5',
    day:'M5 12a7 7 0 1014 0 7 7 0 10-14 0 M12 1v1M12 22v1M1 12h1M22 12h1M4 4l1 1M19 19l1 1M4 20l1-1M19 5l1-1',
    focus:'M3 9V4h5 M16 4h5v5M21 15v5h-5 M8 20H3v-5M7.5 12h9',
    exit:'M8 4v5H3 M21 9h-5V4M16 20v-5h5 M3 15h5v5',
    auto:'M7 4v16l13-8Z',
    pause:'M8 5v14M16 5v14',
    bar:'M3 8V4h18v4l-2 3H5z M5 11v9h14v-9M10 20v-5h4v5M8 4L7 10M16 4l1 6',
    close:'M6 6l12 12M18 6L6 18',
    reset:'M3 4v6h6 M3.8 9a9 9 0 111 8',
    check:'M4 12l5 5L20 6',
    minus:'M5 12h14',
    plus:'M12 5v14M5 12h14',
    up:'M6 15l6-6 6 6',
    down:'M6 9l6 6 6-6',
    right:'M9 6l6 6-6 6',
    left:'M15 6l-6 6 6 6',
    edit:'M4 16L16 4l4 4L8 20H4z M14 6l4 4',
    trash:'M4 6h16M9 6V3h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7',
    search:'M4 10a6.5 6.5 0 1013 0 6.5 6.5 0 10-13 0 M15 15l6 6',
    expand:'M3 6h18M3 12h13M3 18h8M16 18l2 2 3-4',
    time:'M3 12a9 9 0 1018 0 9 9 0 10-18 0M12 6v6l4 2',
    pin:'M4 9V4h5 M15 4h5v5M20 15v5h-5M9 20H4v-5M9 12a3 3 0 106 0 3 3 0 10-6 0',
    load:'M12 4v12M7 9l5-5 5 5M4 15v5h16v-5',
    save:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
    bookmark:'M6 4a1 1 0 011-1h10a1 1 0 011 1v17l-6-4-6 4z M9 9h6M12 6v6',
    write:'M4 19Q4 8 20 3q-2 7-6 10h-3l1 2-4 2M3 21L16 8M12 21h9',
    settings:'M4 7h7M15 7h5M4 17h3M11 17h9M11 7a2 2 0 104 0 2 2 0 10-4 0M7 17a2 2 0 104 0 2 2 0 10-4 0',
    stack:'M3 8l9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5',
    leaf:'M4 16Q2 5 21 3Q21 22 7 19M3 21L15 9',
    activity:'M2 12h5l3-8 4 16 3-8h5',
    star:'M12 3l2.8 5.7 6.2.9-4.5 4.3 1.1 6.1-5.6-2.9L6.4 20l1.1-6.1L3 9.6l6.2-.9z',
    // Same drawings as the host bar, see --jt-symbol in themes/*.json.
    stai:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8M6.2 6a2.3 2.3 0 104.6 0 2.3 2.3 0 10-4.6 0M13.2 12a2.3 2.3 0 104.6 0 2.3 2.3 0 10-4.6 0M8.2 18a2.3 2.3 0 104.6 0 2.3 2.3 0 10-4.6 0',
    stapi:'M15 4l2-2m3 7 2-2M4 20l-2 2M5 9l10 10M3.5 10.5l-1 1a6.7 6.7 0 0 0 10 9l1.5-1.6M8.8 8l3-3a3.5 3.5 0 0 1 5 0l2.2 2.2a3.5 3.5 0 0 1 0 5l-3 3M8 12l3-3m1 7 3-3',
    stformat:'M2 19h4m-2-1L10 4l6 15m-3 0h5M6.5 13h7M16 8h6m-3 0v9q0 3 3 1',
    stworld:'M12 6C10 4.2 5 3 2 4.5v14c3-1.2 7-.6 10 1.5 3-2.1 7-2.7 10-1.5v-14C19 3 14 4.2 12 6zm0 0v14M17.5 4.2v7L19 10l1.5 1.2v-7',
    stuser:'M8.5 12a3.5 3.5 0 107 0 3.5 3.5 0 10-7 0M10 2h4l.8 2.8 2.4 1.3 2.6-.6 2 3.3-1.9 2.1v2.2l1.9 2.1-2 3.3-2.6-.6-2.4 1.3L14 22h-4l-.8-2.8-2.4-1.3-2.6.6-2-3.3L4.1 13v-2L2.2 8.8l2-3.3 2.6.6 2.4-1.3Z',
    stext:'M3 4.7h5.6C7.2.5 15.8.5 14.4 4.7H20V10c-4.6-1.8-4.6 7 0 5.2V21h-5.6c1.8-4.4-7.2-4.4-5.8 0H3v-5.7C7.3 17 7.3 8.5 3 10Z',
    stpersona:'M7.5 7.2a4.5 4.5 0 109 0 4.5 4.5 0 10-9 0M3.3 21c.7-4.2 3.5-6.5 8.7-6.5s8 2.3 8.7 6.5Z',
    stchar:'M4.6 4h14.8a2.6 2.6 0 0 1 2.6 2.6v10.8a2.6 2.6 0 0 1-2.6 2.6H4.6A2.6 2.6 0 0 1 2 17.4V6.6A2.6 2.6 0 0 1 4.6 4zM6.4 10.2a2.3 2.3 0 104.6 0 2.3 2.3 0 10-4.6 0M5 16c.6-2 1.8-2.5 3.7-2.5s3.1.5 3.7 2.5m2-6h4.2m-4.2 4h3'
};
export const titles={toc:'目录',marks:'书签',reading:'阅读',night:'夜间',day:'日间',focus:'沉浸',exit:'退出',bar:'酒馆',shelf:'书架',auto:'滚读',pause:'暂停',options:'偏好',art:'外观',tools:'工具栏',profiles:'我的方案',plans:'搭配',
    // Same names as the host bar, see --jt-label in themes/*.json.
    stai:'参数',stapi:'连接',stformat:'格式',stworld:'世界书',stuser:'设置',stext:'扩展',stpersona:'身份',stchar:'角色'};
export const icon=(name,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.76" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>';
export const btn=(id,label,inside,cl='',attrs='')=>'<button type="button" class="'+cl+'" data-jt="'+id+'" title="'+label+'" aria-label="'+label+'" '+attrs+'>'+inside+'</button>';
export const tool=(name,badge=name,custom='')=>btn(name,custom||titles[badge],icon(badge,21)+'<span>'+(custom||titles[badge])+'</span>','jt2-tool');
export const node=(tag,cl,txt='')=>{const e=document.createElement(tag);if(cl)e.className=cl;e.textContent=txt;return e};
export const make=(tag,id,html,cls='jt2-ui')=>{const e=node(tag,cls);e.id=id;e.innerHTML=html;return e};
export const text=(sel,v,root=document)=>{const n=root.querySelector(sel);const val=String(v);if(n&&n.textContent!==val)n.textContent=val};
const choose=(key,label,options)=>'<div class="jt2-pref"><span>'+label+'</span><select data-select="'+key+'" aria-label="'+label+'">'+options.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></div>';
export const proseChoice='<div class="jt2-pref jt2-prose-pref"><div>正文适配<small class="jt2-prose-hint" aria-live="polite"></small></div>'+
    '<select data-select="prose" aria-label="正文适配"><option value="smart">智能兼容</option><option value="book">书房优先</option><option value="card">原卡优先</option></select></div>';
const proseHints={smart:'正文跟随书房，保留卡片组件',book:'正则影响字体时，扩大正文识别范围',card:'保留卡片自带的字体与排版'};
const toggle=(k,title,caption='')=>'<div class="jt2-pref"><div>'+title+(caption?'<small>'+caption+'</small>':'')+'</div>'+btn('toggle-'+k,title,'<span></span>','jt2-toggle','role="switch" data-toggle="'+k+'"')+'</div>';
const segment=(key,options,label)=>'<div class="jt2-segment" role="group" aria-label="'+label+'">'+options.map(([v,t])=>btn('set-'+key+'-'+v,t,t,'','data-seg="'+key+'" data-choice="'+v+'"')).join('')+'</div>';
const sub=(title,extra='')=>'<div class="jt2-heading"><strong>'+title+'</strong>'+extra+'</div>';
const setBtn=(key,label,ico,css='')=>btn(key,label,icon(ico,16)+label,'jt2-link '+css);
function slider(k,t){
 const [lo,hi,step]=range[k];
 const input='<input type="range" id="jt2-'+k+'" data-range="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'" aria-label="'+t+'">';
 return '<div data-row="'+k+'" class="jt2-row"><label for="jt2-'+k+'">'+t+'</label><div class="jt2-track">'+
 (k==='size'?btn('smaller','减小字号',icon('minus',16),'jt2-square')+input+btn('bigger','增大字号',icon('plus',16),'jt2-square'):input)+
 '</div><output for="jt2-'+k+'"></output></div>'
}
export function setSlider(el,v,unit){
    const num=clamp(v,+el.min,+el.max);
    el.value=String(num);
    el.style.setProperty('--pos',(num-el.min)/(el.max-el.min)*100+'%');
    const s=Number(num.toFixed(2))+unit;
    el.setAttribute('aria-valuetext',s);
    const out=el.closest('.jt2-row')?.querySelector('output');if(out)out.value=s;
}
const themeDeck=()=>'<div class="jt2-looks">'+looks.map(p=>btn('look-'+p.id,p.title+' · '+p.verse,
    '<img src="'+new URL('art/'+p.id+'-mini.webp',import.meta.url).href+'" alt="" draggable="false"><span>'+p.title+'</span><i>'+icon('check',12)+'</i>',
    'jt2-look '+(p.dark?'is-evening':''),'data-look="'+p.id+'"')).join('')+'</div>';
const fontList=segment('font',[['song','宋体'],['sans','黑体'],['kai','楷体'],['local','本地']],'正文字体');
const lookOptions=looks.map(t=>[t.id,t.title]);
const modeSwitch=segment('mode',[['novel','小说'],['scene','剧情'],['talk','对话']],'消息排版');
const paceSwitch=segment('pace',rates,'按行高自动调速');
const paceSettings=paceSwitch+slider('speed','滚速')+'<small class="jt2-pace-note"></small>';
const group=(title,body,expanded=false)=>'<details class="jt2-more"'+(expanded?' open':'')+'><summary>'+title+icon('down',16)+'</summary>'+body+'</details>';
const deviceToggle=(k,label)=>toggle(k,label).replace('data-toggle','data-device');
const handset=choose('hand','操作侧',[['left','左手'],['right','右手']])+toggle('safeTouch','防止误切回复','保护输入框、选区与旧楼层的横滑操作');
const desktop=deviceToggle('pin','保持侧栏展开')+deviceToggle('icons','工具栏只显示图标')+
    toggle('dockNative','默认显示酒馆工具')+btn('tools','定制工具栏',icon('settings',17)+'定制工具栏'+icon('right',17),'jt2-navigate')+
    '<p class="jt2-help jt3-keys">Alt + R 阅读设置　Alt + I 沉浸　Alt + B 书签</p>';
const layoutSwitch=choose('layout','界面布局',[['auto','自动识别'],['mobile','手机'],['desktop','电脑']]).replace('data-select','data-interface');
const frameSwitch=choose('frames','深色卡片底色',[['auto','智能适配'],['light','兼容透明'],['off','保持原样']]).replace('data-select','data-interface')+
    '<p class="jt2-help">状态栏四周仍有白底时，试试「兼容透明」。卡片自带夜间配色时可选「保持原样」。</p>';
const recent='<section id="jt2-last" hidden>'+sub('最近的长回复','<small></small>')+
    '<div class="jt2-segment">'+btn('reply-head','从这条回复开头读','从头读')+btn('reply-resume','接着上次的位置阅读','接着读')+'</div></section>';
const rp=choose('shortcuts','书写工具',[['always','常驻'],['off','隐藏']])+
    toggle('hints','输入时提示上句对白')+toggle('drafts','本机草稿','按聊天保存，关闭后停止读写')+
    btn('custom-write','设置书写工具',icon('write',17)+'符号、常用语与快捷回复'+icon('right',17),'jt2-navigate')+
    setBtn('clear-drafts','清除这个账号的本机草稿','trash');
const reading=mobile=>sub('消息样式')+modeSwitch+
    '<div id="jt3-mode-note" class="jt2-help"></div>'+
    sub('正文字体',setBtn('import-font','导入字体','load'))+fontList+
    '<div class="jt2-fontnote" hidden><small></small>'+setBtn('forget-font','移除','close')+'</div>'+
    '<div class="jt2-rows">'+slider('size','字号')+slider('line','行距')+slider('gap','段距')+(mobile?slider('margin','页边'):slider('width','页宽'))+'</div>'+
    toggle('indent','首行缩进两字')+
    group('文字细节',slider('letter','字距')+slider('weight','字重')+
        choose('align','正文对齐',[['justify','两端对齐'],['left','靠左']])+
        choose('title','章节标题',[['classic','古典题花'],['simple','简约居中'],['start','靠左']])+
        toggle('quote','对白着色')+toggle('aside','弱化斜体旁白')+toggle('actors','群聊角色分色'));
const appearance=mobile=>sub('主题','<label class="jt2-native">酒馆主题 '+icon('down',14)+'<select id="jt2-themes" aria-label="全部酒馆主题"></select></label>')+themeDeck()+
    sub('纸张'+(mobile?'':'与边景'))+'<div id="jt2-scene"><div><strong></strong><small></small></div></div>'+
    choose('paper','纸张配色',[['match','跟随主题'],...lookOptions])+
    (mobile?'':choose('art','窗外风景',[['match','跟随主题'],['plain','纯色'],['original','酒馆背景'],...lookOptions])+toggle('motion','窗外微景','轻量渲染时暂停'))+
    slider('grain','纸纹')+sub('日夜轮换')+segment('auto',[['off','手动'],['system','跟随系统'],['clock','定时']],'自动换色')+
    '<div id="jt2-clock">'+choose('light','日间',looks.filter(t=>!t.dark).map(t=>[t.id,t.title]))+
    choose('dark','夜间',looks.filter(t=>t.dark).map(t=>[t.id,t.title]))+
    '<div id="jt2-times"><label>日间开始<input type="time" data-time="morning"></label><label>夜间开始<input type="time" data-time="evening"></label></div></div>'+
    setBtn('match-theme','恢复主题外观','reset');
const options=(mobile,touch)=>group('阅读习惯',
    toggle('resume','接续上次阅读')+toggle('readout',mobile?'底部阅读工具':'显示阅读进度')+
    toggle('softRead','阅读时淡化工具')+toggle('autoFocus','进入聊天时自动沉浸')+
    choose('player','沉浸时的发言',[['show','显示'],['fold','折叠'],['hide','隐藏']])+
    toggle('avatar','显示我的头像')+toggle('quietMeta','淡化时间与操作')+
    toggle('finish','回复完成提示')+toggle('selection','选中文字时显示工具'))+
    (mobile?btn('focus','切换沉浸阅读',icon('focus',17)+'切换沉浸阅读','jt2-navigate','hidden'):'')+
    group('角色扮演与书写',rp)+
    group('自动滚读',paceSettings+btn('auto','自动滚读',icon('auto',16)+'开始滚读','jt2-wide jt2-autobtn'))+
    (mobile?touch?group('手机操作',handset):'':group('电脑操作',desktop))+
    group('兼容与性能',proseChoice+frameSwitch+deviceToggle('lite','轻量渲染')+layoutSwitch+
        '<p class="jt2-help">轻量渲染会省去纸纹和动态装饰。过窄的窗口会自动使用紧凑布局。</p>')+
    btn('diagnose','诊断中心与运行日志',icon('activity',18)+'诊断中心<span class="jt3-log-link">'+(document.body.classList.contains('jt3-notice')?'建议检查':'自检与日志')+'</span>'+icon('right',17),'jt2-navigate')+
    btn('profiles','保存与分享方案',icon('stack',17)+'我的方案'+icon('right',17),'jt2-navigate')+
    '<div class="jt2-note">江汀书房　3.1.0<small>阅读偏好与草稿仅保存在本机。</small></div>';
const pages={plans:'',reading,art:appearance,options,
 tools:'<p class="jt2-help">调整常驻工具及顺序。阅读和酒馆入口始终保留。</p><div id="jt2-order"></div>'+setBtn('reset-tools','恢复工具栏','reset'),
 profiles:sub('我的方案','<span class="jt2-muted" id="jt2-slots"></span>')+
    '<div class="jt2-inputline"><input type="text" id="jt2-scheme-name" maxlength="28" placeholder="为当前搭配起个名字" aria-label="方案名称">'+
    btn('save-profile','保存方案','保存','jt2-filled')+'</div><div id="jt2-schemes"></div>'+
    sub('分享排版')+'<div class="jt2-pair">'+setBtn('export','导出全部','save')+setBtn('import','导入预览','load')+'</div>'+
    '<p class="jt2-help">星标后可在方案首页一键使用。点每套旁的更多可单独导出。导入前可预览，文件不含聊天、书签和字体。</p>',
 entries:recent+'<div class="jt2-overview"><span></span><div></div><small></small></div>'+
    '<div class="jt2-progress"><input type="range" aria-label="跳转阅读进度" id="jt2-progress" min="0" max="1000" step="1">'+
    '<output id="jt2-percent" for="jt2-progress">0%</output></div>'+
    '<div id="jt2-resume" hidden>'+btn('resume','继续上次阅读',icon('pin',16)+'继续上次阅读','jt2-link')+btn('dismiss-resume','忽略进度','忽略','jt2-link')+'</div>'+
    '<div class="jt2-locate"><label>'+icon('search',17)+'<input type="search" id="jt2-query" autocomplete="off" placeholder="搜索章节或输入楼层号" aria-label="搜索或定位"></label>'+
    btn('goto-floor','定位楼层','定位','jt2-link')+'</div>'+
    '<div class="jt2-heading"><strong id="jt2-count"></strong>'+btn('create','新增',icon('plus',16)+'添加','jt2-link')+'</div>'+
    '<div id="jt2-editor" hidden><div class="jt2-inputline"><input id="jt2-item-name" type="text" maxlength="72" placeholder="名称" aria-label="名称">'+
    '<label>#<input id="jt2-item-id" type="number" inputmode="numeric" min="0" aria-label="楼层号"></label></div>'+
    '<div class="jt2-end">'+btn('editor-cancel','取消','取消','jt2-link')+btn('editor-save','保存','保存','jt2-filled')+'</div></div>'+
    '<div id="jt2-index"></div>',
};
export function buildPanel(){
    const panel=make('aside','jt2-panel',
    '<header><h2 id="jt2-title" aria-live="polite"></h2>'+btn('undo','撤销方案切换',icon('reset',16)+'撤销','jt2-link','hidden')+setBtn('reset','重置排版','reset')+btn('close','关闭面板',icon('close'),'jt2-icon')+'</header>'+
    '<nav class="jt2-tabs"></nav><div class="jt2-content"></div>'+
    '<div class="jt2-alert" role="status" hidden></div>'+
    '<div id="jt2-confirm" hidden><span></span><div class="jt2-end">'+btn('decline','取消','取消','jt2-link')+btn('confirm','确认','确认','jt2-filled')+'</div></div>');
    panel.setAttribute('aria-labelledby','jt2-title');panel.hidden=true;
    return panel;
}
const paneLabel={plans:'阅读设置',reading:'阅读设置',art:'阅读设置',options:'阅读设置',toc:'剧情目录',marks:'我的书签',profiles:'我的方案',tools:'定制工具栏'};
export function showPage(panel,name,mobile,touch){
    const entries=['toc','marks'].includes(name), settings=['plans','reading','art','options'].includes(name);
    const back=['tools','profiles'].includes(name);
    panel.dataset.page=name;
    const changes=panel.querySelector('.jt2-content');
    const content=pages[entries?'entries':name];
    changes.innerHTML=typeof content==='function'?content(mobile,touch):content;
    if(touch)changes.querySelector('.jt3-keys')?.remove();
    panel.querySelector('header h2').innerHTML=(back?btn('options','返回偏好',icon('left',19),'jt2-icon'):'<i></i>')+paneLabel[name];
    panel.querySelector('[data-jt="reset"]').hidden=name!=='reading';
    const tabs=panel.querySelector('.jt2-tabs');
    const names=settings?['plans','reading','art','options']:entries?['toc','marks']:[];
    tabs.hidden=!names.length;
    tabs.innerHTML=names.map(k=>btn(k,titles[k],titles[k],'','aria-pressed="'+(name===k)+'"')).join('');
    panel.querySelector('#jt2-confirm').hidden=true;
}
export function showOrder(parent,prefs){
    const order=prefs.order||defaults;
    const list=[...order,...tools.filter(k=>!order.includes(k))];
    const extra=list.find(k=>drawers[k]&&!order.includes(k));
    parent.innerHTML=list.map(k=>{
        const i=order.indexOf(k),pinned=['bar','reading'].includes(k);
        return (k===extra?sub('可添加的酒馆功能','<small>勾选后可从工具栏直接打开</small>'):'')+'<div class="jt2-order-row" data-id="'+k+'">'+icon(k,18)+'<span>'+titles[k]+'</span>'+
        btn('up-'+k,'上移'+titles[k],icon('up',16),'jt2-icon',i<=0?'disabled':'')+
        btn('down-'+k,'下移'+titles[k],icon('down',16),'jt2-icon',i<0||i>=order.length-1?'disabled':'')+
        btn('keep-'+k,'常驻'+titles[k],icon('check',14),'jt2-keep','aria-pressed="'+(i>=0)+'" '+(pinned?'disabled':''))+'</div>'
    }).join('');
}
export function renderControls(panel,p,{art,paper,scheme,base,font,narrow,visibleWidth,screenWidth},opts){
    const page=panel.dataset.page;
    const q=s=>panel.querySelector(s),all=s=>[...panel.querySelectorAll(s)];
    const hasWidth=!narrow&&!document.body.classList.contains('movingUI');
    if(page==='reading'){
        const fontChoice=(p.font==='local'&&!font)?'song':p.font;
        if(q('#jt2-width'))q('#jt2-width').max=String(Math.max(560,Math.floor(Math.min(1240,screenWidth-120)/10)*10));
        if(q('#jt2-margin'))q('#jt2-margin').max=screenWidth<420?'36':'56';
        text('#jt3-mode-note',({novel:'连续书页，点页边的省略号可展开消息操作。',scene:'保留人物署名，区分对白和叙述。',talk:'双方左右分列，卡片组件保持原宽。'})[p.mode],panel);
        q('[data-toggle=indent]').closest('.jt2-pref').hidden=p.mode==='talk';
        q('.jt2-fontnote').hidden=!font;
        text('.jt2-fontnote small',font,panel);
        q('.jt2-fontnote small').title=font;
        q('[data-jt=smaller]').disabled=(p.size??base.size)<=14;
        q('[data-jt=bigger]').disabled=(p.size??base.size)>=32;
        for(const b of all('[data-seg=font]'))b.setAttribute('aria-pressed',String(b.dataset.choice===fontChoice));
    }
    if(page==='art'){
        for(const b of all('[data-seg=auto]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.auto));
        q('#jt2-clock').hidden=p.auto==='off';q('#jt2-times').hidden=p.auto!=='clock';
        const sample=q('#jt2-scene');
        const image=look(narrow?paper:art);
        sample.style.backgroundImage=image?'url("'+new URL('art/'+image.id+'L.webp',import.meta.url).href+'")':'none';
        sample.style.backgroundColor=look(paper)?.vars['--jt-page']||'var(--jt-page)';
        text('strong',image?.verse|| (art==='plain'?'素纸':'酒馆背景'),sample);
        text('small',(look(paper)?.title||'原色')+(narrow?'':' · '+(image?.title||'无边景')),sample);
        for(const input of all('[data-time]'))if(document.activeElement!==input)input.value=p[input.dataset.time];
    }
    for(const el of all('[data-device]'))el.setAttribute('aria-checked',String(opts[el.dataset.device]));
    for(const el of all('[data-interface]'))el.value=opts[el.dataset.interface];
    if(page==='options'&&narrow)q('[data-jt=focus]').hidden=p.readout;
    if(page==='tools')showOrder(q('#jt2-order'),p);
    for(const b of all('[data-seg=pace]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.pace));
    text('.jt2-pace-note',p.pace==='manual'?'手动速度 · 选上方档位可随行高调速':'随字号与行距调整 · 拖动滑杆改用固定速度',panel);
    for(const b of all('[data-seg=mode]'))b.setAttribute('aria-pressed',String(b.dataset.choice===p.mode));
    text('.jt2-prose-hint',proseHints[p.prose],panel);
    for(const select of all('[data-select]'))select.value=p[select.dataset.select];
    for(const toggle of all('[data-toggle]'))toggle.setAttribute('aria-checked',String(Boolean(p[toggle.dataset.toggle]??base[toggle.dataset.toggle])));
    for(const el of all('[data-range]')){
        const k=el.dataset.range, unit=({size:' px',line:' 倍',gap:' 字',letter:' 字',weight:'',speed:' px/s',grain:'%'})[k]??' px';
        setSlider(el,k==='speed'?velocity(p,base):p[k]??base[k],unit);
    }
    if(page==='art'){
        q('[data-row=grain]').hidden=opts.lite;
        const motion=q('[data-toggle=motion]');if(motion)motion.disabled=opts.lite;
        for(const b of all('[data-look]'))b.setAttribute('aria-pressed',String(b.dataset.look===scheme));
    }
    const hint=page==='reading'&&hasWidth&&Math.min(p.width??base.width,screenWidth-120)>visibleWidth+2?'收起后显示完整页宽':
        ['toc','marks'].includes(page)?'仅当前聊天 · 本地保存':
        p.auto!=='off'&&page==='reading'?'正在自动切换日夜':'偏好保存在此浏览器';
    text('#jt2-hint',hint,panel)
}
