import {ctx,bookKey,read,write,byId,generating,hash,readingPercent} from './state.js';
import {node,icon,btn,make} from './ui.js';
import {looks} from './palettes.js';

const categories=[['all','全部'],['history','最近读过'],['pinned','珍藏'],['group','群聊']];
const isFav=v=>v===true||v==='true'||v===1;
export function createShelf({scope,listen,onOpen,afterClose,notify}){
    const dialog=make('dialog','jt2-shelf',
        '<header><div><span class="jt2-seal">江汀</span><h2>我的书架</h2><small></small></div>'+
        btn('close','关闭书架',icon('close',22),'jt2-icon')+'</header>'+
        '<div class="jt2-filter"><nav>'+categories.map(([id,s])=>btn(id,s,s)).join('')+'</nav>'+
        '<label>'+icon('search',18)+'<input type="search" aria-label="查找角色或群聊" placeholder="查找角色或群聊" autocomplete="off"></label></div>'+
        '<div class="jt2-books"></div><footer><span role="status"></span>'+btn('next','查看更多','再看一页','jt2-link')+
        btn('native','管理角色',icon('settings',16)+'角色管理','jt2-link')+'</footer>');
    dialog.setAttribute('aria-label','我的书架');
    const filter=dialog.querySelector('input'),grid=dialog.querySelector('.jt2-books');
    const info=dialog.querySelector('footer span'),next=dialog.querySelector('[data-jt=next]');
    const favKey=scope+'.pins',stored=read(favKey,[]);
    const pins=new Set(Array.isArray(stored)?stored.filter(k=>typeof k==='string'):[]);
    let tab='all',items=[],filtered=[],limit=0,pending=false;
    function inventory(){
        const c=ctx();
        const all=[];
        function add(x,id,group){
            if(!x?.name)return;
            const token=hash(group?'group:'+x.id:'person:'+x.avatar);
            const chatId=group?x.chat_id:x.chat;
            const key=bookKey(scope,{groupId:group?x.id:null,chatId,characters:[x],characterId:0});
            const v=key?read(key):null;
            const member=group&&x.members?.find(m=>c.characters.some(entry=>entry?.avatar===m));
            const img=group?member:x.avatar;
            const thumb=img&&img!=='none'?c.getThumbnailUrl('avatar',img):'';
            const last=Number(x.date_last_chat)||Number(x.last_chat)||0;
            const current=group?c.groupId===x.id:!c.groupId&&String(c.characterId)===String(id);
            const pct=v?.position?.ratio!=null?readingPercent(v.position.ratio):null;
            const note=current?'正在阅读':group?'群聊 · '+(x.members?.length||0)+' 人':pct!=null?'读至 '+pct+'%':last?'继续阅读':'打开故事';
            const liked=isFav(x.fav)||isFav(x.data?.extensions?.fav);
            all.push({id,group,token,avatar:x.avatar,name:x.name,current,thumb,note,liked,when:Math.max(last,Number(v?.seen)||0),tag:looks[parseInt(token.split('.')[0],36)%looks.length]});
        }
        (c.characters||[]).forEach((x,i)=>add(x,i,false));
        (c.groups||[]).forEach(x=>add(x,x.id,true));
        return all.sort((a,b)=>Number(b.current)-Number(a.current)||b.when-a.when||a.name.localeCompare(b.name,'zh-Hans-CN'));
    }
    function pinButton(it){
        const marked=pins.has(it.token);
        const el=node('button','jt2-pin');
        el.type='button';el.dataset.pin=it.token;
        el.innerHTML=icon('star',16);el.setAttribute('aria-pressed',String(marked));
        el.title=marked?'从书房珍藏移除':'加入书房珍藏';el.setAttribute('aria-label',el.title+' '+it.name);
        return el;
    }
    function more(){
        const fragment=document.createDocumentFragment();
        const end=Math.min(limit+40,filtered.length);
        for(let j=limit;j<end;j++){
            const it=filtered[j],tile=node('article','jt2-volume');
            const button=node('button','jt2-cover');button.type='button';button.dataset.open=String(j);
            button.title=it.name;
            const art=node('div','jt2-cover-art');
            art.style.backgroundImage='url("'+new URL('art/'+it.tag.id+'L.webp',import.meta.url).href+'")';
            if(it.thumb){
                const img=node('img');img.alt='';img.loading='lazy';img.draggable=false;
                img.addEventListener('error',()=>img.remove(),{once:true});img.src=it.thumb;
                art.append(img);
            }
            if(it.current)tile.classList.add('current');
            art.append(node('span','jt2-band',it.group?'群像':it.current?'在读':it.liked?'收藏':'人物'));
            const name=node('strong','',it.name);
            const details=node('small','',it.note);
            if(it.liked)details.title='酒馆收藏';
            button.append(art,name,details);tile.append(button,pinButton(it));fragment.append(tile);
        }
        limit=end;grid.append(fragment);
        if(!filtered.length)grid.append(node('div','jt2-blank',filter.value?'没有匹配的故事':tab==='pinned'?'点封面右上的星标即可珍藏，酒馆收藏也会显示在这里。':'这个分栏还没有故事。'));
        info.textContent=filtered.length?'已显示 '+limit+' / '+filtered.length+' 本':'暂无匹配';
        next.hidden=limit>=filtered.length;
    }
    function render(){
        const query=filter.value.trim().toLocaleLowerCase();
        filtered=items.filter(it=>{
            if(query&&!it.name.toLocaleLowerCase().includes(query))return false;
            if(tab==='pinned')return pins.has(it.token)||it.liked;
            if(tab==='history')return it.current||it.when>0;
            return tab!=='group'||it.group;
        });
        for(const b of dialog.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.jt===tab));
        grid.replaceChildren();limit=0;more();grid.scrollTop=0;
    }
    function open(){
        if(dialog.open)return;
        onOpen();
        items=inventory();filter.value='';tab='all';
        dialog.querySelector('header small').textContent=items.length+' 本';
        render();dialog.showModal();
    }
    function close(){if(dialog.open)dialog.close()}
    async function select(it){
        if(!it||pending)return;
        if(generating()){info.textContent='请等当前回复完成。';return}
        if(byId('curEditTextarea')){info.textContent='请先完成消息编辑。';return}
        if(it.current){close();return}
        pending=true;
        try{
            info.textContent='正在翻开书页…';
            if(it.group){
                const {openGroupById}=await import('/scripts/group-chats.js');
                if(!dialog.open)return;
                await openGroupById(it.id);
                if(ctx().groupId!==it.id)throw Error();
            }else{
                const c=ctx(),index=c.characters.findIndex(row=>row?.avatar===it.avatar);
                if(index===-1||!dialog.open)throw Error();
                await c.selectCharacterById(index,{switchMenu:false});
                if(ctx().characters[ctx().characterId]?.avatar!==it.avatar)throw Error();
            }
            close();
        }catch{info.textContent='暂时无法打开，可重试或使用角色管理。'}
        finally{pending=false}
    }
    listen(dialog,'click',e=>{
        const b=e.target.closest('button');
        if(!b){
            if(e.target===dialog){
                const rect=dialog.getBoundingClientRect();
                if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close();
            }
            return;
        }
        if(b.dataset.open!=null)return void select(filtered[+b.dataset.open]);
        if(b.dataset.pin){
            const token=b.dataset.pin;
            const old=pins.has(token);
            if(old)pins.delete(token);else pins.add(token);
            if(!write(favKey,[...pins]))info.textContent='本次珍藏暂时无法持久保存。';
            const it=items.find(i=>i.token===token);
            if(old&&tab==='pinned'&&!it.liked)render();
            else b.replaceWith(pinButton(it));
            if(old&&it.liked)info.textContent='已移除书房星标，酒馆原有收藏仍保留。';
            return;
        }
        const id=b.dataset.jt;
        if(id==='close')close();
        else if(id==='native'){
            close();
            const toggle=byId('rightNavHolder')?.querySelector('.drawer-toggle');
            if(toggle)afterClose('native');else notify('可从酒馆的角色管理入口打开。');
        }else if(id==='next')more();
        else{tab=id;render()}
    });
    listen(filter,'input',render);
    listen(dialog,'keydown',e=>e.stopPropagation());
    listen(dialog,'close',()=>{grid.replaceChildren();items=[];filtered=[];afterClose()});
    return {dialog,open,close};
}
