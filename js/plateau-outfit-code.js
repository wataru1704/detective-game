export const codeLimit=2400;
const styles=["suit","tee","shirt","hoodie","coat"];
const cuts=["straight","slim","wide"];
const patterns=["solid","stripes","horizontal","checks"];
const necklines=["round","v","collar","high"];
const closures=["none","buttons","zip"];

export const outfitPrompt=`添付写真の服を、関内試作版の主人公用の衣装データにしてください。

出力形式は機械読み取り用のJSONです。返信の最初の文字は {、最後は } にしてください。JSONオブジェクトを1個だけ出力し、コードブロック、説明、コメント、末尾カンマは付けないでください。キーと文字列は必ず半角の二重引用符 "（U+0022）で囲んでください。曲がった引用符 “ ”、全角の引用符 ＂、一重引用符は使いません。送信前に JSON.parse で読める構文か確認してください。

{"version":1,"top":{"style":"shirt","color":"#687B84","sleeves":100,"length":0,"fit":0,"neckline":"collar","closure":"buttons","pattern":"solid"},"pants":{"cut":"straight","color":"#292B31","width":0,"length":0}}

写真から、肩から袖口までの長さ、襟元の開き、上着の裾が腰からどこまで来るか、脚のシルエット、柄の向きと細かさを見てから値を決めてください。顔・体格・背景は無視します。見えない箇所は標準値にして、文字やロゴを補わないでください。黒い衣装の色も、影より明るい布地から判断してください。

version は 1。top と pants は必須。使用できるキーと値は以下だけです。
・top.style: suit（スーツ）、tee（Tシャツ）、shirt（シャツ）、hoodie（パーカー）、coat（コート）
・top.color、pants.color、accent、print.color: #RRGGBB 形式の色。照明や影を除いた布の色を見積もる。
・top.sleeves: 35〜100の整数。35は短い半袖、50は肘付近、70は七分袖、100は手首まで。
・top.length: -10〜14の整数。0はその服の標準丈。ウエストが見える短丈では負、腰を覆う長めの服では正。
・top.fit: -1〜1。-1は体に沿う、0は標準、1はゆったり。写真で判断できない場合は0。
・top.neckline: round（丸首）、v（Vネック）、collar（襟付き）、high（詰まった首元）。top.neckDepth: 0〜1。0は浅く、1は深い。省略で標準。
・top.closure: none（前開きなし）、buttons（ボタン）、zip（ファスナー）。
・top.pattern: solid（無地）、stripes（縦縞）、horizontal（横縞）、checks（格子）。無地以外では副色 top.accent を指定。top.patternScale: 0.5〜2。0.5は細かい柄、1は標準、2は大きい柄。
・top.print: 写真に明瞭な文字がある場合だけ追加。例 {"text":"TOKYO","color":"#FFFFFF","placement":"center"}。textは16文字以内、placementは center、left、right（着る人の左右）。
・pants.cut: straight（ストレート）、slim（細身）、wide（ワイド）。
・pants.width: -1〜1で cut の太さを微調整。slim を選んだら通常は0。pants.length: -14〜4の整数。0は靴の甲付近、-6は足首が少し出る丈、-14は大きく短い丈。
・suit を選ぶと上着は既存のスーツの形と色だけを使用します。細かい形や柄を指定するなら他の上着を選んでください。

top.style と pants.cut 以外の衣装項目は省略できます。対応外の要素はキーを追加せず省略してください。出力は半角の二重引用符を使ったJSONオブジェクト1個だけです。`;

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
  catch {
    // Mobile keyboards can replace JSON's straight quotes when copying from a chat.
    try { data=JSON.parse(source.replace(/[“”＂]/g,'"')); }
    catch { throw new Error("AIの返答にあるJSONだけを貼り付けてください。"); }
  }
  if (!hasKeys(data,["version","top","pants"]) || data.version!==1 ||
      !hasKeys(data.top,["style","color","sleeves","length","fit","neckline","neckDepth","closure","pattern","patternScale","accent","print"]) ||
      !hasKeys(data.pants,["cut","color","width","length"])) throw new Error("対応していない衣装コードです。");
  const {top,pants}=data;
  const print=top.print;
  if (print!==undefined && (!hasKeys(print,["text","color","placement"]) ||
      typeof print.text!=="string" || !/^[\p{L}\p{N} .&+!?'-]{1,16}$/u.test(print.text) || !print.text.trim() ||
      !hex(print.color) || !["center","left","right"].includes(print.placement))) throw new Error("プリントの指定を確認してください。");
  if (!styles.includes(top.style) || !cuts.includes(pants.cut) || !optional(top.color,hex) ||
      !optional(top.accent,hex) || !optional(top.sleeves,range(35,100,true)) ||
      !optional(top.length,range(-10,14,true)) || !optional(top.fit,range(-1,1)) ||
      !optional(top.neckline,inList(necklines)) || !optional(top.neckDepth,range(0,1)) ||
      !optional(top.closure,inList(closures)) || !optional(top.pattern,inList(patterns)) ||
      !optional(top.patternScale,range(.5,2)) || (top.pattern && top.pattern!=="solid" && !hex(top.accent)) ||
      !optional(pants.color,hex) || !optional(pants.width,range(-1,1)) ||
      !optional(pants.length,range(-14,4,true))) throw new Error("服の種類・色・寸法に対応範囲外の指定があります。");
  const outfit={trouserStyle:pants.cut,outfitCode:data};
  const fabric=top.color && rgb(top.color);
  if (top.style!=="suit") outfit.top={style:top.style,fabric};
  else if (fabric) outfit.jacket=fabric;
  if (pants.color) outfit.trousers=rgb(pants.color);
  return outfit;
}
