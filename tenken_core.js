// tenken_core.js — 求人原稿に「書かないといけない項目」が入っているかを機械で数える部分
// 出典: 厚生労働省リーフレット「募集時などに明示すべき労働条件が追加されます！」
//       （2024（令和6）年4月1日施行 改正職業安定法施行規則）の
//       「最低限明示しなければならない労働条件」の表をそのまま項目にしています
// ブラウザの見本ページと、手元の工房の両方から同じコードを呼びます
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TenkenCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  function narasu(s) {
    return String(s || '')
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/[　\s]+/g, ' ')
      .trim();
  }

  // hissu = 常に要る / haken = 派遣として雇う場合だけ要る
  // futatsu = 「雇入れ直後」と「変更の範囲」の2つを書かないといけない項目（2024年4月の追加分）
  const KOUMOKU = [
    { id: 'K01', na: '業務内容', hissu: true, futatsu: true,
      // 不具合5の直し: 「仕事内容」（「の」なし）を知らなかったので、AIの原稿を
      // 「業務内容が無い」と誤って数えていた。媒体やAIが使う言い方を足す
      pat: /(業務内容|仕事内容|仕事の内容|担当業務|職務内容|従事すべき業務)/,
      ato: /(雇入れ直後|入社直後|当初の業務)/, hen: /(変更の範囲|将来.{0,6}(業務|配置)|配置転換.{0,10}範囲)/,
      rei: '（雇入れ直後）金属プレス機の操作と寸法検査　（変更の範囲）製造部門の業務全般' },
    { id: 'K02', na: '契約期間', hissu: true,
      pat: /(契約期間|期間の定め|雇用期間)/,
      rei: '期間の定めなし（正社員）／期間の定めあり（2026年4月1日〜2027年3月31日）' },
    { id: 'K03', na: '試用期間', hissu: true,
      pat: /(試用期間|試用なし|試用期間なし)/,
      rei: '試用期間あり（3か月／期間中は月給18万円）' },
    { id: 'K04', na: '就業場所', hissu: true, futatsu: true,
      pat: /(就業場所|勤務地|勤務場所|就業の場所)/,
      ato: /(雇入れ直後|入社直後|当初の勤務)/, hen: /(変更の範囲|転勤.{0,8}範囲|異動.{0,8}範囲)/,
      rei: '（雇入れ直後）本社工場（埼玉県川口市領家3-12-7）　（変更の範囲）本社工場および川口市内の第二工場' },
    { id: 'K05', na: '就業時間', hissu: true,
      pat: /(就業時間|勤務時間|始業|労働時間)/,
      rei: '8:30〜17:30' },
    { id: 'K06', na: '休憩時間', hissu: true,
      pat: /(休憩)/,
      rei: '12:00〜13:00（60分）' },
    { id: 'K07', na: '休日', hissu: true,
      pat: /(休日|週休|年間休日)/,
      rei: '土曜、日曜、祝日（年末年始・夏季休暇あり・会社カレンダーによる）' },
    { id: 'K08', na: '時間外労働', hissu: true,
      pat: /(時間外労働|残業)/,
      rei: 'あり（月平均15時間）' },
    { id: 'K09', na: '賃金', hissu: true,
      pat: /(賃金|給与|月給|時給|日給|基本給)/,
      rei: '月給21万円〜26万円（試用期間中は月給18万円）' },
    { id: 'K10', na: '加入保険', hissu: true,
      pat: /(加入保険|社会保険|雇用保険|厚生年金|健康保険|各種保険)/,
      rei: '雇用保険、労災保険、厚生年金、健康保険' },
    { id: 'K11', na: '受動喫煙防止措置', hissu: true,
      pat: /(受動喫煙|屋内禁煙|喫煙|分煙)/,
      rei: '屋内禁煙（屋外に喫煙所あり）' },
    { id: 'K12', na: '募集者の氏名または名称', hissu: true,
      pat: /(株式会社|有限会社|合同会社|合資会社|募集者|事業者名|会社名)/,
      rei: '株式会社ミドリ金属加工' },
    { id: 'K13', na: '派遣労働者として雇用する旨', hissu: false, haken: true,
      pat: /(派遣労働者として雇用|雇用形態\s*[:：]?\s*派遣労働者)/,
      rei: '雇用形態：派遣労働者' },
  ];

  // 更新の基準は「期間の定めあり」のときだけ要る（追加分の③）
  const KOUSHIN = {
    id: 'K02b', na: '契約を更新する場合の基準（更新上限を含む）',
    pat: /(契約の更新|更新の基準|更新上限|通算契約期間|更新回数)/,
    rei: '契約の更新 有（契約期間満了時の業務量、勤務成績により判断）／通算契約期間は4年を上限とする',
  };

  // 掲載時点の明示（リーフレットの注記: 掲載した時点を明示するなど、正確かつ最新の内容に保つ義務）
  const KEISAI = {
    id: 'K14', na: '掲載時点の明示',
    pat: /(\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日\s*(現在|時点)|掲載日|更新日)/,
    rei: '2026年11月30日現在の条件です',
  };

  // honbun = 求人原稿の全文 / joken = { haken:true なら派遣, yuuki:true なら期間の定めあり }
  function tenken(honbun, joken) {
    joken = joken || {};
    const t = narasu(honbun);
    const kekka = [];

    for (const k of KOUMOKU) {
      if (k.haken && !joken.haken) continue;      // 派遣でなければ見ない
      const atta = k.pat.test(t);
      const row = { id: k.id, na: k.na, atta, kake: [] };
      if (!atta) row.kake.push('項目そのものが見つかりません');
      if (atta && k.futatsu) {
        // 2024年4月に追加された「雇入れ直後」と「変更の範囲」の2つ書きを見る
        if (!k.ato.test(t)) row.kake.push('「雇入れ直後」の分が見つかりません');
        if (!k.hen.test(t)) row.kake.push('「変更の範囲」の分が見つかりません');
      }
      row.ok = row.kake.length === 0;
      row.rei = k.rei;
      kekka.push(row);
    }

    if (joken.yuuki) {
      const atta = KOUSHIN.pat.test(t);
      kekka.push({ id: KOUSHIN.id, na: KOUSHIN.na, atta, ok: atta,
        kake: atta ? [] : ['期間の定めがある募集では必要な項目です（2024年4月に追加）'], rei: KOUSHIN.rei });
    }

    const atta14 = KEISAI.pat.test(t);
    kekka.push({ id: KEISAI.id, na: KEISAI.na, atta: atta14, ok: atta14,
      kake: atta14 ? [] : ['いつの条件かが書かれていません'], rei: KEISAI.rei });

    const kaketa = kekka.filter(r => !r.ok);
    return { kekka, zenbu: kekka.length, tsuuka: kekka.length - kaketa.length, kaketa };
  }

  // 媒体ごとの文字数の上限に収まっているか（上限の数字は媒体の仕様なので、使う人が直せる形にしています）
  function mojisuu(honbun, jougen) {
    const n = String(honbun || '').replace(/\s/g, '').length;
    return { kazu: n, jougen, ok: jougen == null ? true : n <= jougen };
  }

  return { narasu, tenken, mojisuu, KOUMOKU, KOUSHIN, KEISAI };
});
