// genko_core.js — 会社カルテ1枚から、求人原稿の「決まっている部分」を組み立てる
// 機械が決めるのはここまで。読ませる文（自社の魅力）はAIに書かせ、戻ってきたものを機械で点検します
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GenkoCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  function hi(d) {
    const z = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  // 明示事項の「本体」。3つの媒体の形はこの同じ材料から作ります
  function meiji(k) {
    const b = k.募集, c = k.会社;
    const yuuki = b.契約期間 && b.契約期間.期間の定め !== 'なし';
    const rows = [
      ['業務内容', `（雇入れ直後）${b.業務内容_雇入れ直後}　（変更の範囲）${b.業務内容_変更の範囲}`],
      ['契約期間', yuuki
        ? `期間の定めあり（${b.契約期間.開始}〜${b.契約期間.終了}）／契約の更新 ${b.契約期間.更新の基準 ? '有（' + b.契約期間.更新の基準 + '）' : '無'}${b.契約期間.更新上限 ? '／' + b.契約期間.更新上限 : ''}`
        : `期間の定めなし（${b.雇用形態}）`],
      ['試用期間', b.試用期間 && b.試用期間.あり
        ? `試用期間あり（${b.試用期間.期間}${b.試用期間['期間中の条件の違い'] ? '／' + b.試用期間['期間中の条件の違い'] : ''}）`
        : '試用期間なし'],
      ['就業場所', `（雇入れ直後）${b.就業場所_雇入れ直後}　（変更の範囲）${b.就業場所_変更の範囲}`],
      ['就業時間', b.就業時間],
      ['休憩時間', b.休憩時間],
      ['休日', b.休日],
      ['時間外労働', b.時間外労働 && b.時間外労働.あり
        ? `あり（月平均${b.時間外労働.月平均}）`
        : 'なし'],
      ['賃金', chingin(b.賃金)],
      ['加入保険', b.加入保険],
      ['受動喫煙防止措置', c.受動喫煙防止措置],
      ['募集者の氏名または名称', c['募集者の氏名または名称'] || c.名称],
    ];
    if (b.雇用形態 === '派遣労働者') rows.push(['雇用形態', '派遣労働者として雇用します']);
    return rows;
  }

  function chingin(c) {
    if (!c) return '';
    // 不具合1の直し: 基本給が「月給21万円〜」のように形態から始まっていると「月給 月給21万円〜」になっていた
    let s = String(c.基本給 || '').startsWith(c.形態) ? String(c.基本給) : `${c.形態} ${c.基本給}`;
    if (c.固定残業代 && c.固定残業代.あり) {
      s += `／(1) 基本給 ${c.固定残業代.基本給}（(2)の手当を除く額）`;
      s += `／(2) ${c.固定残業代.手当名}（時間外労働の有無に関わらず、${c.固定残業代.時間}分の時間外手当として${c.固定残業代.金額}を支給）`;
      s += `／(3) ${c.固定残業代.時間}を超える時間外労働分についての割増賃金は追加で支給`;
    }
    if (c.諸手当) s += `／諸手当: ${c.諸手当}`;
    if (c.賞与) s += `／賞与: ${c.賞与}`;
    if (c.昇給) s += `／昇給: ${c.昇給}`;
    return s;
  }

  // 1. ハローワーク求人票にそのまま写せる形（項目名＋値の並び）
  function hellowork(k, kyou) {
    const L = [];
    L.push(`【求人票に写す項目】${k.会社.名称}／${k.募集.職種名}`);
    L.push(`${kyou}現在の条件です。`);
    L.push('');
    for (const [na, v] of meiji(k)) L.push(`${na}: ${v}`);
    L.push('');
    L.push(`必要な経験: ${k.募集.必要な経験}`);
    L.push(`必要な資格: ${k.募集.必要な資格}`);
    L.push(`選考の流れ: ${k.募集.選考の流れ.join(' → ')}`);
    L.push(`応募の窓口: ${k.募集.応募の窓口}（${k.募集.連絡がつく時間}）`);
    L.push('');
    L.push('年齢: 不問');
    L.push('性別: 不問');
    return L.join('\n');
  }

  // 2. 求人サイト向け（見出し＋本文。読ませる文はAIが入れる場所を空けておく）
  function site(k, kyou, yomase) {
    const L = [];
    L.push(`${k.募集.職種名}（${k.募集.雇用形態}）／${k.会社.名称}`);
    L.push('');
    L.push('■ この仕事のこと');
    L.push(yomase && yomase.shigoto ? yomase.shigoto : '（ここに読ませる文が入ります）');
    L.push('');
    L.push('■ 入ってからの1日');
    L.push(yomase && yomase.ichinichi ? yomase.ichinichi : '（ここに読ませる文が入ります）');
    L.push('');
    L.push('■ 正直に言っておくこと');
    for (const w of k.自社の素材.正直に言う弱み) L.push(`・${w}`);
    L.push('');
    L.push('■ 条件');
    L.push(`${kyou}現在の条件です。`);
    for (const [na, v] of meiji(k)) L.push(`・${na}: ${v}`);
    L.push('');
    L.push('■ 選考');
    L.push(`${k.募集.選考の流れ.join(' → ')}`);
    L.push(`応募の窓口: ${k.募集.応募の窓口}（${k.募集.連絡がつく時間}）`);
    L.push('年齢・性別は不問です。');
    return L.join('\n');
  }

  // 3. 自社サイト向け（短く・1画面で読める形）
  function jisha(k, kyou, yomase) {
    const L = [];
    L.push(`# ${k.募集.職種名}を募集しています`);
    L.push('');
    L.push(yomase && yomase.mijikai ? yomase.mijikai : '（ここに読ませる文が入ります）');
    L.push('');
    L.push('## 働く条件');
    L.push(`${kyou}現在の条件です。`);
    L.push('');
    L.push('| 項目 | 内容 |');
    L.push('|---|---|');
    for (const [na, v] of meiji(k)) L.push(`| ${na} | ${v} |`);
    L.push('');
    L.push('## 応募の前に知っておいてほしいこと');
    for (const w of k.自社の素材.正直に言う弱み) L.push(`- ${w}`);
    L.push('');
    L.push('## 応募の仕方');
    L.push(`${k.募集.応募の窓口}までご連絡ください（${k.募集.連絡がつく時間}）。`);
    L.push(`選考は ${k.募集.選考の流れ.join(' → ')} の順で進みます。`);
    L.push('');
    L.push('年齢・性別は不問です。');
    return L.join('\n');
  }

  return { meiji, chingin, hellowork, site, jisha, hi };
});
