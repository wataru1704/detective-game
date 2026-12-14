import * as THREE from "three";
import { createGarmentFitting, fabricProperties, frontSize, makeFabricCanvas, topStyles, trouserStyles } from "./plateau-garments.js?v=6";
import { codeLimit, outfitPrompt, readOutfitCode } from "./plateau-outfit-code.js?v=5";
import { customOutfitExample, customOutfitPrompt } from "./plateau-custom-outfit-code.js?v=1";
import { createCustomFitting } from "./plateau-custom-garments.js?v=1";

const storageKey="kannai-outfit-v1";
const swatchSize=16;
const parts=["jacket","trousers"];
const fileLimit=25*1024*1024;
const mirror=value=>Math.min(value,swatchSize*2-1-value);

function newCanvas(width,height) {
  const canvas=document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  return canvas;
}

async function decodePhoto(file) {
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    const scale=Math.min(1,900/Math.max(image.naturalWidth,image.naturalHeight));
    const photo=newCanvas(Math.max(1,Math.round(image.naturalWidth*scale)),Math.max(1,Math.round(image.naturalHeight*scale)));
    photo.getContext("2d").drawImage(image,0,0,photo.width,photo.height);
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function sampleFabric(photo,crop,size) {
  const canvas=newCanvas(size,size);
  const context=canvas.getContext("2d");
  context.fillStyle="#888";
  context.fillRect(0,0,size,size);
  context.imageSmoothingQuality="high";
  context.drawImage(photo,crop.x,crop.y,crop.width,crop.height,0,0,size,size);
  const pixels=context.getImageData(0,0,size,size).data;
  const colors=[];
  for (let i=0;i<pixels.length;i+=4) colors.push(pixels[i],pixels[i+1],pixels[i+2]);
  return colors;
}

function readOutfit() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey));
    const outfit={};
    const valid=(colors,lengths)=>Array.isArray(colors) && lengths.includes(colors.length) &&
      colors.every(color=>Number.isInteger(color) && color>=0 && color<=255);
    for (const part of parts) {
      const colors=saved?.[part];
      if (valid(colors,[3,swatchSize**2*3])) outfit[part]=colors;
    }
    if (topStyles.includes(saved?.top?.style) && saved.top.style!=="suit") {
      outfit.top={style:saved.top.style};
      if (valid(saved.top.fabric,[3,swatchSize**2*3])) outfit.top.fabric=saved.top.fabric;
      if (valid(saved.top.front,[frontSize**2*3])) outfit.top.front=saved.top.front;
    }
    if (trouserStyles.includes(saved?.trouserStyle)) outfit.trouserStyle=saved.trouserStyle;
    if (saved?.outfitCode) {
      try {
        outfit.outfitCode=readOutfitCode(JSON.stringify(saved.outfitCode)).outfitCode;
      } catch {
        // Older or invalid imported data can be discarded independently of the saved fabrics.
      }
    }
    return outfit;
  } catch {
    return {};
  }
}

// UV islands in the bundled protagonist's outfit map, in image coordinates.
function fabricPart(u,v) {
  const side=u<.5 ? u : 1-u;
  if (side<.28 && v>.445 && v<.813) return "jacket";
  if (side>.354 && v<.854) return "jacket";
  if ((side<.274 && v>.046 && v<.439) || (side>.316 && side<.336 && v<.127)) return "trousers";
  return null;
}

function outfitMaterial(model) {
  const garment=model.getObjectByName("Outfit_original");
  if (!garment?.isMesh || !garment.material.map) return null;
  const original=garment.material;
  const source=original.map.image;
  const canvas=newCanvas(source.width,source.height);
  const context=canvas.getContext("2d");
  const fit=createGarmentFitting(garment);
  const fitCustom=createCustomFitting(garment);
  let originalPixels;
  let customized=null;
  let fabricRoughness=null;
  function releaseRoughness() {
    if (!fabricRoughness) return;
    fabricRoughness.dispose();
    fabricRoughness=null;
  }
  function apply(outfit) {
    const custom=outfit.outfitCode?.version===2;
    fitCustom(custom ? outfit.outfitCode : null);
    if (custom) {
      fit({});
      garment.material=original;
      releaseRoughness();
      customized?.map.dispose();
      customized?.dispose();
      customized=null;
      return;
    }
    fit(outfit);
    const pants=outfit.outfitCode?.pants;
    const jacket=outfit.top ? null : outfit.outfitCode?.top;
    const hasFabric=part=>part && (part.fabric || part.wash || (part.pattern && part.pattern!=="solid"));
    const customPants=hasFabric(pants) || pants?.stitch || (pants?.hem && pants.hem!=="plain");
    const customJacket=hasFabric(jacket);
    releaseRoughness();
    if ((!outfit.jacket || outfit.top) && !outfit.trousers && !customPants && !customJacket) {
      garment.material=original;
      customized?.map.dispose();
      customized?.dispose();
      customized=null;
      return;
    }
    const {width,height}=canvas;
    if (!originalPixels) {
      context.drawImage(source,0,0);
      originalPixels=context.getImageData(0,0,width,height);
    }
    const output=new ImageData(new Uint8ClampedArray(originalPixels.data),width,height);
    const data=output.data;
    const fabricSize=256;
    const pantsPixels=customPants ? makeFabricCanvas(outfit.trousers??[43,44,49],pants,fabricSize)
      .getContext("2d").getImageData(0,0,fabricSize,fabricSize).data : null;
    const jacketPixels=customJacket ? makeFabricCanvas(outfit.jacket??[43,44,49],jacket,fabricSize)
      .getContext("2d").getImageData(0,0,fabricSize,fabricSize).data : null;
    const stitch=pants?.stitch?.match(/\w{2}/g).map(pair=>parseInt(pair,16));
    const hasCuff=pants?.hem==="rolled" || pants?.hem==="ribbed";
    const pantsRoughness=fabricProperties[pants?.fabric]?.roughness;
    const jacketRoughness=fabricProperties[jacket?.fabric]?.roughness;
    const roughnessCanvas=pantsRoughness===undefined && jacketRoughness===undefined ? null : newCanvas(width,height);
    const roughnessContext=roughnessCanvas?.getContext("2d");
    let roughnessPixels;
    if (roughnessContext) {
      roughnessContext.fillStyle="#fff";
      roughnessContext.fillRect(0,0,width,height);
      if (original.roughnessMap) roughnessContext.drawImage(original.roughnessMap.image,0,0,width,height);
      roughnessPixels=roughnessContext.getImageData(0,0,width,height);
    }
    for (let y=0;y<height;y++) {
      for (let x=0;x<width;x++) {
        const u=x/width,v=y/height;
        const part=fabricPart(u,v);
        const colors=outfit[part];
        if (!part || (part==="jacket" && outfit.top)) continue;
        const i=(y*width+x)*4;
        const tone=data[i]*.22+data[i+1]*.65+data[i+2]*.13;
        if (Math.abs(u-.5)<.064 && v>.426 && v<.594 && tone>65) continue;
        if (part==="trousers" && pantsPixels) {
          const side=Math.min(u,1-u);
          const mainLeg=side<.274;
          const cuff=hasCuff && mainLeg && v>.388;
          const sampleX=Math.floor(side*fabricSize*4)%fabricSize;
          const sampleY=Math.floor(v*fabricSize*3)%fabricSize;
          const offset=(sampleY*fabricSize+sampleX)*4;
          const shading=.69+THREE.MathUtils.smoothstep(tone,2,48)*.42;
          const cuffShade=cuff ? (pants.hem==="rolled" ? 1.38 : .68+(x%5<2?.13:0)) : 1;
          const seam=stitch && mainLeg && ((Math.abs(side-.155)<.0018 && y%7<4) || (cuff && Math.abs(v-.391)<.0019 && x%7<4));
          for (let channel=0;channel<3;channel++) data[i+channel]=seam ? stitch[channel]*shading : pantsPixels[offset+channel]*shading*cuffShade;
          if (pantsRoughness!==undefined) roughnessPixels.data[i+1]=Math.min(255,255*pantsRoughness/(original.roughness||1));
          continue;
        }
        // Keep dark folds, seam detail and unmodified shoes, shirt and skin.
        const shading=.65+THREE.MathUtils.smoothstep(tone,2,48)*.47;
        if (part==="jacket" && jacketPixels) {
          const tx=Math.floor(u*fabricSize*3)%fabricSize,ty=Math.floor(v*fabricSize*4)%fabricSize;
          const offset=(ty*fabricSize+tx)*4;
          for (let channel=0;channel<3;channel++) data[i+channel]=jacketPixels[offset+channel]*shading;
          if (jacketRoughness!==undefined) roughnessPixels.data[i+1]=Math.min(255,255*jacketRoughness/(original.roughness||1));
          continue;
        }
        if (!colors) continue;
        const tileX=Math.floor(x*swatchSize*8/width)%(swatchSize*2);
        const tileY=Math.floor(y*swatchSize*8/height)%(swatchSize*2);
        const offset=colors.length===3 ? 0 : (mirror(tileY)*swatchSize+mirror(tileX))*3;
        for (let channel=0;channel<3;channel++) data[i+channel]=colors[offset+channel]*shading;
      }
    }
    context.putImageData(output,0,0);
    if (!customized) {
      customized=original.clone();
      const texture=new THREE.CanvasTexture(canvas);
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.flipY=original.map.flipY;
      texture.anisotropy=original.map.anisotropy;
      customized.map=texture;
    }
    if (roughnessContext) {
      roughnessContext.putImageData(roughnessPixels,0,0);
      fabricRoughness=new THREE.CanvasTexture(roughnessCanvas);
      fabricRoughness.flipY=original.map.flipY;
    }
    customized.roughnessMap=fabricRoughness??original.roughnessMap;
    customized.needsUpdate=true;
    customized.map.needsUpdate=true;
    garment.material=customized;
  }
  return apply;
}

export function setupWardrobe(model,dialog,onOpen) {
  const open=document.querySelector("#wardrobe-open");
  const fileInput=document.querySelector("#wardrobe-photo");
  const controls=document.querySelector("#wardrobe-crop");
  const preview=document.querySelector("#wardrobe-preview");
  const context=preview.getContext("2d");
  const part=document.querySelector("#wardrobe-part");
  const top=document.querySelector("#wardrobe-top");
  const trousers=document.querySelector("#wardrobe-trousers");
  const front=document.querySelector("#wardrobe-front");
  const frontOption=document.querySelector("#wardrobe-front-option");
  const pattern=document.querySelector("#wardrobe-pattern");
  const applyButton=document.querySelector("#wardrobe-apply");
  const reset=document.querySelector("#wardrobe-reset");
  const status=document.querySelector("#wardrobe-status");
  const codeInput=document.querySelector("#wardrobe-code");
  const codeStatus=document.querySelector("#wardrobe-code-status");
  const promptText=document.querySelector("#wardrobe-prompt");
  const codeMode=document.querySelector("#wardrobe-code-mode");
  const apply=outfitMaterial(model);
  if (!apply) return;
  let outfit=readOutfit();
  let photo=null;
  let crop=null;
  let drag=null;
  let fileRequest=0;
  apply(outfit);
  const showPrompt=()=>{promptText.value=codeMode.value==="legacy" ? outfitPrompt : customOutfitPrompt;};
  codeInput.maxLength=codeLimit;
  codeMode.value=outfit.outfitCode?.version===1 ? "legacy" : "custom";
  showPrompt();
  codeMode.addEventListener("change",showPrompt);
  document.querySelector("#wardrobe-code-example").addEventListener("click",()=>{
    if (codeInput.value.trim()) {
      codeStatus.textContent="入力欄を空にすると、試着用のコードを入れられます。";
      return;
    }
    codeInput.value=JSON.stringify(customOutfitExample);
    codeStatus.textContent="左右で袖丈が違う服の例を入力しました。";
  });

  function showOptions() {
    frontOption.hidden=top.value==="suit" || part.value!=="jacket";
    applyButton.disabled=false;
  }
  for (const control of [top,trousers,part]) control.addEventListener("change",showOptions);

  function persist() {
    try {
      if (Object.keys(outfit).length) localStorage.setItem(storageKey,JSON.stringify(outfit));
      else localStorage.removeItem(storageKey);
      return true;
    } catch {
      return false;
    }
  }
  function wear(next) {
    apply(next);
    outfit=next;
    if (persist()) dialog.close();
    else {
      reset.disabled=false;
      return false;
    }
    return true;
  }
  document.querySelector("#wardrobe-copy").addEventListener("click",async ()=>{
    try {
      await navigator.clipboard.writeText(promptText.value);
      codeStatus.textContent="プロンプトをコピーしました。写真と一緒にAIへ送ってください。";
    } catch {
      promptText.focus();
      promptText.select();
      codeStatus.textContent="選択した文章をコピーしてください。";
    }
  });
  document.querySelector("#wardrobe-code-apply").addEventListener("click",()=>{
    let next;
    try { next=readOutfitCode(codeInput.value); }
    catch (error) {
      codeStatus.textContent=error.message;
      codeInput.focus();
      return;
    }
    codeInput.value=JSON.stringify(next.outfitCode);
    codeStatus.textContent="";
    if (!wear(next)) codeStatus.textContent="着替えました。ブラウザーへの保存ができませんでした。";
  });

  function drawCrop() {
    context.drawImage(photo,0,0);
    context.fillStyle="#00181280";
    context.fillRect(0,0,preview.width,preview.height);
    const {x,y,width,height}=crop;
    if (width<1 || height<1) return;
    context.drawImage(photo,x,y,width,height,x,y,width,height);
    context.strokeStyle="#fff5c7";
    context.lineWidth=Math.max(2,preview.width/220);
    context.strokeRect(x,y,width,height);
  }
  function selectCenter() {
    crop={x:Math.round(photo.width*.29),y:Math.round(photo.height*.29),
      width:Math.max(1,Math.round(photo.width*.42)),height:Math.max(1,Math.round(photo.height*.42))};
    applyButton.disabled=false;
    drawCrop();
  }
  function clearPhoto() {
    fileRequest++;
    fileInput.value="";
    photo=null;
    crop=null;
    drag=null;
    preview.width=preview.height=1;
    controls.hidden=true;
  }
  function location(event) {
    const rect=preview.getBoundingClientRect();
    return {
      x:Math.round(THREE.MathUtils.clamp((event.clientX-rect.left)/rect.width,0,1)*preview.width),
      y:Math.round(THREE.MathUtils.clamp((event.clientY-rect.top)/rect.height,0,1)*preview.height),
    };
  }
  open.disabled=false;
  open.addEventListener("click",()=>{
    if (!onOpen()) return;
    status.textContent="";
    codeStatus.textContent="";
    codeInput.value=outfit.outfitCode ? JSON.stringify(outfit.outfitCode) : "";
    top.value=outfit.top?.style ?? "suit";
    trousers.value=outfit.trouserStyle ?? "straight";
    front.checked=false;
    showOptions();
    reset.disabled=!Object.keys(outfit).length;
    dialog.showModal();
  });
  dialog.addEventListener("close",clearPhoto);
  fileInput.addEventListener("change",async ()=>{
    const file=fileInput.files[0];
    clearPhoto();
    status.textContent="";
    if (!file) return;
    const supportedType=/^image\/(jpeg|png|webp|avif|heic|heif)$/i;
    const supportedExtension=/\.(jpe?g|png|webp|avif|heic|heif)$/i;
    if (file.size>fileLimit || !(supportedType.test(file.type) || supportedExtension.test(file.name))) {
      status.textContent="25 MB以下のJPEG、PNG、WebP、AVIF、HEICの写真を選んでください。";
      return;
    }
    const request=fileRequest;
    status.textContent="写真を読み込み中…";
    try {
      const image=await decodePhoto(file);
      if (request!==fileRequest || !dialog.open) return;
      photo=image;
      preview.width=photo.width;
      preview.height=photo.height;
      controls.hidden=false;
      selectCenter();
      status.textContent="";
    } catch {
      if (request===fileRequest) status.textContent="写真を読み込めませんでした。JPEGかPNGでお試しください。";
    }
  });
  document.querySelector("#wardrobe-center").addEventListener("click",selectCenter);
  preview.addEventListener("pointerdown",event=>{
    if (!photo || drag || event.button!==0) return;
    drag={...location(event),id:event.pointerId};
    preview.setPointerCapture(event.pointerId);
  });
  preview.addEventListener("pointermove",event=>{
    if (drag?.id!==event.pointerId) return;
    const {x,y}=location(event);
    crop={x:Math.min(x,drag.x),y:Math.min(y,drag.y),
      width:Math.abs(x-drag.x),height:Math.abs(y-drag.y)};
    drawCrop();
  });
  preview.addEventListener("lostpointercapture",event=>{
    if (drag?.id!==event.pointerId) return;
    drag=null;
    if (!photo) return;
    if (crop.width<2 || crop.height<2) selectCenter();
  });
  applyButton.addEventListener("click",()=>{
    const next={...outfit};
    if (next.outfitCode && (next.outfitCode.version===2 ||
        next.outfitCode.top.style!==top.value || next.outfitCode.pants.cut!==trousers.value)) {
      delete next.outfitCode;
    }
    if (top.value!=="suit") {
      const same=next.top?.style===top.value;
      next.top={...(same?next.top:{}),style:top.value,fabric:same?next.top.fabric:next.top?.fabric ?? next.jacket};
      if (!next.top.fabric) delete next.top.fabric;
    } else delete next.top;
    if (trousers.value!=="straight") next.trouserStyle=trousers.value;
    else delete next.trouserStyle;
    if (photo && crop?.width && crop.height) {
      const size=pattern.checked?swatchSize:1;
      if (part.value==="jacket" && next.top) {
        if (front.checked) {
          next.top.front=sampleFabric(photo,crop,frontSize);
          next.top.fabric??=sampleFabric(photo,crop,1);
        } else {
          next.top.fabric=sampleFabric(photo,crop,size);
          delete next.top.front;
        }
      } else next[part.value]=sampleFabric(photo,crop,size);
    }
    if (!wear(next)) {
      status.textContent="着替えました。このブラウザーでは次回用の保存ができませんでした。";
    }
  });
  reset.addEventListener("click",()=>{
    outfit={};
    apply(outfit);
    top.value="suit";
    trousers.value="straight";
    front.checked=false;
    codeInput.value="";
    codeStatus.textContent="";
    showOptions();
    reset.disabled=true;
    status.textContent=persist() ? "元の服に戻しました。" : "元の服に戻しました。保存済みの衣装は削除できませんでした。";
  });
}
