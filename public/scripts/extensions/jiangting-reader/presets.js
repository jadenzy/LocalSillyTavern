import {look,clamp} from './state.js';

// Each compact recipe is designed for a phone column. Tablet margins grow
// independently. No preset owns drafts, hand preference, commands or toolbar order.
export const catalog=[
    {id:'classic',name:'经典网文',caption:'宋体 · 连续排版',theme:'day',icon:'reading',
        phone:[18,1.90,.80,19],desk:[21,1.95,.85,920],
        options:{mode:'novel',player:'show',avatar:false,grain:75,letter:.025,pace:'steady'}},
    {id:'story',name:'沉浸剧情',caption:'署名 · 对白分色',theme:'bamboo',icon:'brand',
        phone:[18,1.85,.65,17],desk:[20.5,1.90,.8,900],
        options:{mode:'scene',actors:true,grain:60,letter:.025,pace:'steady'}},
    {id:'chat',name:'日常对话',caption:'左右气泡 · 短句',theme:'lotus',icon:'reply',
        phone:[16.5,1.60,.45,13],desk:[18,1.65,.45,840],
        options:{mode:'talk',font:'sans',indent:false,align:'left',title:'start',actors:true,
            quote:false,aside:false,grain:15,letter:.01,weight:400,hints:false,finish:false,pace:'brisk'}},
    {id:'write',name:'深度扮演',caption:'常驻书写 · 人物分色',theme:'maple',icon:'write',
        phone:[17.5,1.80,.6,16],desk:[20,1.85,.7,960],
        options:{mode:'scene',actors:true,title:'start',font:'sans',letter:.015,indent:false,quietMeta:false,grain:45,pace:'steady'}},
    {id:'dusk',name:'深夜追更',caption:'暖棕 · 慢速滚读',theme:'lamp',icon:'night',
        phone:[18.5,1.95,.8,19],desk:[21,2,.85,880],
        options:{mode:'novel',weight:400,title:'simple',player:'show',avatar:false,grain:20,letter:.03,pace:'slow'}},
    {id:'clean',name:'极简舒读',caption:'大字 · 素纸留白',theme:'snow',icon:'leaf',
        phone:[21,1.90,.75,17],desk:[24,1.95,.85,960],
        options:{mode:'novel',font:'sans',weight:400,indent:false,align:'left',grain:0,letter:.02,art:'plain',
            quote:false,aside:false,avatar:false,title:'simple',hints:false,pace:'slow'}}
];
export const spaces=[
    ['tight','紧凑',1.60,.45],['medium','标准',1.85,.70],['airy','舒展',2.10,1]
];
export const rates=[
    ['slow','慢读',.4],['steady','舒适',.63],['brisk','畅读',.9],['quick','快速',1.3]
];
export const labels={song:'宋体',sans:'黑体',kai:'楷体',local:'本地字体',scene:'剧情',novel:'小说',talk:'对话'};
export function velocity(p,base={}){
    const gear=rates.find(r=>r[0]===p.pace);
    if(!gear)return p.speed;
    return clamp(Math.round((p.size??base.size??18)*(p.line??base.line??1.9)*gear[2]),6,84);
}
export function recipe(item,small){
    const [size,line,gap,extent]=small?item.phone:item.desk;
    return {plan:item.id,tint:item.theme,auto:'off',paper:'match',art:'match',motion:false,
        [look(item.theme).dark?'dark':'light']:item.theme,
        size,line,gap,[small?'margin':'width']:extent,
        mode:'scene',font:'song',weight:500,title:'classic',letter:.02,indent:true,quote:true,aside:true,
        align:'justify',avatar:true,actors:false,quietMeta:true,player:'show',
        shortcuts:'always',hints:true,finish:true,...item.options};
}
export function kept(next,old,pins,base){
    const out={...next};
    if(pins.color)for(const k of ['tint','paper','art','auto','dark','light','morning','evening','grain','motion'])delete out[k];
    if(pins.font)delete out.font;
    if(pins.size)out.size=old.size??base.size;
    return out;
}
// Use the very same options for the miniature and the applied page. A retained
// paper may differ from the theme, e.g. during the automatic night period.
export function previewRecipe(item,small,current,locks,layout){
    const p={...current,...kept(recipe(item,small),current,locks,layout.base)};
    const id=locks.color?layout.paper:item.theme;
    let caption=item.caption;
    if(item.id==='classic')caption=labels[p.font]+' · 连续排版';
    if(item.id==='dusk'&&locks.color)caption=look(id).title+' · 慢速滚读';
    if(item.id==='clean'&&(locks.color||locks.size))caption=p.size+' px · 简洁排版';
    return {p,id,caption};
}
export function nearestSpace(p,b){
    const distance=r=>Math.abs(r[2]-(p.line??b.line))+.52*Math.abs(r[3]-(p.gap??b.gap));
    return spaces.reduce((a,r)=>distance(a)<=distance(r)?a:r)[0];
}

// The identifier records the last recipe. Its check mark reflects the actual values.
export function planState(p,small,locks={},base={}){
    const item=catalog.find(x=>x.id===p.plan);
    if(!item)return {name:'自定义',modified:true};
    const expected=recipe(item,small);
    const changed=Object.keys(expected).filter(k=>expected[k]!==p[k]);
    const next=kept(expected,p,locks,base);
    const retained=changed.length!==0&&Object.keys(next).every(k=>next[k]===p[k]);
    return {name:item.name,id:item.id,modified:changed.length!==0,retained,changed};
}
