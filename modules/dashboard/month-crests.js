/* Decorative monthly badges. Their edition is derived from the app's existing
   getMonthTitle(key), not a second calendar or a stored/earned achievement. */
(function(root){
  "use strict";
  // The approved artwork carries its 2027 number. Other editions replace only
  // its numeric plate in the browser; the motif, palette and outline never change.
  const art=Object.freeze([
    [288,"#88d9fd","#07263d",78.0,12.0],
    [286,"#64c6fd","#06243c",76.9,12.8],
    [280,"#40f7f5","#06444a",78.0,12.0],
    [279,"#bbfa63","#174b0d",77.8,12.2],
    [281,"#cbf140","#16330d",77.5,12.4],
    [267,"#fed924","#342807",77.0,12.6],
    [272,"#fecb0f","#392406",77.8,12.0],
    [275,"#ff6b07","#3d190b",77.5,12.2],
    [284,"#fe2a37","#fff8e9",76.0,13.4],
    [302,"#ad2440","#fff8e9",76.4,13.1],
    [299,"#b77dd7","#2a103f",76.9,12.6],
    [275,"#b4b1b6","#301647",77.4,12.2]
  ]);
  function describe(key,title){
    const match=/^\d{4}-(0[1-9]|1[0-2])$/.exec(key||"");
    // Match invalid/pre-WRC dates exactly as the existing title function does.
    if(!match||typeof title!=="string"||!title||title==="Wurstrand")return null;
    const month=Number(match[1]);
    const edition=title.match(/ ([IVXLCDM]+)$/)?.[1]||"I";
    const printed=month===1?"I":"II";
    const [width,plate,ink,top,height]=art[month-1];
    return {key,month,edition,printed,replace:edition!==printed,
      src:"modules/dashboard/month-crests/"+match[1]+".webp",width,height:360,
      plate,ink,plateTop:top,plateHeight:height,
      title: title.replace(/ ([IVXLCDM]+)$/,""),fontScale:Math.min(.17,.43/(Math.max(1,edition.length)*.62))};
  }
  function render(key,title,element){
    const host=element||document.getElementById("wrcMonthCrest");
    if(!host)return;
    const meta=describe(key,title);
    if(!meta){host.hidden=true;delete host.dataset.key;return;}
    if(host.dataset.key===key&&host.dataset.edition===meta.edition)return;
    const img=host.querySelector("img"),number=host.querySelector(".wrc-month-crest-number");
    if(!img||!number)return;
    host.dataset.key=key;host.dataset.edition=meta.edition;
    host.style.setProperty("--crest-ratio",meta.width+" / "+meta.height);
    host.style.setProperty("--crest-plate",meta.plate);
    host.style.setProperty("--crest-ink",meta.ink);
    host.style.setProperty("--crest-plate-top",meta.plateTop+"%");
    host.style.setProperty("--crest-plate-height",meta.plateHeight+"%");
    host.style.setProperty("--crest-number-scale",String(meta.fontScale));
    host.setAttribute("aria-label",meta.title+" – Ausgabe "+meta.edition);
    host.title=meta.title+" · "+meta.edition;
    number.textContent=meta.edition;
    number.hidden=!meta.replace;
    // The full approved 2027 artwork is used without overlays when its printed
    // number matches. A live numeral covers the old plate only in other years.
    img.width=meta.width;img.height=meta.height;
    img.onerror=()=>{host.hidden=true;delete host.dataset.key;};
    if(img.getAttribute("src")!==meta.src)img.src=meta.src;
    host.hidden=false;
  }
  root.WRCMonthCrests=Object.freeze({describe,render});
})(typeof window!=="undefined"?window:globalThis);
