export const customCodeLimit=36000;
const regions=["body","leftArm","rightArm","leftLeg","rightLeg"];
const materials=["cotton","denim","knit","leather","nylon","linen"];
const patterns=["solid","horizontal","stripes","checks","plaid","dots","camo"];
const keySet=(value,keys)=>value && typeof value==="object" && !Array.isArray(value) && Object.keys(value).every(key=>keys.includes(key));
const between=(x,min,max)=>Number.isFinite(x) && x>=min && x<=max;
const optional=(value,test)=>value===undefined || test(value);
const color=x=>typeof x==="string" && /^#[0-9a-f]{6}$/i.test(x);

export const customOutfitExample={
  version:2,replace:"upper",
  fabrics:[
    {color:"#315661",material:"denim",wash:.26},
    {color:"#E5D4BB",material:"cotton",pattern:"stripes",accent:"#746453",scale:1.5},
    {color:"#22343A",material:"cotton"},
  ],
  panels:[
    {region:"body",fabric:1,rings:[[86,0,0,16,11],[107,0,0,15,12],[126,0,0,18,13],[141,0,-1,18,11],[149,0,-1,8,7]]},
    {region:"body",fabric:0,rings:[[86,-1,0,23,18,34,326,6],[105,0,0,19,15,32,333,4],[124,0,0,20,16,31,334],[141,0,-1,22,13,36,327],[146,0,-1,18,10,44,315],[150,0,-1,9,8,53,304]]},
    {region:"leftArm",fabric:0,rings:[[0,-3,0,6,6],[10,0,0,7.7,7],[22,0,0,8,7],[60,0,0,7,6],[91,0,0,5,5]]},
    {region:"rightArm",fabric:0,rings:[[0,3,0,6,6],[10,0,0,7.7,7],[24,0,0,8,7],[44,0,0,7,6]]},
    {region:"leftArm",fabric:2,rings:[[89,0,0,5.2,5.2],[96,0,0,4.8,4.8]]},
    {region:"rightArm",fabric:2,rings:[[42,0,0,7.2,6.3],[49,0,0,6.8,6.2]]},
    {region:"body",fabric:2,rings:[[121,0,0,20.4,16.4,328,332],[134,0,-.6,21.6,14.4,325,335],[147,0,-1,15.9,9.8,312,320]]},
  ],
};

export const customOutfitPrompt=`添付写真の服を、関内試作版の主人公に着せる3D形状にしてください。写真の服の実際の輪郭と布の重なりをたどり、下の仕様で断面をつないでください。服の種類を表す style や cut は不要です。

返答は version 2 のJSONオブジェクト1個のみ。先頭は {、末尾は }。半角の二重引用符を使い、説明・コードブロック・コメント・末尾カンマ・画像・URLは付けないでください。

・version: 2
・replace: "upper"（上半身の衣装を替え、元のパンツを履く）、"lower"（下半身を替え、元の上着を着る）、"full"（上下とも替える、またはワンピースや長い衣装を一着で着る）。
・fabrics: 生地の配列（1〜12件）。各要素は {"color":"#315661","material":"denim"} のように指定。color は必須、material は cotton / denim / knit / leather / nylon / linen。任意で wash（色落ち0〜1）、pattern（solid / horizontal / stripes / checks / plaid / dots / camo）、accent（無地以外の副色）、accent2（第3色）、scale（柄の大きさ0.5〜2）。色は #RRGGBB。
・panels: 布のパーツの配列（1〜32件）。各要素は {"region":"body","fabric":0,"rings":[[86,0,0,16,11],[107,0,0,15,12]]} の形。fabric は fabrics の0から始まる番号。region は body / leftArm / rightArm / leftLeg / rightLeg（左右は着る人から見た向き）。upper には胸までつながる body を含める。lower と full には腰から下がる body または股関節から始まる左右の脚を含める。

rings の仕様
・2〜16断面。各断面は [位置,左右のずれ,前後のずれ,左右半径,前後半径]。オプションを使う場合は [位置,左右のずれ,前後のずれ,左右半径,前後半径,角度の始点,角度の終点,左右の傾き]。ずれと半径はcm。ずれは±26、半径は1〜75。前後のずれは前が正。左右のずれは着る人の左が正。
・body の位置は地面からの高さcm（5〜156、lower の場合は103以下）。目安は足首10、膝50、腰90、胸132、肩142、首の付け根150。腰まわりの半径は左右18〜20、前後12〜15。胸の半径は左右18〜22、前後13〜17。首まわりは左右7〜9、前後6〜8。
・腕は肩0→肘50→手首100、脚は股関節0→膝50→足首100。腕の半径の目安は上腕7〜9、手首4〜6。脚は太もも8〜12、足首5〜8。
・角度は0度が前、90度が着る人の左、180度が背中、270度が右。省略すると0〜360で一周。前を開ける背面つきの布は例えば30〜330。中心をまたぐ前だけの布は-45〜45。角度幅は5〜360。角度は-360〜720。左右の傾きは0で水平、正の数で左が上がり右が下がります。body の傾きは±25cm以内で、高さ±傾きは3〜158cmの範囲。腕と脚の傾きは0。
・各パーツで位置を昇順にしてください。同じ生地でも袖、身頃、袖口、前布、えり、重なった布、装飾が別の形なら、別パーツにしてください。布を重ねる場合は外側の半径を少し大きくし、肌に沿う服も上の目安より小さくしすぎないようにしてください。
・薄さ、広がり、左右の丈の違い、配色の切り替え、開き、背面を写真に合わせます。見えない面は同じ生地で自然につなぎ、顔・髪・肌・背景を衣装に含めないでください。

形の記述例（左右で袖丈と裾の高さが違う上着。具体的な形と色は必ず写真に合わせて変更）
${JSON.stringify(customOutfitExample)}
`;

export function readCustomOutfit(data) {
  if (!keySet(data,["version","replace","fabrics","panels"]) || !["upper","lower","full"].includes(data.replace)) {
    throw new Error("自由形状コードの着せ替え範囲を確認してください。");
  }
  if (!Array.isArray(data.fabrics) || !between(data.fabrics.length,1,12) ||
      !data.fabrics.every(fabric=>keySet(fabric,["color","material","wash","pattern","accent","accent2","scale"]) &&
        color(fabric.color) && optional(fabric.material,x=>materials.includes(x)) &&
        optional(fabric.wash,x=>between(x,0,1)) && optional(fabric.pattern,x=>patterns.includes(x)) &&
        (!fabric.pattern || fabric.pattern==="solid" || color(fabric.accent)) &&
        optional(fabric.accent,color) && optional(fabric.accent2,color) && optional(fabric.scale,x=>between(x,.5,2)))) {
    throw new Error("自由形状コードの生地・色・柄を確認してください。");
  }
  if (!Array.isArray(data.panels) || !between(data.panels.length,1,32)) {
    throw new Error("自由形状コードには布のパーツが1〜32個必要です。");
  }
  for (const [i,panel] of data.panels.entries()) {
    const label=`布のパーツ${i+1}`;
    if (!keySet(panel,["region","fabric","rings"]) || !regions.includes(panel.region) ||
        !Number.isInteger(panel.fabric) || !between(panel.fabric,0,data.fabrics.length-1) ||
        !Array.isArray(panel.rings) || !between(panel.rings.length,2,16)) {
      throw new Error(label+"の部位、生地番号、断面数を確認してください。");
    }
    const isBody=panel.region==="body";
    if ((data.replace==="upper" && panel.region.endsWith("Leg")) || (data.replace==="lower" && panel.region.endsWith("Arm"))) {
      throw new Error(label+"が着せ替え範囲と合いません。");
    }
    let previous=-Infinity;
    for (const ring of panel.rings) {
      if (!Array.isArray(ring) || ![5,7,8].includes(ring.length)) throw new Error(label+"の断面の項目数を確認してください。");
      const [position,x,z,width,depth,start=0,end=360,tilt=0]=ring;
      if (!between(position,isBody?5:0,isBody?156:100) || position<=previous ||
          !between(x,-26,26) || !between(z,-26,26) || !between(width,1,75) || !between(depth,1,75) ||
          !between(start,-360,720) || !between(end,-360,720) || !between(end-start,5,360) ||
          !between(tilt,isBody?-25:0,isBody?25:0) ||
          (isBody && (position-Math.abs(tilt)<3 || position+Math.abs(tilt)>(data.replace==="lower"?103:158)))) {
        throw new Error(label+"の断面の寸法・角度・並びを確認してください。");
      }
      previous=position;
    }
  }
  const bodyPanels=data.panels.filter(panel=>panel.region==="body");
  if (data.replace!=="lower" && !bodyPanels.some(p=>p.rings[0][0]<=120 && p.rings.at(-1)[0]>=127)) {
    throw new Error("胸までつながる身頃のパーツが必要です。");
  }
  if (data.replace!=="upper" &&
      !bodyPanels.some(p=>p.rings[0][0]<=78 && p.rings.at(-1)[0]>=85) &&
      !["leftLeg","rightLeg"].every(region=>data.panels.some(panel=>panel.region===region && panel.rings[0][0]<=14))) {
    throw new Error("腰から下がる布か、左右それぞれ股関節から始まる脚のパーツが必要です。");
  }
  return {outfitCode:data};
}
