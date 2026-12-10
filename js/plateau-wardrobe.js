import * as THREE from "three";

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

function sampleFabric(photo,crop,includePattern) {
  const size=includePattern ? swatchSize : 1;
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
    for (const part of parts) {
      const colors=saved?.[part];
      if (Array.isArray(colors) && [3,swatchSize**2*3].includes(colors.length) &&
          colors.every(color=>Number.isInteger(color) && color>=0 && color<=255)) outfit[part]=colors;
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
  let originalPixels;
  let customized=null;
  function apply(outfit) {
    if (!outfit.jacket && !outfit.trousers) {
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
    for (let y=0;y<height;y++) {
      for (let x=0;x<width;x++) {
        const u=x/width,v=y/height;
        const part=fabricPart(u,v);
        const colors=outfit[part];
        if (!colors) continue;
        const i=(y*width+x)*4;
        const tone=(data[i]*.22+data[i+1]*.65+data[i+2]*.13);
        if (Math.abs(u-.5)<.064 && v>.426 && v<.594 && tone>65) continue;
        // Keep dark folds, seam detail and unmodified shoes, shirt and skin.
        const shading=.65+THREE.MathUtils.smoothstep(tone,2,48)*.47;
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
  const pattern=document.querySelector("#wardrobe-pattern");
  const applyButton=document.querySelector("#wardrobe-apply");
  const reset=document.querySelector("#wardrobe-reset");
  const status=document.querySelector("#wardrobe-status");
  const apply=outfitMaterial(model);
  if (!apply) return;
  let outfit=readOutfit();
  let photo=null;
  let crop=null;
  let drag=null;
  let fileRequest=0;
  apply(outfit);

  function persist() {
    try {
      if (Object.keys(outfit).length) localStorage.setItem(storageKey,JSON.stringify(outfit));
      else localStorage.removeItem(storageKey);
      return true;
    } catch {
      return false;
    }
  }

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
    applyButton.disabled=true;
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
    if (!photo || !crop?.width || !crop.height) return;
    const next={...outfit,[part.value]:sampleFabric(photo,crop,pattern.checked)};
    apply(next);
    outfit=next;
    if (persist()) dialog.close();
    else {
      reset.disabled=false;
      status.textContent="着替えました。このブラウザーでは次回用の保存ができませんでした。";
    }
  });
  reset.addEventListener("click",()=>{
    outfit={};
    apply(outfit);
    reset.disabled=true;
    status.textContent=persist() ? "元の服に戻しました。" : "元の服に戻しました。保存済みの衣装は削除できませんでした。";
  });
}
