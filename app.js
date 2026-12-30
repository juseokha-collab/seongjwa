(function(){
  "use strict";

  var PALETTE = ["#e8b84b","#b98be0","#5fd1c9","#e8849b","#7fb0e8","#e8a75f","#8fd17a","#d68fe0","#6fcf9e","#e0c56f"];
  var SUBROW_H = 46;
  var LANE_PAD = 22;
  var PX_PER_YEAR = 2.4;
  var MARGIN_L = 90, MARGIN_R = 90, MARGIN_TOP = 60, MARGIN_BOTTOM = 40;
  var LABEL_PAD = 14;
  var YEAR_ROW_H = 34;
  var NODE_LABEL_FONT = "'IBM Plex Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  var measureCtx = document.createElement("canvas").getContext("2d");
  function labelHalfWidth(p){
    measureCtx.font = "500 12px "+NODE_LABEL_FONT;
    var nameW = measureCtx.measureText(p.name).width;
    measureCtx.font = "400 10px "+NODE_LABEL_FONT;
    var yearW = measureCtx.measureText(yearsLabel(p)).width;
    return Math.max(nameW, yearW)/2;
  }

  var LS_KEY = "seongjwa.state.v1";

  function uid(prefix){ return prefix+"_"+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }

  function defaultState(){
    return {
      categories:[
        {id:"phil", name:"철학", color:PALETTE[0], subs:[]},
        {id:"music", name:"음악", color:PALETTE[1], subs:[]},
        {id:"history", name:"역사", color:PALETTE[2], subs:[]},
        {id:"lit", name:"문학", color:PALETTE[3], subs:[]}
      ],
      people:[],
      relationships:[],
      timeAnchors:{}
    };
  }

  function normalizeState(s){
    s.categories.forEach(function(c){ if(!c.subs) c.subs=[]; });
    s.people.forEach(function(p){ if(p.subId===undefined) p.subId=null; if(p.manualRow===undefined) p.manualRow=null; if(p.bioHtml===undefined) p.bioHtml=null; if(p.manualX===undefined) p.manualX=null; if(p.fullName===undefined) p.fullName=null; if(p.nationality===undefined) p.nationality=null; if(p.connections===undefined) p.connections=[]; });
    if(!s.timeAnchors) s.timeAnchors={};
    return s;
  }

  var STATE = normalizeState(loadLocal() || defaultState());
  var activeCatIds = null; // null = all on
  var currentId = null;
  var editingNoteId = null;

  function loadLocal(){
    try{
      var raw = localStorage.getItem(LS_KEY);
      if(!raw) return null;
      var s = JSON.parse(raw);
      if(!s || !s.categories || !s.people || !s.relationships) return null;
      return s;
    }catch(e){ return null; }
  }
  var wiped = false; // 로그아웃 정리 후 새로고침 전까지 다시 저장되지 않게 막는다
  function persistLocal(){
    if(wiped) return;
    try{ localStorage.setItem(LS_KEY, JSON.stringify(STATE)); }catch(e){}
  }
  function notifyCloud(){ if(window.SEONGJWA && window.SEONGJWA.onSave) window.SEONGJWA.onSave(); }
  function commit(){ persistLocal(); renderAll(); notifyCloud(); }

  function byId(arr,id){ for(var i=0;i<arr.length;i++) if(arr[i].id===id) return arr[i]; return null; }
  function catOf(id){ return byId(STATE.categories,id); }
  function personOf(id){ return byId(STATE.people,id); }

  // ---------------- category ----------------
  function ensureCategory(name){
    name = (name||"").trim();
    if(!name) return null;
    var found = null;
    STATE.categories.forEach(function(c){ if(c.name===name) found=c; });
    if(found) return found;
    var c = {id:uid("cat"), name:name, color:PALETTE[STATE.categories.length % PALETTE.length], subs:[]};
    STATE.categories.push(c);
    return c;
  }
  function ensureSub(catId, name){
    name = (name||"").trim();
    var c = catOf(catId);
    if(!c || !name) return null;
    if(!c.subs) c.subs=[];
    var found = null;
    c.subs.forEach(function(s){ if(s.name===name) found=s; });
    if(found) return found;
    var s = {id:uid("sub"), name:name};
    c.subs.push(s);
    return s;
  }
  function findSub(catId, subId){
    var c = catOf(catId);
    if(!c || !c.subs) return null;
    var found=null;
    c.subs.forEach(function(s){ if(s.id===subId) found=s; });
    return found;
  }
  function personColor(p){
    var c = catOf(p.catId);
    var sub = p.subId ? findSub(p.catId, p.subId) : null;
    return (sub && sub.color) ? sub.color : (c ? c.color : "#9ba1c4");
  }

  // 국적 → 국기 이모지. 매칭되지 않으면 기존 색 점으로 대체 표시된다.
  var FLAG_MAP = {
    "한국":"🇰🇷","대한민국":"🇰🇷","남한":"🇰🇷",
    "북한":"🇰🇵","조선":"🇰🇵",
    "미국":"🇺🇸",
    "영국":"🇬🇧","잉글랜드":"🏴","스코틀랜드":"🏴",
    "독일":"🇩🇪","프로이센":"🇩🇪","독일제국":"🇩🇪","서독":"🇩🇪","동독":"🇩🇪",
    "프랑스":"🇫🇷",
    "이탈리아":"🇮🇹",
    "오스트리아":"🇦🇹","오스트리아헝가리":"🇦🇹",
    "폴란드":"🇵🇱",
    "러시아":"🇷🇺","소련":"🇷🇺","소비에트":"🇷🇺",
    "스위스":"🇨🇭",
    "네덜란드":"🇳🇱",
    "스페인":"🇪🇸",
    "포르투갈":"🇵🇹",
    "체코":"🇨🇿","체코슬로바키아":"🇨🇿",
    "헝가리":"🇭🇺",
    "벨기에":"🇧🇪",
    "그리스":"🇬🇷","고대그리스":"🇬🇷",
    "중국":"🇨🇳",
    "일본":"🇯🇵",
    "인도":"🇮🇳",
    "캐나다":"🇨🇦",
    "호주":"🇦🇺","오스트레일리아":"🇦🇺",
    "뉴질랜드":"🇳🇿",
    "브라질":"🇧🇷",
    "아르헨티나":"🇦🇷",
    "멕시코":"🇲🇽",
    "쿠바":"🇨🇺",
    "칠레":"🇨🇱",
    "페루":"🇵🇪",
    "콜롬비아":"🇨🇴",
    "덴마크":"🇩🇰",
    "노르웨이":"🇳🇴",
    "스웨덴":"🇸🇪",
    "핀란드":"🇫🇮",
    "아이슬란드":"🇮🇸",
    "아일랜드":"🇮🇪",
    "이스라엘":"🇮🇱",
    "터키":"🇹🇷","튀르키예":"🇹🇷","오스만제국":"🇹🇷","오스만":"🇹🇷",
    "우크라이나":"🇺🇦",
    "루마니아":"🇷🇴",
    "불가리아":"🇧🇬",
    "크로아티아":"🇭🇷",
    "세르비아":"🇷🇸",
    "슬로바키아":"🇸🇰",
    "슬로베니아":"🇸🇮",
    "리투아니아":"🇱🇹",
    "라트비아":"🇱🇻",
    "에스토니아":"🇪🇪",
    "남아프리카공화국":"🇿🇦","남아공":"🇿🇦",
    "이집트":"🇪🇬",
    "인도네시아":"🇮🇩",
    "베트남":"🇻🇳",
    "태국":"🇹🇭",
    "필리핀":"🇵🇭",
    "로마":"🇮🇹","고대로마":"🇮🇹","로마제국":"🇮🇹"
  };
  // How far along direction (ux,uy) a line must start from a star's centre to clear its mark
  // plus a small gap: the nationality code text (e.g. "DE") is a wide box, a plain star a dot.
  var EDGE_GAP = 6, clearanceCache = {};
  function nodeClearance(p, ux, uy){
    var flag = flagEmoji(p.nationality), hw, hh;
    if(flag){
      if(clearanceCache[flag]==null){
        measureCtx.font = "18px "+NODE_LABEL_FONT;
        // Windows shows flag emoji as two letters ("DE"), others as a picture; cover both
        clearanceCache[flag] = Math.max(measureCtx.measureText(flag).width/2, 13);
      }
      hw = clearanceCache[flag]; hh = 8;
    } else { hw = 6; hh = 6; }
    hw += EDGE_GAP; hh += EDGE_GAP;
    var ax=Math.abs(ux), ay=Math.abs(uy);
    var tx = ax>1e-6 ? hw/ax : Infinity, ty = ay>1e-6 ? hh/ay : Infinity;
    return Math.min(tx, ty);
  }
  function flagEmoji(nat){
    if(!nat) return null;
    var first = nat.split(",")[0].trim();
    if(!first) return null;
    var key = first.replace(/\s+/g,"");
    if(FLAG_MAP[key]) return FLAG_MAP[key];
    var firstWord = first.split(/\s+/)[0]; // "독일 라이프치히" -> try "독일" alone too
    return FLAG_MAP[firstWord] || null;
  }

  // ---------------- layout ----------------
  var MIN_ANCHOR_GAP = 60;      // minimum spacing enforced only around manually-dragged ticks
  var POP_CENTURY_BASE_GAP = 240; // default width for a century with at least one person
  var PER_YEAR_WIDTH = 70;      // extra width per distinct birth-year packed into a century
  // The scale is defined by century marks the user can drag left/right (see #yearRow).
  // Only centuries that actually contain a person (or that the user has manually
  // positioned) get a tick at all — an empty stretch of history shows nothing, not even
  // a collapsed placeholder. Add someone in a given century and its start-of-century mark
  // appears on its own. Centuries with more distinct birth years get flexibly wider.
  function buildYearToX(minY, maxY, activePeople){
    var startCent = Math.floor(minY/100)*100;
    var endCent = Math.ceil(maxY/100)*100;
    if(endCent<=startCent) endCent = startCent+100;
    var allCentYears = [];
    for(var yr=startCent; yr<=endCent; yr+=100) allCentYears.push(yr);
    if(allCentYears.length<2) allCentYears.push(allCentYears[allCentYears.length-1]+100);

    function yearsIn(centYr){
      var set={};
      activePeople.forEach(function(p){ if(p.sortYear>=centYr && p.sortYear<centYr+100) set[p.sortYear]=true; });
      return Object.keys(set).length;
    }
    // visibility depends only on actual content — a stray manual drag saved on an empty
    // century from earlier testing should not keep it pinned visible forever; the manual
    // x position is still honored below for whichever ticks DO qualify by population
    var relevant = allCentYears.filter(function(yr){
      return yearsIn(yr)>0;
    });
    if(!relevant.length) relevant=[allCentYears[0]];
    if(relevant.length<2) relevant.push(relevant[0]+100);

    var ticks=[];
    for(var i=0;i<relevant.length;i++){
      var yr=relevant[i];
      var manual = STATE.timeAnchors[String(yr)];
      if(i===0){
        ticks.push({year:yr, x: manual!=null?manual:MARGIN_L, manual: manual!=null});
        continue;
      }
      if(manual!=null){ ticks.push({year:yr, x:manual, manual:true}); continue; }
      var count = yearsIn(yr);
      var gap = Math.max(POP_CENTURY_BASE_GAP, count*PER_YEAR_WIDTH);
      ticks.push({year:yr, x: ticks[i-1].x + gap, manual:false});
    }
    for(var j=1;j<ticks.length;j++){
      if(!ticks[j].manual) continue; // auto gaps stay as computed, even below the usual minimum
      if(ticks[j].x <= ticks[j-1].x + MIN_ANCHOR_GAP) ticks[j].x = ticks[j-1].x + MIN_ANCHOR_GAP;
    }

    // Year marks and hand-placed people share one time axis: every pinned person is a point
    // on the scale too, so a mark can never sit on the wrong side of someone's birth year.
    var pins = pinnedYears(activePeople);
    ticks.forEach(function(t, i){
      var lo = i>0 ? ticks[i-1] : null, hi = null;
      pins.forEach(function(k){
        if(k.year<t.year){ if(!lo || k.year>=lo.year) lo=k; }
        else if(!hi) hi=k;
      });
      if(hi && hi.year===t.year){ t.fixed = t.x!==hi.x; t.x=hi.x; return; }
      if((!lo || t.x>lo.x) && (!hi || t.x<hi.x)) return;
      t.fixed = true;
      if(lo && hi) t.x = lo.x+(hi.x-lo.x)*(t.year-lo.year)/(hi.year-lo.year);
      else if(lo) t.x = lo.x+Math.max(MIN_ANCHOR_GAP, (t.year-lo.year)*PX_PER_YEAR);
      else t.x = hi.x-(hi.year-t.year)*PX_PER_YEAR;
    });
    var tickYears = {};
    ticks.forEach(function(t){ tickYears[t.year]=true; });
    var knots = ticks.concat(pins.filter(function(k){ return !tickYears[k.year]; }))
      .sort(function(a,b){ return a.year-b.year; });

    function yearToX(year){
      var first=knots[0], last=knots[knots.length-1];
      if(year<=first.year) return first.x-(first.year-year)*PX_PER_YEAR;
      if(year>=last.year) return last.x+(year-last.year)*PX_PER_YEAR;
      for(var i=0;i<knots.length-1;i++){
        if(year>=knots[i].year && year<=knots[i+1].year){
          var span=knots[i+1].year-knots[i].year;
          var t=span?(year-knots[i].year)/span:0;
          return knots[i].x+t*(knots[i+1].x-knots[i].x);
        }
      }
      return last.x;
    }
    return {yearToX:yearToX, maxX: ticks[ticks.length-1].x, ticks:ticks};
  }
  // One {year, x} per birth year placed by hand, strictly left→right. Older saves can hold
  // positions that contradict their years; keep the longest consistent run and let the
  // few outliers fall back to the scale, instead of letting one of them drag everyone along.
  function pinnedYears(people){
    var seen={}, all=[];
    people.forEach(function(p){
      if(p.manualX==null || seen[p.sortYear]) return;
      seen[p.sortYear]=true; all.push({year:p.sortYear, x:p.manualX});
    });
    all.sort(function(a,b){ return a.year-b.year; });
    var len=[], prev=[], best=-1;
    all.forEach(function(k,i){
      len[i]=1; prev[i]=-1;
      for(var j=0;j<i;j++) if(all[j].x<k.x && len[j]+1>len[i]){ len[i]=len[j]+1; prev[i]=j; }
      if(best<0 || len[i]>len[best]) best=i;
    });
    var out=[];
    for(var n=best;n>=0;n=prev[n]) out.unshift(all[n]);
    return out;
  }
  function computeLayout(){
    var active = activeCatIds || STATE.categories.map(function(c){ return c.id; });
    var activeCats = STATE.categories.filter(function(c){ return active.indexOf(c.id)>-1; });
    var activePeople = STATE.people.filter(function(p){ return active.indexOf(p.catId)>-1; });

    var years = activePeople.map(function(p){ return p.sortYear; });
    var minY = years.length ? Math.min.apply(null,years) : 1900;
    var maxY = years.length ? Math.max.apply(null,years) : 2026;
    if(minY===maxY){ minY-=10; maxY+=10; }

    var scale = buildYearToX(minY, maxY, activePeople);
    var xOf = {};
    activePeople.forEach(function(p){ xOf[p.id] = scale.yearToX(p.sortYear); });

    // pack people within each category into sub-rows so close-in-time people stack vertically
    // instead of being pushed apart horizontally (which would distort the timeline)
    var subRowOf = {}, rowCountByCat = {};
    activeCats.forEach(function(c){
      var members = activePeople.filter(function(p){ return p.catId===c.id; })
        .sort(function(a,b){ return xOf[a.id]-xOf[b.id]; });
      var rowEnds = []; // {x, hw} of the last-placed label in each integer row slot (holes allowed)
      var maxRow = 0; // tracks the tallest row actually used, including fractional manual positions
      members.forEach(function(p){
        var x = xOf[p.id];
        var hw = labelHalfWidth(p);
        if(p.manualRow!=null){
          subRowOf[p.id]=p.manualRow;
          rowEnds[Math.round(p.manualRow)]={x:x,hw:hw};
          if(p.manualRow>maxRow) maxRow=p.manualRow;
          return;
        }
        var placed = false;
        for(var r=0;r<rowEnds.length;r++){
          if(!rowEnds[r]){ continue; }
          var need = rowEnds[r].hw + hw + LABEL_PAD;
          if(x - rowEnds[r].x >= need){ subRowOf[p.id]=r; rowEnds[r]={x:x,hw:hw}; placed=true; break; }
        }
        if(!placed){
          var newRow=rowEnds.length;
          for(var k=0;k<rowEnds.length;k++){ if(!rowEnds[k]){ newRow=k; break; } }
          subRowOf[p.id]=newRow; rowEnds[newRow]={x:x,hw:hw};
        }
        if(subRowOf[p.id]>maxRow) maxRow=subRowOf[p.id];
      });
      rowCountByCat[c.id] = Math.max(1, Math.ceil(maxRow)+1);
    });

    var laneTop = {};
    var cursorY = MARGIN_TOP;
    activeCats.forEach(function(c){
      laneTop[c.id] = cursorY;
      cursorY += rowCountByCat[c.id]*SUBROW_H + LANE_PAD;
    });
    var height = Math.max(cursorY - LANE_PAD + MARGIN_BOTTOM, MARGIN_TOP+SUBROW_H+MARGIN_BOTTOM);

    var pos = {};
    activePeople.forEach(function(p){
      var row = subRowOf[p.id]||0;
      pos[p.id] = {x:xOf[p.id], y:laneTop[p.catId]+row*SUBROW_H+SUBROW_H/2};
    });

    var width = scale.maxX + MARGIN_R;
    activePeople.forEach(function(p){ if(pos[p.id].x+MARGIN_R > width) width = pos[p.id].x+MARGIN_R; });
    var scrollEl = document.getElementById("stageScroll");
    var minCanvasWidth = (scrollEl && scrollEl.clientWidth) ? scrollEl.clientWidth : 900;
    // trailing scroll room so the rightmost people can still be centered outside the
    // detail panel's overlay — scrollNodeIntoView() centers the uncovered width, but
    // scrollTo() clamps at the content edge, so without this reserve a node near the
    // end simply can't be scrolled far enough and stays stuck behind the panel
    if(scrollEl && window.innerWidth>760){
      var panelEl = document.getElementById("panel");
      var panelW = panelEl ? panelEl.offsetWidth : 570;
      width += Math.max(0, scrollEl.clientWidth/2 + panelW/2 - MARGIN_R);
    }

    return {pos:pos, minY:minY, maxY:maxY, width:Math.max(width,minCanvasWidth), height:height, activeCats:activeCats, laneTop:laneTop, rowCountByCat:rowCountByCat, yearToX:scale.yearToX, ticks:scale.ticks};
  }

  function fmtYear(y){
    y = Math.round(y);
    return y<0 ? ("BC "+(-y)) : (""+y);
  }
  function ageAtDeath(p){
    if(p.deathYear==null) return null;
    var age = p.deathYear - p.sortYear;
    if(p.birthMonth!=null && p.deathMonth!=null){
      var earlier = p.deathMonth < p.birthMonth || (p.deathMonth===p.birthMonth && p.birthDay!=null && p.deathDay!=null && p.deathDay<p.birthDay);
      if(earlier) age -= 1;
    }
    return age;
  }
  function yearsLabel(p){
    var age = ageAtDeath(p);
    return fmtYear(p.sortYear) + (age!=null ? ("("+age+")") : "");
  }
  function panelYearsLabel(p){
    var age = ageAtDeath(p);
    if(age==null) return fmtYear(p.sortYear);
    return fmtYear(p.sortYear)+"-"+fmtYear(p.deathYear)+" ("+age+")";
  }
  function parseDateInput(str){
    str = (str||"").trim();
    if(!str) return null;
    var neg = false;
    if(str[0]==="-"){ neg=true; str=str.slice(1); }
    var parts = str.split(".").map(function(s){ return s.trim(); }).filter(function(s){ return s!==""; });
    if(!parts.length) return null;
    var y = parseInt(parts[0],10);
    if(isNaN(y)) return null;
    if(neg) y = -y;
    var m = parts.length>1 ? parseInt(parts[1],10) : null;
    var d = parts.length>2 ? parseInt(parts[2],10) : null;
    if(m!=null && isNaN(m)) m=null;
    if(d!=null && isNaN(d)) d=null;
    return {y:y, m:m, d:d};
  }
  function formatDateInput(y,m,d){
    if(y==null || isNaN(y)) return "";
    var s = ""+y;
    if(m!=null){ s += "."+m; if(d!=null) s += "."+d; }
    return s;
  }
  // "1800-1850" / "-470-1850" / "1800" (death omitted) -> {birth, death}; a leading "-" on
  // the whole string marks a BC birth year and is not treated as the birth/death separator.
  function parseYearRange(str){
    str = (str||"").trim();
    if(!str) return {birth:null, death:null};
    var idx = -1;
    for(var i=1;i<str.length;i++){ if(str[i]==="-"){ idx=i; break; } }
    var birthStr = idx===-1 ? str : str.slice(0,idx);
    var deathStr = idx===-1 ? "" : str.slice(idx+1);
    return {birth: parseDateInput(birthStr), death: deathStr ? parseDateInput(deathStr) : null};
  }

  // ---------------- hover tooltip ----------------
  function showTooltip(p, evt){
    var tt=document.getElementById("nodeTooltip");
    var c = catOf(p.catId);
    var sub = p.subId ? findSub(p.catId, p.subId) : null;
    var meta = panelYearsLabel(p) + (c ? (" · "+c.name+(sub?(" · "+sub.name):"")) : "");
    tt.innerHTML =
      '<div class="tt-name">'+escapeHtml(p.fullName||p.name)+'</div>'+
      '<div class="tt-meta">'+escapeHtml(meta)+'</div>'+
      (p.bio ? '<div class="tt-bio">'+escapeHtml(p.bio)+'</div>' : "");
    tt.style.display="block";
    positionTooltip(evt);
  }
  function positionTooltip(evt){
    var tt=document.getElementById("nodeTooltip");
    var pad=16;
    var x=evt.clientX+pad, y=evt.clientY+pad;
    var rect=tt.getBoundingClientRect();
    if(x+rect.width > window.innerWidth-8) x = evt.clientX - rect.width - pad;
    if(y+rect.height > window.innerHeight-8) y = evt.clientY - rect.height - pad;
    tt.style.left=Math.max(8,x)+"px";
    tt.style.top=Math.max(8,y)+"px";
  }
  function hideTooltip(){
    document.getElementById("nodeTooltip").style.display="none";
  }

  // ---------------- svg render ----------------
  var svgNS = "http://www.w3.org/2000/svg";
  function el(tag,attrs){
    var e=document.createElementNS(svgNS,tag);
    for(var k in attrs) e.setAttribute(k,attrs[k]);
    return e;
  }

  var stage, laneCol, emptyHint;
  var nodeEls={}, edgeEls=[], connGroups={}, lifeBands={};
  var dragState=null, justDraggedId=null, cloudSyncing=false;
  function svgPoint(e){
    var pt = stage.createSVGPoint();
    pt.x=e.clientX; pt.y=e.clientY;
    var ctm = stage.getScreenCTM();
    if(!ctm) return {x:0,y:0};
    var p = pt.matrixTransform(ctm.inverse());
    return {x:p.x, y:p.y};
  }
  // chronological x-bounds: however freely a node is nudged left/right, it must never
  // cross a person born earlier (to its left) or later (to its right)
  function chronoXBounds(p, layout){
    // people who share the exact same birth year move together as one unit (see onUp
    // below), so they aren't a boundary against each other — only a strictly earlier or
    // later year can block the drag
    var prevX=null, nextX=null, prevY=null, nextY=null;
    STATE.people.forEach(function(q){
      if(q.id===p.id || q.sortYear===p.sortYear) return;
      var qpos=layout.pos[q.id];
      if(!qpos) return;
      if(q.sortYear<p.sortYear && (prevY===null || q.sortYear>prevY)){ prevY=q.sortYear; prevX=qpos.x; }
      if(q.sortYear>p.sortYear && (nextY===null || q.sortYear<nextY)){ nextY=q.sortYear; nextX=qpos.x; }
    });
    return {prevX:prevX, nextX:nextX};
  }

  function renderAll(){
    renderLegend();
    renderStage();
    renderPanel(currentId);
  }

  function renderLegend(){
    var legend = document.getElementById("legend");
    legend.innerHTML="";
    STATE.categories.forEach(function(c){
      var on = !activeCatIds || activeCatIds.indexOf(c.id)>-1;
      var b=document.createElement("button");
      b.className="chip"+(on?"":" off");
      b.setAttribute("aria-pressed", on?"true":"false");
      b.innerHTML='<span class="dot" style="background:'+c.color+'"></span>'+escapeHtml(c.name);
      b.addEventListener("click",function(id){ return function(){
        if(!activeCatIds) activeCatIds = STATE.categories.map(function(c){return c.id;});
        var idx = activeCatIds.indexOf(id);
        if(idx>-1) activeCatIds.splice(idx,1); else activeCatIds.push(id);
        renderLegend(); renderStage();
      };}(c.id));
      legend.appendChild(b);
    });
  }

  function renderStage(){
    var layout = computeLayout();
    stage.setAttribute("viewBox","0 0 "+layout.width+" "+layout.height);
    stage.style.width = layout.width+"px";
    stage.style.height = layout.height+"px";
    stage.innerHTML="";
    nodeEls={}; edgeEls=[];

    if(STATE.people.length){
      emptyHint.style.display = "none";
    } else {
      emptyHint.style.display = "flex";
      var hintP = emptyHint.querySelector("p");
      var hintBtn = document.getElementById("emptyAddBtn");
      if(cloudSyncing){
        if(hintP) hintP.innerHTML = "클라우드에서 기록을 불러오는 중입니다...<br>잠시만 기다려주세요.";
        if(hintBtn) hintBtn.style.display = "none";
      } else {
        if(hintP) hintP.innerHTML = "아직 추가된 인물이 없어요.<br>관심 있는 인물부터 하나씩 채워보세요.";
        if(hintBtn) hintBtn.style.display = "";
      }
    }

    // lane label column (offset down by YEAR_ROW_H to line up with the svg, which sits below the sticky year header)
    laneCol.style.height = (layout.height+YEAR_ROW_H)+"px";
    laneCol.innerHTML="";
    layout.activeCats.forEach(function(c){
      var bandH = layout.rowCountByCat[c.id]*SUBROW_H;
      var d=document.createElement("div");
      d.className="lane-label";
      d.style.top=(YEAR_ROW_H+layout.laneTop[c.id]+bandH/2-11)+"px";
      d.innerHTML='<span class="dot" style="background:'+c.color+'"></span>'+escapeHtml(c.name);
      laneCol.appendChild(d);
    });

    // sticky year header row
    var yearRow=document.getElementById("yearRow");
    yearRow.style.width = layout.width+"px";
    yearRow.innerHTML="";
    layout.ticks.forEach(function(tick, i){
      var t=document.createElement("div");
      t.className="year-tick";
      t.style.left=tick.x+"px";
      t.textContent=fmtYear(tick.year);
      var prevTick = i>0 ? layout.ticks[i-1] : null;
      var laterTicks = layout.ticks.slice(i+1); // ticks to the right ride along with the drag
      t.addEventListener("pointerdown", function(year,el,prev,startX,later){ return function(e){
        e.preventDefault();
        e.stopPropagation();
        var st = {startClientX:e.clientX, moved:false};
        function clamp(nx){
          if(prev) nx = Math.max(nx, prev.x+MIN_ANCHOR_GAP);
          return nx;
        }
        function onMove(ev){
          var dx = ev.clientX - st.startClientX;
          if(Math.abs(dx)>3) st.moved=true;
          if(st.moved) el.style.left = clamp(startX+dx)+"px";
        }
        function onUp(ev){
          document.removeEventListener("pointermove", onMove);
          document.removeEventListener("pointerup", onUp);
          if(st.moved){
            var dx = ev.clientX - st.startClientX;
            var newX = clamp(startX+dx);
            var appliedDx = newX - startX;
            STATE.timeAnchors[String(year)] = newX;
            later.forEach(function(lt){
              // only ticks already pinned by a manual drag need to be carried along —
              // auto-placed ticks already cascade from the previous tick's x in buildYearToX
              if(STATE.timeAnchors[String(lt.year)]!=null){
                STATE.timeAnchors[String(lt.year)] += appliedDx;
              }
            });
            if(appliedDx){
              // hand-placed people hold pixel positions, so move them with the mark: born from
              // this year on → shift along; born between the previous mark and this one →
              // stretch/squeeze in proportion, exactly like the auto-placed people there
              if(prev && prev.fixed) STATE.timeAnchors[String(prev.year)] = prev.x;
              var ratio = prev && startX>prev.x ? (newX-prev.x)/(startX-prev.x) : 1;
              STATE.people.forEach(function(q){
                if(q.manualX==null) return;
                var x = layout.pos[q.id] ? layout.pos[q.id].x : q.manualX;
                if(!prev || q.sortYear>=year) q.manualX = x+appliedDx;
                else if(q.sortYear>prev.year) q.manualX = prev.x+(x-prev.x)*ratio;
              });
            }
            commit();
          }
        }
        document.addEventListener("pointermove", onMove);
        document.addEventListener("pointerup", onUp);
      }; }(tick.year, t, prevTick, tick.x, laterTicks));
      yearRow.appendChild(t);
    });

    // bg stars
    var bg=el("g",{"aria-hidden":"true"});
    var starCount = Math.max(60, Math.round(layout.width/16));
    for(var i=0;i<starCount;i++){
      var sx=Math.random()*layout.width, sy=Math.random()*layout.height, sr=Math.random()*1.1+0.3;
      bg.appendChild(el("circle",{class:"bg-star",cx:sx,cy:sy,r:sr,opacity:(Math.random()*0.5+0.12).toFixed(2)}));
    }
    stage.appendChild(bg);

    // century gridlines (labels render in the sticky, draggable #yearRow header instead)
    var gl=el("g",{"aria-hidden":"true"});
    layout.ticks.forEach(function(tick){
      var xg = tick.x;
      if(xg<MARGIN_L-5 || xg>layout.width-10) return;
      gl.appendChild(el("line",{x1:xg,y1:0,x2:xg,y2:layout.height-MARGIN_BOTTOM+6,class:"grid-line"}));
    });
    stage.appendChild(gl);

    // lane band dividers
    var laneDiv=el("g",{"aria-hidden":"true"});
    layout.activeCats.forEach(function(c,i){
      if(i===0) return;
      var y=layout.laneTop[c.id]-LANE_PAD/2;
      laneDiv.appendChild(el("line",{x1:MARGIN_L-20,y1:y,x2:layout.width-MARGIN_R+20,y2:y,class:"lane-divider"}));
    });
    stage.appendChild(laneDiv);

    // lifespan band — hidden until a person is selected (see highlightSelection), then
    // spans their birth-death years across the full height so contemporaries stand out
    var lifeBandLayer=el("g",{"aria-hidden":"true"});
    lifeBands={};
    STATE.people.forEach(function(p){
      var pos = layout.pos[p.id];
      if(!pos) return;
      // anchor the band to where the node actually renders (pos.x honors a manual drag),
      // not the raw chronological x — otherwise a manually-dragged node and its own
      // lifespan band visibly disagree on where that person "is" on the timeline
      var shift = pos.x - layout.yearToX(p.sortYear);
      var x1 = pos.x;
      var x2 = p.deathYear!=null ? (layout.yearToX(p.deathYear)+shift) : (layout.width-MARGIN_R);
      if(x2<x1){ var tmp=x1; x1=x2; x2=tmp; }
      var band=el("rect",{class:"life-band", x:x1, y:0, width:Math.max(1,x2-x1), height:layout.height});
      lifeBandLayer.appendChild(band);
      lifeBands[p.id]=band;
    });
    stage.appendChild(lifeBandLayer);

    var defs=el("defs",{});
    var glow=el("filter",{id:"starglow",x:"-60%",y:"-60%",width:"220%",height:"220%"});
    glow.innerHTML='<feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>';
    defs.appendChild(glow);
    stage.appendChild(defs);

    // edges
    var edgeLayer=el("g");
    STATE.relationships.forEach(function(r){
      var pa=personOf(r.a), pb=personOf(r.b);
      if(!pa||!pb) return;
      var posA=layout.pos[pa.id], posB=layout.pos[pb.id];
      if(!posA||!posB) return;
      var ddx=posB.x-posA.x, ddy=posB.y-posA.y;
      var dlen=Math.sqrt(ddx*ddx+ddy*ddy)||1;
      var ux=ddx/dlen, uy=ddy/dlen;
      var trimA=nodeClearance(pa, ux, uy), trimB=nodeClearance(pb, ux, uy);
      if(trimA+trimB >= dlen-4) return; // stars nearly touching: no room for a line
      var startX=posA.x+ux*trimA, startY=posA.y+uy*trimA;
      var endX=posB.x-ux*trimB, endY=posB.y-uy*trimB;
      var attrs={class:"edge", d:"M"+startX+","+startY+" L"+endX+","+endY, "stroke-linecap":"round", "stroke-dasharray":"1 3.4"};
      var line=el("path",attrs);
      line.dataset.a=pa.id; line.dataset.b=pb.id; line.dataset.rid=r.id;
      edgeLayer.appendChild(line);
      edgeEls.push(line);
    });
    stage.appendChild(edgeLayer);

    // nodes
    var nodeLayer=el("g");
    STATE.people.forEach(function(p){
      var pos = layout.pos[p.id];
      if(!pos) return;
      var c = catOf(p.catId);
      var color = personColor(p);
      var g=el("g",{class:"node", tabindex:"0", role:"button", "aria-label":p.name+", "+yearsLabel(p)+(c?(", "+c.name):""), "data-id":p.id});
      g.appendChild(el("circle",{class:"ring", cx:pos.x, cy:pos.y, r:11, fill:"none", stroke:"transparent"}));
      var labelW = labelHalfWidth(p)*2+10;
      g.appendChild(el("rect",{class:"label-bg", x:pos.x-labelW/2, y:pos.y-37, width:labelW, height:29, rx:5}));
      var flag = flagEmoji(p.nationality);
      if(flag){
        var flagEl=el("text",{class:"flag", x:pos.x, y:pos.y, "text-anchor":"middle", "dominant-baseline":"central", filter:"url(#starglow)", style:"fill:"+color+";"});
        flagEl.textContent = flag;
        g.appendChild(flagEl);
      } else {
        g.appendChild(el("circle",{class:"core", cx:pos.x, cy:pos.y, r:5.5, fill:color, filter:"url(#starglow)"}));
      }
      var name=el("text",{x:pos.x, y:pos.y-24, "text-anchor":"middle"});
      name.textContent = p.name;
      g.appendChild(name);
      var yrs=el("text",{class:"years", x:pos.x, y:pos.y-12, "text-anchor":"middle"});
      yrs.textContent = yearsLabel(p);
      g.appendChild(yrs);
      g.addEventListener("click", function(id){ return function(e){
        e.stopPropagation();
        if(justDraggedId===id){ justDraggedId=null; return; }
        selectNode(id);
      }; }(p.id));
      g.addEventListener("keydown", function(id){ return function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); selectNode(id);} }; }(p.id));
      g.addEventListener("mouseenter", function(pp){ return function(e){ if(!dragState) showTooltip(pp,e); }; }(p));
      g.addEventListener("mousemove", function(e){ if(!dragState) positionTooltip(e); });
      g.addEventListener("mouseleave", hideTooltip);
      g.addEventListener("pointerdown", function(pp,gg,startPos,catLaneTop,xBounds){ return function(e){
        if(e.button!=null && e.button!==0) return;
        e.preventDefault();
        e.stopPropagation();
        hideTooltip();
        dragState = gg; // marks "a drag is in progress on this element" for the tooltip/click guards
        var start = svgPoint(e);
        var st = {moved:false};
        function onMove(ev){
          var cur = svgPoint(ev);
          var dx = cur.x-start.x, dy = cur.y-start.y;
          if(Math.abs(dx)>3 || Math.abs(dy)>3) st.moved=true;
          if(st.moved) gg.setAttribute("transform","translate("+dx+","+dy+")");
        }
        function onUp(ev){
          document.removeEventListener("pointermove", onMove);
          document.removeEventListener("pointerup", onUp);
          dragState = null;
          if(st.moved){
            var cur = svgPoint(ev);
            var dx = cur.x-start.x, dy = cur.y-start.y;
            var finalY = startPos.y + dy;
            pp.manualRow = Math.max(0, Math.round((finalY - catLaneTop - SUBROW_H/2)/SUBROW_H));
            var finalX = startPos.x + dx;
            var PAD = 14;
            if(xBounds.prevX!=null) finalX = Math.max(finalX, xBounds.prevX+PAD);
            var appliedDx = finalX - startPos.x;
            STATE.people.forEach(function(q){ if(q.sortYear===pp.sortYear) q.manualX = finalX; });
            // later-born people ride along by the same delta the drag actually applied —
            // a flat translation, not a collision squeeze, so a big drag doesn't collapse
            // everyone born after pp into a tight cluster right next to it (that bug is what
            // made Machiavelli end up parked two centuries off from his real timeline spot)
            if(appliedDx){
              STATE.people.forEach(function(q){
                if(q.sortYear>pp.sortYear && layout.pos[q.id]){
                  q.manualX = layout.pos[q.id].x + appliedDx;
                }
              });
              // the year marks after this person ride along too
              layout.ticks.forEach(function(t){
                if(t.year>pp.sortYear) STATE.timeAnchors[String(t.year)] = t.x + appliedDx;
              });
            }
            gg.removeAttribute("transform");
            justDraggedId = pp.id;
            setTimeout(function(){ justDraggedId=null; }, 300);
            commit();
          }
        }
        document.addEventListener("pointermove", onMove);
        document.addEventListener("pointerup", onUp);
      }; }(p, g, pos, layout.laneTop[p.catId], chronoXBounds(p, layout)));
      nodeLayer.appendChild(g);
      nodeEls[p.id]=g;
    });
    stage.appendChild(nodeLayer);

    // connection stars — hidden until their parent person is selected (see highlightSelection).
    // They ignore the timeline x-axis and fan out radially around the person instead:
    // earlier-born 인연 on the left, later-born on the right, both in chronological order
    // left→right along an arc over the person's head, so nothing piles onto a near-same-year star.
    var connEdgeLayer=el("g",{class:"conn-layer"});
    var connLayer=el("g",{class:"conn-layer"});
    connGroups={};
    STATE.people.forEach(function(p){
      if(!p.connections || !p.connections.length) return;
      var pos = layout.pos[p.id];
      if(!pos) return;
      var placed = connRadialPositions(p, pos, layout);
      if(!placed.length) return;
      var eg=el("g",{class:"conn-group"});
      var g=el("g",{class:"conn-group"});
      placed.forEach(function(pl){
        var conn=pl.conn, cx=pl.x, cy=pl.y;
        var ddx=cx-pos.x, ddy=cy-pos.y;
        var dlen=Math.sqrt(ddx*ddx+ddy*ddy)||1;
        var NODE_R=8, trimP=nodeClearance(p, ddx/dlen, ddy/dlen);
        var startX=pos.x+ddx/dlen*trimP, startY=pos.y+ddy/dlen*trimP;
        var endX=cx-ddx/dlen*NODE_R, endY=cy-ddy/dlen*NODE_R;
        // edges sit beneath the node layer so they never strike through the selected person's name
        eg.appendChild(el("path",{class:"conn-edge", d:"M"+startX+","+startY+" L"+endX+","+endY, "stroke-linecap":"round"}));
        var ng=el("g",{class:"conn-node"});
        var connLabelText = conn.relation || conn.name;
        var connYearsText = yearsLabel(conn);
        var connLabelW = pl.w;
        ng.appendChild(el("rect",{class:"conn-label-bg", x:cx-connLabelW/2, y:cy-37, width:connLabelW, height:29, rx:5}));
        ng.appendChild(el("circle",{class:"conn-core", cx:cx, cy:cy, r:4.5}));
        var label=el("text",{class:"conn-label", x:cx, y:cy-24});
        label.textContent = connLabelText;
        ng.appendChild(label);
        var yrsLine=el("text",{class:"conn-years", x:cx, y:cy-12});
        yrsLine.textContent = connYearsText;
        ng.appendChild(yrsLine);
        var rangeLabel = fmtYear(conn.sortYear)+(conn.deathYear!=null?("-"+fmtYear(conn.deathYear)):"");
        var titleText = conn.note ? (rangeLabel+" · "+conn.note) : rangeLabel;
        var titleEl=el("title",{});
        titleEl.textContent = titleText;
        ng.appendChild(titleEl);
        g.appendChild(ng);
      });
      connEdgeLayer.appendChild(eg);
      connLayer.appendChild(g);
      connGroups[p.id]=[eg,g];
    });
    stage.insertBefore(connEdgeLayer, nodeLayer);
    stage.appendChild(connLayer);

    if(currentId){
      if(nodeEls[currentId]) highlightSelection(currentId);
      else clearSelection();
    }
    applySearchHighlight();
  }

  // ---------------- search highlight on the map ----------------
  // While the search box has text, every matching star gets a pulsing gold ring and a bold
  // label, everything else dims, and the suggestion under the cursor is marked strongest.
  var searchHitIds = [], searchActiveId = null;
  function setSearchHighlight(ids, activeId, scroll){
    searchHitIds = ids||[]; searchActiveId = activeId||null;
    applySearchHighlight();
    if(scroll && searchActiveId && nodeEls[searchActiveId]){
      var g = nodeEls[searchActiveId], wrap = document.getElementById("stageScroll");
      var r = g.getBoundingClientRect(), w = wrap.getBoundingClientRect();
      var off = r.right < w.left+40 || r.left > w.right-40 || r.bottom < w.top+40 || r.top > w.bottom-40;
      if(off && g.scrollIntoView) g.scrollIntoView({behavior:"smooth", block:"center", inline:"center"});
    }
  }
  function applySearchHighlight(){
    if(!stage) return;
    var on = searchHitIds.length>0, hit = {};
    searchHitIds.forEach(function(id){ hit[id]=true; });
    stage.classList.toggle("search-on", on);
    Object.keys(nodeEls).forEach(function(nid){
      nodeEls[nid].classList.toggle("search-hit", !!hit[nid]);
      nodeEls[nid].classList.toggle("search-active", on && nid===searchActiveId);
      if(hit[nid]) nodeEls[nid].parentNode.appendChild(nodeEls[nid]); // draw hits above neighbours
    });
  }

  // Lays out a person's 인연 on arcs around them. Earlier-born connections take the left arc,
  // same-or-later ones the right arc; on each side years run left→right, climbing from the
  // horizontal toward the top (or toward the bottom when the person sits near the top edge).
  // Crowded sides alternate between an inner and an outer ring and the radius grows with the
  // count so labels keep their own vertical room.
  function connRadialPositions(p, pos, layout){
    var list = p.connections.filter(function(c){ return c.sortYear!=null; }).map(function(c, i){
      var t = c.relation || c.name;
      measureCtx.font = "500 12px "+NODE_LABEL_FONT;
      var nw = measureCtx.measureText(t).width;
      measureCtx.font = "400 10px "+NODE_LABEL_FONT;
      var yw = measureCtx.measureText(yearsLabel(c)).width;
      return {conn:c, i:i, w:Math.max(nw, yw)+10};
    });
    var before = list.filter(function(o){ return o.conn.sortYear < p.sortYear; });
    var after = list.filter(function(o){ return o.conn.sortYear >= p.sortYear; });
    function byYear(a,b){ return (a.conn.sortYear-b.conn.sortYear) || (a.i-b.i); }
    before.sort(byYear); after.sort(byYear);
    var LABEL_H = 44, BASE_R = 130, RING_GAP = 70, ARC = 70*Math.PI/180;
    var maxW = list.reduce(function(m,o){ return Math.max(m,o.w); }, 0);
    var baseR = Math.max(BASE_R, labelHalfWidth(p) + maxW/2 + 24);
    function radiusFor(n){
      if(n<=1) return baseR;
      var rings = n>4 ? 2 : 1;
      var perRing = Math.ceil(n/rings);
      return Math.max(baseR, LABEL_H*(perRing-1)/ARC);
    }
    // flip the fan below the person when an upward fan would run off the top of the map
    var upNeeded = Math.max(radiusFor(before.length), radiusFor(after.length)) + RING_GAP + 40;
    var dir = (pos.y - upNeeded < 0) ? 1 : -1;
    var out = [];
    function place(side, items){
      var n = items.length; if(!n) return;
      var R = radiusFor(n), twoRings = n>4;
      items.forEach(function(o, k){
        // k=0 is the earliest. Left side: the earliest sits farthest left on the horizontal and
        // later ones climb toward the top, closer in. Right side mirrors it: just-after near
        // the top, the latest farthest right on the horizontal.
        var f = n===1 ? 0 : (side<0 ? k/(n-1) : (n-1-k)/(n-1));
        var ang = f*ARC;
        var r = R + (twoRings && (k%2) ? RING_GAP : 0);
        var x = pos.x + side*r*Math.cos(ang);
        var y = pos.y + dir*r*Math.sin(ang);
        y = Math.max(44, Math.min(layout.height-12, y));
        x = Math.max(o.w/2+4, Math.min(layout.width-o.w/2-4, x));
        out.push({conn:o.conn, x:x, y:y, w:o.w});
      });
    }
    place(-1, before);
    place(1, after);
    return out;
  }

  function highlightSelection(id){
    stage.classList.add("selected-fade");
    var relatedIds={}; relatedIds[id]=true;
    edgeEls.forEach(function(l){
      var match = l.dataset.a===id || l.dataset.b===id;
      l.classList.toggle("active-edge", match);
      if(match){ relatedIds[l.dataset.a]=true; relatedIds[l.dataset.b]=true; }
    });
    var selP = personOf(id);
    var selStart = selP ? selP.sortYear : null;
    var selEnd = selP ? (selP.deathYear!=null ? selP.deathYear : Infinity) : null;
    Object.keys(nodeEls).forEach(function(nid){
      var isActive = !!relatedIds[nid];
      nodeEls[nid].classList.toggle("active-node", isActive);
      var contemporary = false;
      if(!isActive && selStart!=null){
        var np = personOf(nid);
        if(np){
          var npEnd = np.deathYear!=null ? np.deathYear : Infinity;
          contemporary = np.sortYear<=selEnd && npEnd>=selStart;
        }
      }
      nodeEls[nid].classList.toggle("contemporary-node", contemporary);
    });
    Object.keys(connGroups).forEach(function(pid){
      connGroups[pid].forEach(function(g){ g.classList.toggle("conn-visible", pid===id); });
    });
    Object.keys(lifeBands).forEach(function(pid){
      lifeBands[pid].classList.toggle("life-band-visible", pid===id);
    });
  }

  function clearSelection(){
    currentId=null;
    editingNoteId=null;
    stage.classList.remove("selected-fade");
    Object.keys(nodeEls).forEach(function(nid){ nodeEls[nid].classList.remove("active-node"); nodeEls[nid].classList.remove("contemporary-node"); });
    edgeEls.forEach(function(l){ l.classList.remove("active-edge"); });
    Object.keys(connGroups).forEach(function(pid){ connGroups[pid].forEach(function(g){ g.classList.remove("conn-visible"); }); });
    Object.keys(lifeBands).forEach(function(pid){ lifeBands[pid].classList.remove("life-band-visible"); });
    var panel=document.getElementById("panel");
    panel.classList.remove("open"); panel.setAttribute("aria-hidden","true");
  }

  function selectNode(id){
    hideTooltip();
    if(currentId!==id) editingNoteId=null;
    currentId=id;
    highlightSelection(id);
    renderPanel(id);
    var panel=document.getElementById("panel");
    panel.classList.add("open"); panel.setAttribute("aria-hidden","false");
    scrollNodeIntoView(id);
  }

  function nudgeRow(delta){
    if(!currentId) return;
    var p = personOf(currentId);
    if(!p) return;
    var base;
    if(p.manualRow!=null){
      base = p.manualRow;
    } else {
      var layout = computeLayout();
      var pos = layout.pos[p.id];
      if(!pos) return;
      var laneTop = layout.laneTop[p.catId];
      base = (pos.y - laneTop - SUBROW_H/2)/SUBROW_H;
    }
    p.manualRow = Math.max(0, base + delta);
    commit();
  }
  function initRowNudge(){
    document.addEventListener("keydown", function(e){
      if(e.key!=="ArrowUp" && e.key!=="ArrowDown") return;
      if(!currentId) return;
      var tag = (e.target && e.target.tagName || "").toLowerCase();
      if(tag==="input" || tag==="textarea" || tag==="select" || (e.target && e.target.isContentEditable)) return;
      e.preventDefault();
      nudgeRow(e.key==="ArrowUp" ? -0.25 : 0.25);
    });
  }

  function scrollNodeIntoView(id){
    var layout = computeLayout();
    var pos = layout.pos[id];
    if(!pos) return;
    var wrap = document.getElementById("stageScroll");

    // the detail panel is a fixed right-side overlay (on narrow screens — see the
    // @media(max-width:760px) rule — it's a bottom sheet instead, which doesn't eat
    // into horizontal space) — center within whatever width is left uncovered, so the
    // selected star itself always lands in the middle of the visible map, never under
    // the panel. Uses offsetWidth (layout size, ignores the open/close transform) rather
    // than getBoundingClientRect, since this runs right as the panel starts animating open.
    var visibleWidth = wrap.clientWidth;
    var panel = document.getElementById("panel");
    if(panel && window.innerWidth>760){
      visibleWidth = Math.max(100, wrap.clientWidth - panel.offsetWidth);
    }

    var target = pos.x - visibleWidth/2;
    // vertical too — categories stack into several lanes, so a person in a lower lane
    // (e.g. 역사) can sit below the fold on first load and never get scrolled to without this
    var targetTop = pos.y - wrap.clientHeight/2;
    wrap.scrollTo({left:Math.max(0,target), top:Math.max(0,targetTop), behavior:"smooth"});
  }

  function escapeHtml(s){
    return (s||"").replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; });
  }
  // escapes first, then wraps bare URLs in an <a> — safe because the regex runs on the
  // already-escaped text, so a quote/ampersand inside a URL is already an entity and can't
  // break out of the href attribute
  function linkifyText(s){
    return escapeHtml(s).replace(/(https?:\/\/[^\s<]+)/g, function(url){
      var trail="", m=url.match(/([),.!?'"]+)$/);
      if(m){ trail=m[1]; url=url.slice(0,-trail.length); }
      return '<a href="'+url+'" target="_blank" rel="noopener" class="bio-link">'+url+'</a>'+trail;
    });
  }

  // ---------------- detail panel ----------------
  function renderPanel(id){
    var body=document.getElementById("panelBody");
    if(!id){ body.innerHTML=""; return; }
    var p=personOf(id);
    if(!p){ clearSelection(); return; }
    var c=catOf(p.catId);
    var color=personColor(p);
    var relLines = STATE.relationships.filter(function(r){ return r.a===id || r.b===id; });

    var html="";
    html+='<button class="panel-close" id="panelClose" aria-label="닫기">✕</button>';
    var sub = p.subId ? findSub(p.catId, p.subId) : null;
    html+='<span class="badge"><span class="dot" style="background:'+color+'"></span>'+escapeHtml(c?c.name:"")+(sub?(' · '+escapeHtml(sub.name)):'')+'</span>';
    html+='<div class="panel-actions"><button class="mini-btn" id="editPersonBtn">수정</button><button class="mini-btn danger" id="deletePersonBtn">삭제</button></div>';
    html+='<h2>'+escapeHtml(p.fullName||p.name)+' <span class="update-count" title="수정 횟수">('+(p.updateCount||0)+')</span></h2>';
    html+='<div class="years">'+escapeHtml(panelYearsLabel(p))+(p.nationality?(' · '+escapeHtml(p.nationality)):'')+
      ((p.manualRow!=null||p.manualX!=null) ? ' <button type="button" class="mini-btn" id="resetRowBtn" title="자동 배치로 되돌리기">위치 초기화</button>' : '')+
      '</div>';
    if(p.connections && p.connections.length){
      var connHtml = p.connections.map(function(cn){
        var yrs = cn.sortYear!=null ? (fmtYear(cn.sortYear)+(cn.deathYear!=null?("-"+fmtYear(cn.deathYear)):"")) : "";
        var line = (cn.relation ? escapeHtml(cn.relation)+" · " : "")+escapeHtml(cn.name);
        if(yrs) line += " "+yrs;
        if(cn.note) line += " · "+escapeHtml(cn.note);
        return line;
      }).join("<br>");
      html+='<div class="years">'+connHtml+'</div>';
    }
    var bioContent = p.bioHtml ? sanitizeRichHtml(p.bioHtml) : escapeHtml(p.bio||"").replace(/\n/g,"<br>");
    var ytUrls = extractYouTubeUrls(p.bio||"");
    html+='<div class="bio">'+linkifyHtml(bioContent, ytUrls)+'</div>';
    if(ytUrls.length) html+='<div class="yt-cards" id="ytCards"></div>';

    html+='<h3>관계 · '+relLines.length+'</h3>';
    html+='<ul class="rel-list">';
    relLines.forEach(function(r){
      var otherId = r.a===id ? r.b : r.a;
      var other = personOf(otherId);
      if(!other) return;
      html+='<li class="rel-item" data-jump="'+other.id+'">'+
        '<span class="dot" style="background:'+personColor(other)+'"></span>'+
        '<span class="rel-name">'+escapeHtml(other.name)+'</span>'+
        '<button class="rel-del" data-rid="'+r.id+'" aria-label="관계 삭제">✕</button>'+
      '</li>';
    });
    html+='</ul>';
    if(!relLines.length) html+='<div class="note-empty">아직 연결된 관계가 없습니다.</div>';

    var otherPeople = STATE.people.filter(function(x){ return x.id!==id; });
    function relLabel(x){ return x.name+" ("+fmtYear(x.sortYear)+")"; }
    html+='<div class="rel-add">';
    html+='<input type="text" id="relTarget" list="relTargetList" placeholder="'+(otherPeople.length?"인물 검색":"추가할 인물이 없습니다")+'"'+(otherPeople.length?"":" disabled")+'>';
    html+='<datalist id="relTargetList">'+otherPeople.map(function(x){ return '<option value="'+escapeHtml(relLabel(x))+'">'; }).join("")+'</datalist>';
    html+='<button class="mini-btn" id="relAddBtn"'+(otherPeople.length?"":" disabled")+'>+ 연결</button>';
    html+='</div>';

    html+='<h3>나의 노트</h3>';
    html+='<div class="notes">';
    (p.notes||[]).slice().reverse().forEach(function(n){
      if(editingNoteId===n.id){
        html+='<div class="note-card">'+
          '<textarea class="note-edit-input" id="noteEdit_'+n.id+'" rows="3">'+escapeHtml(n.text)+'</textarea>'+
          '<div class="note-edit-actions">'+
            '<button type="button" class="mini-btn" data-cancel-note="'+n.id+'">취소</button>'+
            '<button type="button" class="mini-btn primary" data-save-note="'+n.id+'">저장</button>'+
          '</div>'+
        '</div>';
      } else {
        html+='<div class="note-card"><div class="note-date">'+escapeHtml(n.date)+
          '<span class="note-actions">'+
            '<button class="note-edit" data-nid="'+n.id+'" aria-label="노트 수정">✎</button>'+
            '<button class="note-del" data-nid="'+n.id+'" aria-label="노트 삭제">✕</button>'+
          '</span></div><div class="note-text">'+linkifyText(n.text)+'</div></div>';
      }
    });
    html+='</div>';
    if(!(p.notes&&p.notes.length)) html+='<div class="note-empty">아직 기록한 노트가 없습니다.</div>';

    html+='<div class="note-add">';
    html+='<textarea id="noteText" rows="2" placeholder="오늘 배운 점, 느낀 점을 적어보세요"></textarea>';
    html+='<button class="mini-btn primary" id="noteAddBtn">+ 노트 추가</button>';
    html+='</div>';

    body.innerHTML=html;
    if(ytUrls.length) renderYouTubeCards(id, ytUrls);

    document.getElementById("panelClose").addEventListener("click",function(e){ e.stopPropagation(); clearSelection(); });
    document.getElementById("editPersonBtn").addEventListener("click",function(){ openPersonModal(p.id); });
    var resetRowBtn=document.getElementById("resetRowBtn");
    if(resetRowBtn) resetRowBtn.addEventListener("click",function(){ p.manualRow=null; p.manualX=null; commit(); });
    document.getElementById("deletePersonBtn").addEventListener("click",function(){
      if(!confirm(p.name+"을(를) 삭제할까요? 연결된 관계도 함께 삭제됩니다.")) return;
      STATE.people = STATE.people.filter(function(x){ return x.id!==p.id; });
      STATE.relationships = STATE.relationships.filter(function(r){ return r.a!==p.id && r.b!==p.id; });
      clearSelection();
      commit();
    });
    body.querySelectorAll(".rel-item").forEach(function(item){
      item.addEventListener("click",function(e){
        if(e.target.closest(".rel-del")) return;
        selectNode(item.getAttribute("data-jump"));
      });
    });
    body.querySelectorAll(".rel-del").forEach(function(btn){
      btn.addEventListener("click",function(e){
        e.stopPropagation();
        var rid=btn.getAttribute("data-rid");
        STATE.relationships = STATE.relationships.filter(function(r){ return r.id!==rid; });
        commit();
      });
    });
    var relAddBtn=document.getElementById("relAddBtn");
    if(relAddBtn) relAddBtn.addEventListener("click",function(){
      var typed=document.getElementById("relTarget").value.trim();
      var target = otherPeople.filter(function(x){ return relLabel(x)===typed; })[0];
      if(!target){ alert("목록에서 인물을 선택해주세요."); return; }
      var exists = STATE.relationships.some(function(r){ return (r.a===id&&r.b===target.id)||(r.a===target.id&&r.b===id); });
      if(exists){ alert("이미 연결된 관계가 있어요."); return; }
      STATE.relationships.push({id:uid("rel"), a:id, b:target.id});
      commit();
    });
    body.querySelectorAll(".note-del").forEach(function(btn){
      btn.addEventListener("click",function(e){
        e.stopPropagation();
        var nid=btn.getAttribute("data-nid");
        p.notes = (p.notes||[]).filter(function(n){ return n.id!==nid; });
        commit();
      });
    });
    body.querySelectorAll(".note-edit").forEach(function(btn){
      btn.addEventListener("click",function(e){
        e.stopPropagation();
        editingNoteId = btn.getAttribute("data-nid");
        renderPanel(id);
      });
    });
    body.querySelectorAll("[data-cancel-note]").forEach(function(btn){
      btn.addEventListener("click",function(e){
        e.stopPropagation();
        editingNoteId = null;
        renderPanel(id);
      });
    });
    body.querySelectorAll("[data-save-note]").forEach(function(btn){
      btn.addEventListener("click",function(e){
        e.stopPropagation();
        var nid = btn.getAttribute("data-save-note");
        var ta = document.getElementById("noteEdit_"+nid);
        var txt = ta.value.trim();
        if(!txt) return;
        var note = (p.notes||[]).filter(function(x){ return x.id===nid; })[0];
        if(note) note.text = txt;
        editingNoteId = null;
        commit();
      });
    });
    var noteAddBtn=document.getElementById("noteAddBtn");
    if(noteAddBtn) noteAddBtn.addEventListener("click",function(){
      var txt=document.getElementById("noteText").value.trim();
      if(!txt) return;
      var d=new Date();
      var dateStr=d.getFullYear()+"."+String(d.getMonth()+1).padStart(2,"0")+"."+String(d.getDate()).padStart(2,"0");
      p.notes = p.notes||[];
      p.notes.push({id:uid("note"), date:dateStr, text:txt});
      commit();
    });
  }

  // ---------------- rich text (bio) ----------------
  var RTE_ALLOWED_TAGS = ["b","strong","i","em","u","span","br","div"];
  function sanitizeRichHtml(html){
    var div = document.createElement("div");
    div.innerHTML = html;
    (function clean(node){
      Array.prototype.slice.call(node.childNodes).forEach(function(child){
        if(child.nodeType===1){
          var tag = child.tagName.toLowerCase();
          if(RTE_ALLOWED_TAGS.indexOf(tag)===-1){
            while(child.firstChild) child.parentNode.insertBefore(child.firstChild, child);
            child.parentNode.removeChild(child);
            return;
          }
          var styleColor = (tag==="span" && child.style) ? child.style.color : "";
          Array.prototype.slice.call(child.attributes||[]).forEach(function(attr){ child.removeAttribute(attr.name); });
          if(styleColor) child.style.color = styleColor;
          clean(child);
        } else if(child.nodeType!==3){
          child.parentNode.removeChild(child);
        }
      });
    })(div);
    return div.innerHTML;
  }
  // turns plain-text URLs inside already-sanitized bio HTML into real clickable links,
  // without touching anything that's already inside an <a> or re-processing twice
  function linkifyHtml(html, skipUrls){
    var URL_RE = /https?:\/\/[^\s<]+/g;
    var skipSet = {};
    (skipUrls||[]).forEach(function(u){ skipSet[u.replace(/[).,!?;:'"]+$/,"")] = true; });
    var div = document.createElement("div");
    div.innerHTML = html;
    (function walk(node){
      Array.prototype.slice.call(node.childNodes).forEach(function(child){
        if(child.nodeType===3){
          var text = child.nodeValue;
          URL_RE.lastIndex = 0;
          if(!URL_RE.test(text)) return;
          URL_RE.lastIndex = 0;
          var frag = document.createDocumentFragment();
          var lastIdx = 0, m;
          while((m = URL_RE.exec(text))){
            if(m.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
            var trail = "";
            var url = m[0].replace(/[).,!?;:'"]+$/, function(s){ trail = s; return ""; });
            lastIdx = m.index + m[0].length;
            if(skipSet[url]) continue;
            var a = document.createElement("a");
            a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer nofollow";
            a.className = "bio-link";
            a.textContent = url;
            frag.appendChild(a);
            if(trail) frag.appendChild(document.createTextNode(trail));
          }
          if(lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
          node.replaceChild(frag, child);
        } else if(child.nodeType===1 && child.tagName.toLowerCase()!=="a"){
          walk(child);
        }
      });
    })(div);
    return div.innerHTML;
  }
  function extractYouTubeUrls(text){
    var re = /https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?[^\s<]*v=[\w-]+[^\s<]*|youtu\.be\/[\w-]+[^\s<]*|youtube\.com\/embed\/[\w-]+[^\s<]*)/g;
    var seen = {}, out = [], m;
    while((m = re.exec(text))){ if(!seen[m[0]]){ seen[m[0]]=true; out.push(m[0]); } }
    return out;
  }
  function renderYouTubeCards(forId, urls){
    var container = document.getElementById("ytCards");
    if(!container || !urls.length) return;
    urls.forEach(function(url){
      var card = document.createElement("a");
      card.className = "yt-card";
      card.href = url; card.target = "_blank"; card.rel = "noopener noreferrer";
      card.innerHTML = '<div class="yt-thumb-ph"></div><div class="yt-info"><div class="yt-title">동영상 정보를 불러오는 중...</div></div>';
      container.appendChild(card);
      fetch("https://www.youtube.com/oembed?url="+encodeURIComponent(url)+"&format=json")
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(function(data){
          if(currentId!==forId) return;
          if(!data){ card.innerHTML='<div class="yt-thumb-ph"></div><div class="yt-info"><div class="yt-title">영상 정보를 불러오지 못했습니다</div></div>'; return; }
          card.innerHTML =
            '<img class="yt-thumb" src="'+data.thumbnail_url+'" alt="">'+
            '<div class="yt-info"><div class="yt-title">'+escapeHtml(data.title)+'</div>'+
            '<div class="yt-channel">▶ '+escapeHtml(data.author_name||"YouTube")+'</div></div>';
        })
        .catch(function(){
          if(currentId!==forId) return;
          card.innerHTML='<div class="yt-thumb-ph"></div><div class="yt-info"><div class="yt-title">영상 정보를 불러오지 못했습니다</div></div>';
        });
    });
  }
  function initRichToolbar(){
    document.querySelectorAll("#rteToolbar button").forEach(function(btn){
      btn.addEventListener("mousedown", function(e){ e.preventDefault(); });
      btn.addEventListener("click", function(){
        var cmd = btn.getAttribute("data-cmd");
        var color = btn.getAttribute("data-color");
        document.getElementById("pmBio").focus();
        try{
          if(color) document.execCommand("foreColor", false, color);
          else if(cmd) document.execCommand(cmd);
        }catch(e){}
      });
    });
  }

  // ---------------- person modal ----------------
  var editingId=null;
  function openPersonModal(id){
    editingId = id||null;
    var p = id ? personOf(id) : null;
    var modal=document.getElementById("personModal");
    document.getElementById("pmTitle").textContent = p ? "인물 수정" : "새 인물 추가";
    document.getElementById("pmName").value = p ? p.name : "";
    document.getElementById("pmFullName").value = p ? (p.fullName||"") : "";
    document.getElementById("pmYear").value = p ? formatDateInput(p.sortYear, p.birthMonth, p.birthDay) : "";
    document.getElementById("pmDeathYear").value = p ? formatDateInput(p.deathYear, p.deathMonth, p.deathDay) : "";
    document.getElementById("pmNationality").value = p ? (p.nationality||"") : "";
    renderConnRows(p ? p.connections : []);
    var bioEl=document.getElementById("pmBio");
    if(p){
      bioEl.innerHTML = p.bioHtml ? sanitizeRichHtml(p.bioHtml) : escapeHtml(p.bio||"").replace(/\n/g,"<br>");
    } else {
      bioEl.innerHTML = "";
    }
    var initCatId = p ? p.catId : (STATE.categories[0]&&STATE.categories[0].id);
    renderCatOptions(initCatId);
    document.getElementById("pmNewCat").value="";
    document.getElementById("pmNewCat").style.display="none";
    renderSubOptions(initCatId, p ? p.subId : null);
    document.getElementById("pmNewSub").value="";
    document.getElementById("pmNewSub").style.display="none";
    modal.classList.add("open");
    modal.setAttribute("aria-hidden","false");
    document.getElementById("pmName").focus();
  }
  function renderConnRows(connections){
    renderConnNameOptions();
    var wrap=document.getElementById("pmConnList");
    wrap.innerHTML="";
    (connections||[]).forEach(function(c){ addConnRow(c); });
  }
  // lets the 인연 name field suggest people already on the map (same datalist pattern as
  // the 관계 "인물 검색" field), so the same person doesn't get re-entered under a slightly
  // different spelling
  function renderConnNameOptions(){
    var dl=document.getElementById("connNameList");
    if(!dl) return;
    dl.innerHTML = STATE.people
      .filter(function(x){ return x.id!==editingId; })
      .map(function(x){ return '<option value="'+escapeHtml(x.name)+'">'+escapeHtml(yearsLabel(x))+'</option>'; })
      .join("");
  }
  function addConnRow(conn){
    var wrap=document.getElementById("pmConnList");
    var row=document.createElement("div");
    row.className="conn-row";
    row.innerHTML =
      '<input type="text" class="conn-relation" placeholder="호칭 (예: 아내)">'+
      '<input type="text" class="conn-name" placeholder="인연" list="connNameList" autocomplete="off">'+
      '<input type="text" class="conn-year" placeholder="출생-사망 (선택, 예: 1800-1850)">'+
      '<input type="text" class="conn-note" placeholder="비고">'+
      '<button type="button" class="conn-remove" aria-label="인연 삭제">✕</button>';
    row.querySelector(".conn-relation").value = conn ? (conn.relation||"") : "";
    var nameInput = row.querySelector(".conn-name");
    nameInput.value = conn ? (conn.name||"") : "";
    var yearVal = "";
    if(conn){
      var birthStr = formatDateInput(conn.sortYear, conn.birthMonth, conn.birthDay);
      var deathStr = formatDateInput(conn.deathYear, conn.deathMonth, conn.deathDay);
      yearVal = deathStr ? (birthStr+"-"+deathStr) : birthStr;
    }
    var yearInput = row.querySelector(".conn-year");
    yearInput.value = yearVal;
    row.querySelector(".conn-note").value = conn ? (conn.note||"") : "";
    row.querySelector(".conn-remove").addEventListener("click", function(){ row.remove(); });
    // picking an existing person from the datalist fills in their birth-death automatically
    nameInput.addEventListener("input", function(){
      var match = STATE.people.filter(function(x){ return x.id!==editingId && x.name===nameInput.value; })[0];
      if(!match) return;
      var birthStr = formatDateInput(match.sortYear, match.birthMonth, match.birthDay);
      var deathStr = formatDateInput(match.deathYear, match.deathMonth, match.deathDay);
      yearInput.value = deathStr ? (birthStr+"-"+deathStr) : birthStr;
    });
    wrap.appendChild(row);
  }
  function renderCatOptions(selectedId){
    var sel=document.getElementById("pmCat");
    sel.innerHTML = STATE.categories.map(function(c){ return '<option value="'+c.id+'"'+(c.id===selectedId?" selected":"")+'>'+escapeHtml(c.name)+'</option>'; }).join("") + '<option value="__new__">+ 새 분야 추가</option>';
  }
  function renderSubOptions(catId, selectedSubId){
    var sel=document.getElementById("pmSub");
    var c = catId==="__new__" ? null : catOf(catId);
    var subs = (c && c.subs) ? c.subs : [];
    sel.innerHTML = '<option value="">(없음)</option>' +
      subs.map(function(s){ return '<option value="'+s.id+'"'+(s.id===selectedSubId?" selected":"")+'>'+escapeHtml(s.name)+'</option>'; }).join("") +
      '<option value="__new__">+ 새 서브 카테고리 추가</option>';
  }
  function closePersonModal(){
    var modal=document.getElementById("personModal");
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden","true");
    editingId=null;
  }

  // the title bar doubles as a drag handle — pressing it switches the card from
  // flex-centered to a fixed position under the pointer, then follows it until release
  function initModalDrag(){
    var card = document.querySelector("#personModal .modal-card");
    var handle = document.getElementById("pmTitle");
    if(!card || !handle) return;
    handle.addEventListener("pointerdown", function(e){
      if(e.button!=null && e.button!==0) return;
      var rect = card.getBoundingClientRect();
      card.style.position = "fixed";
      card.style.margin = "0";
      card.style.left = rect.left+"px";
      card.style.top = rect.top+"px";
      var startX=e.clientX, startY=e.clientY, origLeft=rect.left, origTop=rect.top;
      var moved=false;
      function onMove(ev){
        var dx=ev.clientX-startX, dy=ev.clientY-startY;
        if(Math.abs(dx)>2 || Math.abs(dy)>2) moved=true;
        if(!moved) return;
        var nl = Math.max(-rect.width+120, Math.min(origLeft+dx, window.innerWidth-120));
        var nt = Math.max(0, Math.min(origTop+dy, window.innerHeight-40));
        card.style.left = nl+"px";
        card.style.top = nt+"px";
      }
      function onUp(){
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
      }
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
    });
  }
  function initModal(){
    initModalDrag();
    // Pressing Enter to confirm a Korean IME syllable can also trigger the form's
    // native "Enter submits" behavior before that last character is committed to
    // the field's value, silently dropping it. Block only that composing case.
    document.getElementById("pmForm").addEventListener("keydown",function(e){
      if(e.key==="Enter" && (e.isComposing || e.keyCode===229)) e.preventDefault();
    });
    document.getElementById("pmCat").addEventListener("change",function(){
      var newField=document.getElementById("pmNewCat");
      if(this.value==="__new__"){ newField.style.display="block"; newField.focus(); }
      else newField.style.display="none";
      renderSubOptions(this.value, null);
      document.getElementById("pmNewSub").value="";
      document.getElementById("pmNewSub").style.display="none";
    });
    document.getElementById("pmSub").addEventListener("change",function(){
      var newField=document.getElementById("pmNewSub");
      if(this.value==="__new__"){ newField.style.display="block"; newField.focus(); }
      else newField.style.display="none";
    });
    initRichToolbar();
    document.getElementById("pmConnAddBtn").addEventListener("click", function(){ addConnRow(null); });
    document.getElementById("pmCancel").addEventListener("click", closePersonModal);
    document.getElementById("pmClose").addEventListener("click", closePersonModal);
    document.getElementById("addPersonBtn").addEventListener("click", function(){ openPersonModal(null); });
    document.getElementById("pmForm").addEventListener("submit", function(e){
      e.preventDefault();
      var name=document.getElementById("pmName").value.trim();
      var fullName=document.getElementById("pmFullName").value.trim();
      var nationality=document.getElementById("pmNationality").value.trim();
      var birth = parseDateInput(document.getElementById("pmYear").value);
      var bioEl=document.getElementById("pmBio");
      var bioText=bioEl.textContent.trim();
      var bioHtml=bioText ? sanitizeRichHtml(bioEl.innerHTML.trim()) : "";
      var catSel=document.getElementById("pmCat").value;
      if(!name || !birth){ alert("이름과 출생년(예: 1960 또는 1960.3.5)은 필수예요."); return; }
      var deathRaw = document.getElementById("pmDeathYear").value.trim();
      var death = null;
      if(deathRaw!==""){
        death = parseDateInput(deathRaw);
        if(!death){ alert("사망년 형식이 올바르지 않아요 (예: 2010 또는 2010.1.14)."); return; }
      }
      var catId = catSel;
      if(catSel==="__new__"){
        var newName=document.getElementById("pmNewCat").value.trim();
        if(!newName){ alert("새 분야 이름을 입력해주세요."); return; }
        catId = ensureCategory(newName).id;
      }
      var subSel = document.getElementById("pmSub").value;
      var subId = null;
      if(subSel==="__new__"){
        var newSubName = document.getElementById("pmNewSub").value.trim();
        if(newSubName) subId = ensureSub(catId, newSubName).id;
      } else if(subSel!==""){
        subId = subSel;
      }
      var connections = [];
      document.querySelectorAll("#pmConnList .conn-row").forEach(function(row){
        var cname = row.querySelector(".conn-name").value.trim();
        if(!cname) return;
        var crelation = row.querySelector(".conn-relation").value.trim();
        var cnote = row.querySelector(".conn-note").value.trim();
        var cyearRaw = row.querySelector(".conn-year").value.trim();
        var range = parseYearRange(cyearRaw);
        connections.push({
          id:uid("conn"), name:cname, relation: crelation||null,
          sortYear: range.birth?range.birth.y:null, birthMonth: range.birth?range.birth.m:null, birthDay: range.birth?range.birth.d:null,
          deathYear: range.death?range.death.y:null, deathMonth: range.death?range.death.m:null, deathDay: range.death?range.death.d:null,
          note: cnote||null
        });
      });
      var fields = {
        name:name, fullName: fullName||null, nationality: nationality||null, connections:connections, bio:bioText, bioHtml:bioHtml, catId:catId, subId:subId,
        sortYear:birth.y, birthMonth:birth.m, birthDay:birth.d,
        deathYear: death?death.y:null, deathMonth: death?death.m:null, deathDay: death?death.d:null
      };
      if(editingId){
        var p=personOf(editingId);
        for(var k in fields) p[k]=fields[k];
        p.updateCount = (p.updateCount||0) + 1;
      } else {
        fields.id=uid("p"); fields.notes=[]; fields.updateCount=0;
        STATE.people.push(fields);
      }
      syncReciprocalConnections(editingId ? personOf(editingId) : fields);
      closePersonModal();
      commit();
    });
  }
  // when a 인연 entry's name matches another registered person, that person gets this one
  // added back as a 인연 too — one-directional additions only (never removes or overwrites
  // an existing reciprocal entry), and leaves the new entry's 호칭 blank since a relation
  // like "제자" doesn't mean the same thing read in reverse
  function syncReciprocalConnections(p){
    (p.connections||[]).forEach(function(c){
      if(!c.name || c.name===p.name) return;
      var target = STATE.people.filter(function(x){ return x.id!==p.id && x.name===c.name; })[0];
      if(!target) return;
      if(!target.connections) target.connections=[];
      var already = target.connections.some(function(tc){ return tc.name===p.name; });
      if(already) return;
      target.connections.push({
        id:uid("conn"), name:p.name, relation:null,
        sortYear:p.sortYear, birthMonth:p.birthMonth, birthDay:p.birthDay,
        deathYear:p.deathYear, deathMonth:p.deathMonth, deathDay:p.deathDay,
        note:null
      });
    });
  }

  // ---------------- category management ----------------
  function renderCatList(){
    var wrap=document.getElementById("catList");
    if(!STATE.categories.length){ wrap.innerHTML='<div class="cat-empty">등록된 분야가 없습니다.</div>'; return; }
    wrap.innerHTML = STATE.categories.map(function(c){
      var count = STATE.people.filter(function(p){ return p.catId===c.id; }).length;
      var subs = c.subs||[];
      var subHtml = subs.map(function(s){
        var scount = STATE.people.filter(function(p){ return p.catId===c.id && p.subId===s.id; }).length;
        return '<div class="sub-row" data-cat="'+c.id+'" data-sub="'+s.id+'">'+
          '<input type="color" class="sub-color-input" data-cat="'+c.id+'" data-sub="'+s.id+'" value="'+(s.color||c.color)+'" title="'+(s.color?"이 서브 카테고리만의 색":"기본은 분야 색을 그대로 씀")+'">'+
          '<input type="text" class="sub-name-input" value="'+escapeHtml(s.name)+'">'+
          '<span class="cat-count">'+scount+'명</span>'+
          (s.color?'<button type="button" class="mini-btn sub-color-reset" data-cat="'+c.id+'" data-sub="'+s.id+'" title="기본색으로">↺</button>':'')+
          '<button type="button" class="mini-btn danger sub-del" data-cat="'+c.id+'" data-sub="'+s.id+'"'+(scount>0?' disabled title="인물이 있어 삭제할 수 없어요"':'')+'>삭제</button>'+
        '</div>';
      }).join("");
      subHtml += '<div class="sub-add-row" data-cat="'+c.id+'">'+
        '<input type="text" class="sub-new-input" placeholder="새 서브 카테고리">'+
        '<button type="button" class="mini-btn sub-add-btn" data-cat="'+c.id+'">+ 추가</button>'+
      '</div>';
      return '<div class="cat-block">'+
        '<div class="cat-row" data-id="'+c.id+'">'+
          '<span class="dot" style="background:'+c.color+'"></span>'+
          '<input type="text" class="cat-name-input" value="'+escapeHtml(c.name)+'">'+
          '<span class="cat-count">'+count+'명</span>'+
          '<button type="button" class="mini-btn danger cat-del" data-id="'+c.id+'"'+(count>0?' disabled title="인물이 있어 삭제할 수 없어요"':'')+'>삭제</button>'+
        '</div>'+
        '<div class="sub-list">'+subHtml+'</div>'+
      '</div>';
    }).join("");
    wrap.querySelectorAll(".cat-del").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id=btn.getAttribute("data-id");
        var c=catOf(id);
        if(!c || btn.disabled) return;
        if(!confirm('"'+c.name+'" 분야를 삭제할까요?')) return;
        STATE.categories = STATE.categories.filter(function(x){ return x.id!==id; });
        if(activeCatIds){ var idx=activeCatIds.indexOf(id); if(idx>-1) activeCatIds.splice(idx,1); }
        commit();
        renderCatList();
      });
    });
    wrap.querySelectorAll(".sub-del").forEach(function(btn){
      btn.addEventListener("click", function(){
        var catId=btn.getAttribute("data-cat"), subId=btn.getAttribute("data-sub");
        var c=catOf(catId);
        if(!c || btn.disabled) return;
        var s=findSub(catId,subId);
        if(!confirm('"'+(s?s.name:"")+'" 서브 카테고리를 삭제할까요?')) return;
        c.subs = (c.subs||[]).filter(function(x){ return x.id!==subId; });
        commit();
        renderCatList();
      });
    });
    wrap.querySelectorAll(".sub-add-btn").forEach(function(btn){
      btn.addEventListener("click", function(){
        var catId=btn.getAttribute("data-cat");
        var input=btn.parentNode.querySelector(".sub-new-input");
        var name=input.value.trim();
        if(!name) return;
        ensureSub(catId, name);
        commit();
        renderCatList();
      });
    });
    wrap.querySelectorAll(".sub-color-input").forEach(function(inp){
      inp.addEventListener("change", function(){
        var catId=inp.getAttribute("data-cat"), subId=inp.getAttribute("data-sub");
        var s=findSub(catId,subId);
        if(s){ s.color=inp.value; commit(); renderCatList(); }
      });
    });
    wrap.querySelectorAll(".sub-color-reset").forEach(function(btn){
      btn.addEventListener("click", function(){
        var catId=btn.getAttribute("data-cat"), subId=btn.getAttribute("data-sub");
        var s=findSub(catId,subId);
        if(s){ s.color=null; commit(); renderCatList(); }
      });
    });
  }
  function openCatModal(){
    renderCatList();
    var modal=document.getElementById("catModal");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden","false");
  }
  function closeCatModal(){
    var modal=document.getElementById("catModal");
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden","true");
  }
  function initCatModal(){
    document.getElementById("manageCatBtn").addEventListener("click", openCatModal);
    document.getElementById("catClose").addEventListener("click", closeCatModal);
    document.getElementById("catCancel").addEventListener("click", closeCatModal);
    document.getElementById("catSaveBtn").addEventListener("click", function(){
      var rows=document.querySelectorAll("#catList .cat-row");
      var ok=true;
      rows.forEach(function(row){
        var id=row.getAttribute("data-id");
        var input=row.querySelector(".cat-name-input");
        var name=input.value.trim();
        if(!name){ ok=false; return; }
        var c=catOf(id);
        if(c) c.name=name;
      });
      document.querySelectorAll("#catList .sub-row").forEach(function(row){
        var catId=row.getAttribute("data-cat"), subId=row.getAttribute("data-sub");
        var input=row.querySelector(".sub-name-input");
        var name=input.value.trim();
        if(!name){ ok=false; return; }
        var s=findSub(catId,subId);
        if(s) s.name=name;
      });
      if(!ok){ alert("분야·서브 카테고리 이름은 비워둘 수 없어요."); return; }
      closeCatModal();
      commit();
    });
  }

  // ---------------- theme ----------------
  var THEME_ICON='<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 2.4a5.6 5.6 0 0 1 0 11.2Z" fill="currentColor"/></svg>';
  function initTheme(){
    var btn=document.getElementById("themeToggle");
    function sync(){
      var isLight = document.documentElement.getAttribute("data-theme")==="light";
      btn.innerHTML = THEME_ICON;
      btn.setAttribute("aria-pressed", isLight ? "true" : "false");
      btn.setAttribute("aria-label", isLight ? "다크 모드로 전환" : "라이트 모드로 전환");
    }
    sync();
    btn.addEventListener("click", function(){
      var isLight = document.documentElement.getAttribute("data-theme")==="light";
      if(isLight){ document.documentElement.removeAttribute("data-theme"); try{ localStorage.setItem("seongjwa.theme","dark"); }catch(e){} }
      else{ document.documentElement.setAttribute("data-theme","light"); try{ localStorage.setItem("seongjwa.theme","light"); }catch(e){} }
      sync();
    });
  }

  // ---------------- spotlight ----------------
  function spotlightRandomPerson(){
    if(!STATE.people.length) return;
    var catsWithPeople = STATE.categories.filter(function(c){
      return STATE.people.some(function(p){ return p.catId===c.id; });
    });
    if(!catsWithPeople.length) return;
    var cat = catsWithPeople[Math.floor(Math.random()*catsWithPeople.length)];
    var members = STATE.people.filter(function(p){ return p.catId===cat.id; });
    var person = members[Math.floor(Math.random()*members.length)];
    selectNode(person.id);
    var body=document.getElementById("panelBody");
    if(body && body.firstChild){
      var tag=document.createElement("div");
      tag.className="spotlight-tag";
      tag.textContent="오늘의 리마인드";
      body.insertBefore(tag, body.firstChild);
    }
  }

  // ---------------- search ----------------
  function initSearch(){
    var input=document.getElementById("searchInput");
    var box=document.getElementById("searchSuggest");
    var matches=[], activeIdx=-1;

    function closeBox(){ box.classList.remove("open"); box.innerHTML=""; matches=[]; activeIdx=-1; setSearchHighlight([]); }
    function renderBox(){
      if(!matches.length){ closeBox(); return; }
      box.innerHTML = matches.map(function(p,i){
        return '<div class="search-suggest-item'+(i===activeIdx?" active":"")+'" data-idx="'+i+'">'+
          '<span>'+escapeHtml(p.fullName||p.name)+'</span>'+
          '<span class="ss-years">'+escapeHtml(yearsLabel(p))+'</span>'+
        '</div>';
      }).join("");
      box.classList.add("open");
      box.querySelectorAll(".search-suggest-item").forEach(function(el){
        // mousedown (not click) so this fires before the input's blur-triggered close
        el.addEventListener("mouseenter", function(){
          var i=parseInt(el.getAttribute("data-idx"),10);
          if(matches[i]) setSearchHighlight(searchHitIds, matches[i].id, true);
        });
        el.addEventListener("mousedown", function(e){
          e.preventDefault();
          pick(parseInt(el.getAttribute("data-idx"),10));
        });
      });
    }
    function updateMatches(){
      var q=input.value.trim().toLowerCase();
      if(!q){ closeBox(); return; }
      var all = STATE.people.filter(function(p){
        return p.name.toLowerCase().indexOf(q)>-1 || (p.fullName && p.fullName.toLowerCase().indexOf(q)>-1);
      });
      matches = all.slice(0,8);
      activeIdx = matches.length ? 0 : -1;
      renderBox();
      setSearchHighlight(all.map(function(p){ return p.id; }), matches.length ? matches[0].id : null, true);
    }
    function pick(idx){
      var p=matches[idx];
      if(!p) return;
      selectNode(p.id);
      input.value="";
      closeBox();
    }

    input.addEventListener("input", updateMatches);
    input.addEventListener("focus", function(){ if(input.value.trim()) updateMatches(); });
    input.addEventListener("blur", function(){ setTimeout(closeBox, 120); });
    input.addEventListener("keydown", function(e){
      if(e.key==="ArrowDown" && matches.length){ e.preventDefault(); activeIdx=(activeIdx+1)%matches.length; renderBox(); setSearchHighlight(searchHitIds, matches[activeIdx].id, true); return; }
      if(e.key==="ArrowUp" && matches.length){ e.preventDefault(); activeIdx=(activeIdx-1+matches.length)%matches.length; renderBox(); setSearchHighlight(searchHitIds, matches[activeIdx].id, true); return; }
      if(e.key==="Escape"){ closeBox(); return; }
      if(e.key!=="Enter") return;
      if(matches.length) pick(activeIdx>=0 ? activeIdx : 0);
    });
  }

  // ---------------- boot ----------------
  document.addEventListener("DOMContentLoaded", function(){
    stage=document.getElementById("stage");
    laneCol=document.getElementById("laneCol");
    emptyHint=document.getElementById("emptyHint");

    stage.addEventListener("click", function(){ clearSelection(); });
    document.getElementById("emptyAddBtn").addEventListener("click", function(){ openPersonModal(null); });

    initModal();
    initCatModal();
    initSearch();
    initTheme();
    initRowNudge();
    renderAll();
    spotlightRandomPerson();
  });

  window.SEONGJWA = {
    get: function(){ return STATE; },
    replace: function(newState){
      var keepId = currentId;
      STATE = normalizeState(newState);
      activeCatIds = null;
      if(keepId && personOf(keepId)){
        currentId = keepId; // keep the open panel (e.g. random spotlight) alive across a cloud sync
      } else {
        clearSelectionSilent();
      }
      persistLocal();
      renderAll();
      // the kept-open panel's person may sit at a very different spot in the cloud-synced
      // layout than they did in the local snapshot scrollNodeIntoView() already ran against
      // (e.g. the random spotlight pick, before cloud data has arrived) — re-center now
      if(currentId) scrollNodeIntoView(currentId);
    },
    setSyncing: function(v){
      cloudSyncing = !!v;
      if(stage) renderAll();
    },
    // 로그아웃 시 이 기기의 인물 기록을 지우고 화면을 비운다 (테마 설정은 유지)
    wipeLocal: function(){
      wiped = true;
      try{ localStorage.removeItem(LS_KEY); }catch(e){}
      STATE = normalizeState(defaultState());
      activeCatIds = null;
      clearSelectionSilent();
      if(stage) renderAll();
    },
    onSave: null
  };
  // label widths are measured on a canvas, so measure again once the web font has arrived
  if(document.fonts && document.fonts.ready){ document.fonts.ready.then(function(){ if(stage) renderAll(); }); }
  function clearSelectionSilent(){
    currentId=null;
    if(stage) stage.classList.remove("selected-fade");
    var panel=document.getElementById("panel");
    if(panel){ panel.classList.remove("open"); panel.setAttribute("aria-hidden","true"); }
  }
})();
