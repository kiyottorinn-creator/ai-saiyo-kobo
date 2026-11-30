// karte_core.js — 原稿を点検する前に、入れたカルテそのものを点検する
// 素のAIに丸投げした実験で、AIが3回とも「残業時間の数字が合いません」と指摘してきました。
// こちらの点検はそれを見ていませんでした。言われて足したのがこのファイルです。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KarteCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  function suuji(s) {
    const m = String(s || '').match(/(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) : null;
  }

  // カルテに無いと原稿が作れない欄（明示事項に対応する分）
  const HISSU = [
    ['会社.名称', k => k.会社 && k.会社.名称],
    ['会社.受動喫煙防止措置', k => k.会社 && k.会社.受動喫煙防止措置],
    ['募集.職種名', k => k.募集 && k.募集.職種名],
    ['募集.業務内容_雇入れ直後', k => k.募集 && k.募集.業務内容_雇入れ直後],
    ['募集.業務内容_変更の範囲', k => k.募集 && k.募集.業務内容_変更の範囲],
    ['募集.就業場所_雇入れ直後', k => k.募集 && k.募集.就業場所_雇入れ直後],
    ['募集.就業場所_変更の範囲', k => k.募集 && k.募集.就業場所_変更の範囲],
    ['募集.就業時間', k => k.募集 && k.募集.就業時間],
    ['募集.休憩時間', k => k.募集 && k.募集.休憩時間],
    ['募集.休日', k => k.募集 && k.募集.休日],
    ['募集.加入保険', k => k.募集 && k.募集.加入保険],
    ['募集.賃金.基本給', k => k.募集 && k.募集.賃金 && k.募集.賃金.基本給],
    ['募集.契約期間.期間の定め', k => k.募集 && k.募集.契約期間 && k.募集.契約期間['期間の定め']],
  ];

  function tenken(k) {
    const kake = [], mujun = [], kakunin = [];

    for (const [na, f] of HISSU) {
      let v = null;
      try { v = f(k); } catch (e) { v = null; }
      if (v === undefined || v === null || v === '') kake.push(na);
    }

    // --- 矛盾1: 時間外労働の月平均と、働き方の事実に書いた月別の残業が合うか
    const heikin = k.募集 && k.募集.時間外労働 && suuji(k.募集.時間外労働.月平均);
    const jijitsu = ((k.自社の素材 && k.自社の素材.働き方の事実) || []).join(' ');
    // 不具合4の直し: 「か」を省略可にしていたので「繁忙期は3月と9月で」の「3月」を
    // 「3か月」と読んでしまい、年平均を13.8時間と出していた（正しくは12.5時間）。「か月」を必須にする
    const han = jijitsu.match(/繁忙期[^。]*?(\d+)\s*か月[^。]*?月平均\s*(\d+)\s*時間[^。]*?それ以外[^。]*?月平均\s*(\d+)\s*時間/);
    if (heikin != null && han) {
      const tsuki = Number(han[1]), takai = Number(han[2]), hikui = Number(han[3]);
      const nen = (takai * tsuki + hikui * (12 - tsuki)) / 12;
      if (Math.abs(nen - heikin) >= 1) {
        mujun.push({
          doko: '募集.時間外労働.月平均 と 自社の素材.働き方の事実',
          naka: `月平均は${heikin}時間と書いてありますが、月別の数字（${tsuki}か月が${takai}時間、残り${12 - tsuki}か月が${hikui}時間）から計算すると年平均は${nen.toFixed(1)}時間です`,
          naosu: 'どちらかに合わせる。月別で出すなら、月平均の欄も同じ計算に直す。繁忙期だけ別に書くなら、原稿にも両方を載せる',
        });
      }
    }

    // --- 矛盾2: 年間休日の日数と、休日の書き方
    const nenkan = (jijitsu.match(/年間休日\s*は?\s*(\d+)\s*日/) || [])[1];
    const kyuujitsu = (k.募集 && k.募集.休日) || '';
    if (nenkan && /土曜|土日/.test(kyuujitsu)) {
      const n = Number(nenkan);
      if (n < 104) mujun.push({
        doko: '募集.休日 と 自社の素材.働き方の事実',
        naka: `土日休みと書いてありますが、年間休日が${n}日です。土日だけで年104日前後になります`,
        naosu: '年間休日の数え方（会社カレンダーで出勤する土曜があるか）を確認する',
      });
    }

    // --- 人が決める1: 試用期間中の賃金が、本採用の下限より低いか
    const shiyou = k.募集 && k.募集.試用期間;
    if (shiyou && shiyou.あり && shiyou['期間中の条件の違い']) {
      const a = suuji(shiyou['期間中の条件の違い']);
      const b = suuji(k.募集.賃金 && k.募集.賃金.基本給);
      if (a != null && b != null && a < b) kakunin.push({
        doko: '募集.試用期間.期間中の条件の違い',
        naka: `試用期間中が${a}万円、本採用後の下限が${b}万円で、試用期間中のほうが低いです`,
        naosu: '賃金の欄で2つを分けて書く（低いことを隠すと、後で「聞いていない」になります）。最低賃金を下回っていないかも確認する',
      });
    }

    // --- 人が決める2: 就業場所の変更の範囲が広すぎないか（間接差別の確認）
    const basho = (k.募集 && k.募集.就業場所_変更の範囲) || '';
    if (/全国|日本全国|全事業所/.test(basho)) kakunin.push({
      doko: '募集.就業場所_変更の範囲',
      naka: '変更の範囲が全国になっています',
      naosu: '転居を伴う転勤に応じられることを実質の条件にすると、合理的な理由がない場合は男女雇用機会均等法第7条の間接差別に当たるおそれがあります。実際に動かす範囲まで狭められないか確認する',
    });

    // --- 人が決める3: 書かないと決めた言葉が、カルテ本体に混ざっていないか
    const kinshi = k.書かないと決めた言葉 || [];
    const honbun = JSON.stringify({ 会社: k.会社, 募集: k.募集, 自社の素材: k.自社の素材 });
    for (const w of kinshi) {
      if (honbun.includes(w)) kakunin.push({
        doko: 'カルテ本体',
        naka: `「書かないと決めた言葉」に入れた「${w}」が、カルテの中に書かれています`,
        naosu: 'カルテ側から消す。残しておくと、AIがそこから拾って原稿に戻します',
      });
    }

    return {
      kake, mujun, kakunin,
      ok: kake.length === 0 && mujun.length === 0,
      kazu: { kake: kake.length, mujun: mujun.length, kakunin: kakunin.length },
    };
  }

  return { tenken, HISSU };
});
