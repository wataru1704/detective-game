export const codeLimit=2400;
const styles=["suit","tee","shirt","hoodie","coat"];
const cuts=["straight","slim","wide"];
const patterns=["solid","stripes","checks"];
const necklines=["round","v","collar","high"];
const closures=["none","buttons","zip"];

export const outfitPrompt=`添付写真の人物が着ている服を、関内試作版の主人公に再現する衣装データを作ってください。写真の人物の顔・体格・背景は対象外です。前面・背面など複数枚ある場合はすべて参考にしてください。写真に近い形を選び、見えない文字やロゴは作らないでください。

返答は以下と同じ構造のJSONオブジェクト1個だけにしてください。JavaScript、外部URL、画像データ、説明文、未定義のキーは出力しないでください。

{"version":1,"top":{"style":"shirt","color":"#687B84","sleeves":100,"length":0,"fit":0,"neckline":"collar","closure":"buttons","pattern":"solid"},"pants":{"cut":"straight","color":"#292B31","width":0,"length":0}}

version は必ず 1。top と pants は必須。各項目の意味と範囲は次のとおりです。
・top.style: suit（スーツ）、tee（Tシャツ）、shirt（シャツ）、hoodie（パーカー）、coat（コート）
・top.color、pants.color、accent、print.color: #RRGGBB 形式の色。照明や影を除いた布の色を見積もる。
・top.sleeves: 35〜100の整数。35は半袖、70は七分袖、100は長袖。
・top.length: -10〜14の整数。標準の丈から何cm伸ばすか。マイナスは短くする。
・top.fit: -1〜1。-1は細身、0は標準、1はゆったり。
・top.neckline: round（丸首）、v（Vネック）、collar（襟付き）、high（詰まった首元）。
・top.closure: none（前開きなし）、buttons（ボタン）、zip（ファスナー）。
・top.pattern: solid（無地）、stripes（縦縞）、checks（格子）。無地以外では副色 top.accent を指定。
・top.print: 写真に明瞭な文字がある場合だけ追加。例 {"text":"TOKYO","color":"#FFFFFF","placement":"center"}。textは16文字以内、placementは center、left、right（着る人の左右）。
・pants.cut: straight（ストレート）、slim（細身）、wide（ワイド）。
・pants.width: -1〜1で選んだ形の太さを微調整。pants.length: -14〜4の整数で裾の長さをcm単位で微調整。
・suit を選ぶと上着は既存のスーツの形と色だけを使用します。細かい形や柄を指定するなら他の上着を選んでください。

標準値を使う項目は省略できます。top.style と pants.cut は省略しないでください。写真と一致しない要素を無理に足さず、対応する項目の範囲で近づけてください。`;

const isObject=value=>value!==null && typeof value==="object" && !Array.isArray(value);
const hasKeys=(value,keys)=>isObject(value) && Object.keys(value).every(key=>keys.includes(key));
const hex=value=>typeof value==="string" && /^#[0-9a-f]{6}$/i.test(value);
const optional=(value,valid)=>value===undefined || valid(value);
const range=(min,max,integer=false)=>value=>Number.isFinite(value) && value>=min && value<=max && (!integer || Number.isInteger(value));
const inList=options=>value=>options.includes(value);
const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));

export function readOutfitCode(raw) {
  if (typeof raw!=="string" || raw.length>codeLimit) throw new Error("衣装コードが長すぎます。");
  const source=raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,"$1");
  let data;
  try { data=JSON.parse(source); }
  catch { throw new Error("AIの返答にあるJSONだけを貼り付けてください。"); }
  if (!hasKeys(data,["version","top","pants"]) || data.version!==1 ||
      !hasKeys(data.top,["style","color","sleeves","length","fit","neckline","closure","pattern","accent","print"]) ||
      !hasKeys(data.pants,["cut","color","width","length"])) throw new Error("対応していない衣装コードです。");
  const {top,pants}=data;
  const print=top.print;
  if (print!==undefined && (!hasKeys(print,["text","color","placement"]) ||
      typeof print.text!=="string" || !/^[\p{L}\p{N} .&+!?'-]{1,16}$/u.test(print.text) || !print.text.trim() ||
      !hex(print.color) || !["center","left","right"].includes(print.placement))) throw new Error("プリントの指定を確認してください。");
  if (!styles.includes(top.style) || !cuts.includes(pants.cut) || !optional(top.color,hex) ||
      !optional(top.accent,hex) || !optional(top.sleeves,range(35,100,true)) ||
      !optional(top.length,range(-10,14,true)) || !optional(top.fit,range(-1,1)) ||
      !optional(top.neckline,inList(necklines)) || !optional(top.closure,inList(closures)) ||
      !optional(top.pattern,inList(patterns)) || ((top.pattern==="checks" || top.pattern==="stripes") && !hex(top.accent)) ||
      !optional(pants.color,hex) || !optional(pants.width,range(-1,1)) ||
      !optional(pants.length,range(-14,4,true))) throw new Error("服の種類・色・寸法に対応範囲外の指定があります。");
  const outfit={trouserStyle:pants.cut,outfitCode:data};
  const fabric=top.color && rgb(top.color);
  if (top.style!=="suit") outfit.top={style:top.style,fabric};
  else if (fabric) outfit.jacket=fabric;
  if (pants.color) outfit.trousers=rgb(pants.color);
  return outfit;
}
