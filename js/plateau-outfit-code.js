import { customCodeLimit, readCustomOutfit } from "./plateau-custom-outfit-code.js?v=1";

export const codeLimit=customCodeLimit;
const styles=["suit","tee","shirt","hoodie","jacket","coat","sweater","vest"];
const cuts=["straight","slim","wide","tapered","flare","cargo"];
const patterns=["solid","stripes","horizontal","checks","plaid","dots","camo"];
const fabrics=["cotton","denim","knit","leather","nylon","linen"];
const necklines=["round","v","collar","high","square","turtleneck"];
const closures=["none","buttons","zip"];
const openings=["closed","half","open"];
const sleeveFits=["regular","slim","loose"];
const cuffs=["plain","rolled","ribbed"];
const pockets=["chestLeft","chestRight","waistLeft","waistRight","pouch"];
const sidePockets=["left","right"];
const waistbands=["plain","elastic","drawstring","belt"];

export const outfitPrompt=`添付写真の服を、関内試作版の主人公用の衣装データにしてください。

出力形式は機械読み取り用のJSONです。返信の最初の文字は {、最後は } にしてください。JSONオブジェクトを1個だけ出力し、コードブロック、説明、コメント、末尾カンマは付けないでください。キーと文字列は必ず半角の二重引用符 "（U+0022）で囲んでください。曲がった引用符 “ ”、全角の引用符 ＂、一重引用符は使いません。送信前に JSON.parse で読める構文か確認してください。

{"version":1,"top":{"style":"jacket","color":"#375674","fabric":"denim","wash":0.4,"stitch":"#AC8862","sleeves":85,"cuff":"rolled","neckline":"collar","closure":"buttons","hardwareColor":"#AD9575","opening":"open","pockets":["chestLeft","chestRight"],"inner":{"color":"#EBE6DE","neckline":"round"}},"pants":{"cut":"cargo","color":"#4A5037","fabric":"cotton","cargoPockets":["left","right"],"hem":"rolled","length":-5}}

写真から、袖の長さと太さ、袖口、襟、前の開き具合、中に見える服、ポケットの位置、上着とパンツの丈、柄の向きを読み取ってください。キーと値の綴りは下記に合わせます。顔・体格・背景は無視します。見えない箇所は省略し、文字やロゴを補わないでください。布の色は影より明るい部分から判断してください。

version は 1。top と pants は必須。使用できるキーと値は以下だけです。
・top.style: suit（スーツ）、tee（Tシャツ）、shirt（シャツ）、hoodie（パーカー）、jacket（腰丈のジャケット）、coat（長いコート）、sweater（セーター）、vest（袖なしベスト）
・top.color、pants.color、accent、print.color: #RRGGBB 形式の色。照明や影を除いた布の色を見積もる。
・top と pants の fabric: cotton（綿）、denim（デニム）、knit（ニット）、leather（革）、nylon（ナイロン）、linen（麻）。wash は色落ちの強さ 0〜1。stitch は目立つ縫い目の色 #RRGGBB。
・top.sleeves: 35〜100の整数。35は短い半袖、50は肘付近、70は七分袖、100は手首まで。vest では sleeves、sleeveFit、cuff を省略。
・top.sleeveFit: regular（標準）、slim（細い袖）、loose（ゆったりした袖）。top.cuff: plain（普通の袖口）、rolled（折り返し）、ribbed（リブ袖口）。
・top.length: -10〜14の整数。0はその服の標準丈。ウエストが見える短丈では負、腰を覆う長めの服では正。
・top.fit: -1〜1。-1は体に沿う、0は標準、1はゆったり。写真で判断できない場合は0。
・top.neckline: round（丸首）、v（Vネック）、collar（襟付き）、high（詰まった首元）、square（スクエアネック）、turtleneck（首を覆うタートルネック）。top.neckDepth: 0〜1。0は浅く、1は深い。省略で標準。
・top.closure: none（留め具なし）、buttons（ボタン）、zip（ファスナー）。top.hardwareColor: ボタンやファスナーの色 #RRGGBB。
・top.opening: closed（閉じている）、half（上だけ開いている）、open（裾まで開いている）。half と open は shirt、hoodie、jacket、coat、vest で使えます。turtleneck の場合は closed。
・top.inner: 前が開いて中の服が見える時だけ指定。{"color":"#EBE6DE","neckline":"round"} の形で、color は必須、neckline は round（丸首）、v（Vネック）、high（詰まった首元）。
・top.pockets: ポケット位置の配列。重複なしで chestLeft、chestRight、waistLeft、waistRight（着る人の左右）、pouch（閉じた服の中央のカンガルーポケット）の中から選ぶ。ポケットがないと分かる場合は []。前が開いている服に pouch は使えません。
・top と pants の pattern: solid（無地）、stripes（縦縞）、horizontal（横縞）、checks（格子）、plaid（多色のチェック）、dots（水玉）、camo（迷彩）。無地以外は accent（副色）を指定。plaid や camo の第3色を accent2 で指定できる。patternScale: 0.5〜2。0.5は細かい柄、2は大きい柄。
・top.print: 写真に明瞭な文字がある場合だけ追加。例 {"text":"TOKYO","color":"#FFFFFF","placement":"center"}。textは16文字以内、placementは center、left、right（着る人の左右）。
・pants.cut: straight（ストレート）、slim（細身）、wide（ワイド）、tapered（裾に向けて細くなる）、flare（膝下が広がる）、cargo（ゆとりのあるカーゴパンツ）。
・pants.width: -1〜1で cut の太さを微調整。slim を選んだら通常は0。pants.length: -14〜4の整数。0は靴の甲付近、-6は足首が少し出る丈、-14は大きく短い丈。
・pants.hem: plain（通常の裾）、rolled（折り返し）、ribbed（ゴムで絞った裾）。pants.cargoPockets: 大腿側面ポケットの位置 ["left","right"]。cargo は省略すると左右に付き、[] で外せる。
・pants.waistband: plain（通常）、elastic（ゴム）、drawstring（ひも）、belt（ベルト）。pants.waistColor: ウエストやベルトの色 #RRGGBB。
・suit は既存のスーツの形を使用し、上着には色と生地の指定を反映します。襟や留め方まで指定する場合は jacket を選んでください。

top.style と pants.cut 以外の衣装項目は省略できます。対応外の要素はキーを追加せず省略してください。出力は半角の二重引用符を使ったJSONオブジェクト1個だけです。`;

const isObject=value=>value!==null && typeof value==="object" && !Array.isArray(value);
const hasKeys=(value,keys)=>isObject(value) && Object.keys(value).every(key=>keys.includes(key));
const hex=value=>typeof value==="string" && /^#[0-9a-f]{6}$/i.test(value);
const optional=(value,valid)=>value===undefined || valid(value);
const range=(min,max,integer=false)=>value=>Number.isFinite(value) && value>=min && value<=max && (!integer || Number.isInteger(value));
const inList=options=>value=>options.includes(value);
const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
const fabricKeys=["color","fabric","wash","stitch","pattern","patternScale","accent","accent2"];
const validFabric=part=>optional(part.color,hex) && optional(part.fabric,inList(fabrics)) &&
  optional(part.wash,range(0,1)) && optional(part.stitch,hex) && optional(part.accent,hex) &&
  optional(part.accent2,hex) && optional(part.pattern,inList(patterns)) &&
  optional(part.patternScale,range(.5,2)) && (!part.pattern || part.pattern==="solid" || hex(part.accent));
const validPocketList=(value,allowed)=>Array.isArray(value) && value.length<=allowed.length &&
  value.every(inList(allowed)) && new Set(value).size===value.length;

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
  if (data?.version===2) return readCustomOutfit(data);
  if (!hasKeys(data,["version","top","pants"]) || data.version!==1 ||
      !hasKeys(data.top,[...fabricKeys,"style","sleeves","sleeveFit","cuff","length","fit","neckline","neckDepth","closure","hardwareColor","opening","inner","pockets","print"]) ||
      !hasKeys(data.pants,[...fabricKeys,"cut","width","length","hem","cargoPockets","waistband","waistColor"])) throw new Error("対応していない衣装コードです。");
  const {top,pants}=data;
  const isOpen=top.opening==="half" || top.opening==="open";
  if (!optional(top.opening,inList(openings)) || !optional(top.sleeveFit,inList(sleeveFits)) ||
      !optional(top.cuff,inList(cuffs)) || (isOpen && !["shirt","hoodie","jacket","coat","vest"].includes(top.style)) ||
      (isOpen && top.neckline==="turtleneck")) {
    throw new Error("袖や前開きの指定を確認してください。");
  }
  if (top.inner!==undefined && (!isOpen || !hasKeys(top.inner,["color","neckline"]) || !hex(top.inner.color) ||
      !optional(top.inner.neckline,inList(["round","v","high"])))) throw new Error("インナーの指定を確認してください。");
  if (top.pockets!==undefined && (!validPocketList(top.pockets,pockets) ||
      (isOpen && top.pockets.includes("pouch")))) throw new Error("ポケットの位置を確認してください。");
  if (!optional(pants.cargoPockets,value=>validPocketList(value,sidePockets)) || !optional(pants.hem,inList(cuffs)) ||
      !optional(pants.waistband,inList(waistbands)) || !optional(pants.waistColor,hex)) throw new Error("パンツのポケット・裾・ウエストの指定を確認してください。");
  const print=top.print;
  if (print!==undefined && (!hasKeys(print,["text","color","placement"]) ||
      typeof print.text!=="string" || !/^[\p{L}\p{N} .&+!?'-]{1,16}$/u.test(print.text) || !print.text.trim() ||
      !hex(print.color) || !["center","left","right"].includes(print.placement))) throw new Error("プリントの指定を確認してください。");
  if (!styles.includes(top.style) || !cuts.includes(pants.cut) || !validFabric(top) || !validFabric(pants) ||
      !optional(top.sleeves,range(35,100,true)) ||
      !optional(top.length,range(-10,14,true)) || !optional(top.fit,range(-1,1)) ||
      !optional(top.neckline,inList(necklines)) || !optional(top.neckDepth,range(0,1)) ||
      !optional(top.closure,inList(closures)) || !optional(top.hardwareColor,hex) ||
      !optional(pants.width,range(-1,1)) ||
      !optional(pants.length,range(-14,4,true))) throw new Error("服の種類・色・寸法に対応範囲外の指定があります。");
  const outfit={trouserStyle:pants.cut,outfitCode:data};
  const fabric=top.color && rgb(top.color);
  if (top.style!=="suit") outfit.top={style:top.style,fabric};
  else if (fabric) outfit.jacket=fabric;
  if (pants.color) outfit.trousers=rgb(pants.color);
  return outfit;
}
