// henshin_core.js — 応募者へ返す文を、カルテ1枚と応募者1人の情報から組み立てる
// 「いつ・誰が・どの段階か」で文面が変わる部分だけを機械で決めています
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HenshinCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  const YOUBI = ['日', '月', '火', '水', '木', '金', '土'];

  function hidzuke(d) {
    return `${d.getMonth() + 1}月${d.getDate()}日（${YOUBI[d.getDay()]}）`;
  }

  // 平日だけを数えて、n営業日あとの日付を返す（土日は飛ばす。祝日は入力で渡す）
  function eigyoubi(kijun, n, shukujitsu) {
    const kyuu = new Set(shukujitsu || []);
    const d = new Date(kijun.getTime());
    let nokori = n;
    while (nokori > 0) {
      d.setDate(d.getDate() + 1);
      const w = d.getDay();
      const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (w !== 0 && w !== 6 && !kyuu.has(s)) nokori--;
    }
    return d;
  }

  // 面接の候補日を3つ作る。基準日から n営業日あと以降で、指定の時間帯から順に取る
  function kouhobi(kijun, opt) {
    opt = opt || {};
    const hajime = opt.hajime == null ? 3 : opt.hajime;   // 中3営業日あけてから
    const jikan = opt.jikan || ['10:00', '14:00', '16:00'];
    const shukujitsu = opt.shukujitsu || [];
    const out = [];
    let d = eigyoubi(kijun, hajime, shukujitsu);
    let i = 0;
    while (out.length < 3) {
      out.push({ d: new Date(d.getTime()), jikan: jikan[i % jikan.length] });
      d = eigyoubi(d, 1, shukujitsu);
      i++;
    }
    return out;
  }

  function sei(ouboshaMei) {
    return String(ouboshaMei || '').trim();
  }

  // 段階ごとの文面。差し込むのは カルテ / 応募者 / 日付 の3つだけ
  function bunmen(shurui, k, o, kijun, opt) {
    const c = k.会社, b = k.募集;
    const na = sei(o.氏名);
    const mado = b.応募の窓口;
    const tanto = o.担当者 || '採用担当';
    const sign = [
      '',
      '---',
      `${c.名称}　${tanto}`,
      `${c.所在地}`,
      `受付時間: ${b.連絡がつく時間}`,
    ].join('\n');

    if (shurui === '受付') {
      const henji = hidzuke(eigyoubi(kijun, 3, opt && opt.shukujitsu));
      return {
        kenmei: `【${c.名称}】ご応募ありがとうございます（${b.職種名}）`,
        honbun: [
          `${na} 様`,
          '',
          `${c.名称}の${tanto}です。`,
          `${b.職種名}へのご応募をいただき、ありがとうございます。`,
          '',
          `書類を確認し、${henji}までに結果をご連絡します。`,
          `それより早くご連絡できる場合もあります。`,
          '',
          `選考は ${b.選考の流れ.join(' → ')} の順で進みます。`,
          `ご質問があれば、このメールにそのまま返信してください。`,
        ].join('\n') + sign,
      };
    }

    if (shurui === '書類通過・日程調整') {
      const kouho = kouhobi(kijun, opt);
      const lines = kouho.map((x, i) => `${i + 1}. ${hidzuke(x.d)} ${x.jikan}〜（所要1時間ほど）`);
      return {
        kenmei: `【${c.名称}】書類選考の結果と、面接の日程について`,
        honbun: [
          `${na} 様`,
          '',
          `${c.名称}の${tanto}です。`,
          `書類を確認しました。ぜひ一度お会いしたいので、面接のご案内をします。`,
          '',
          `下の3つの中からご都合のよい番号をお知らせください。`,
          ...lines,
          `合わない場合は、ご都合のよい日を2つほど書いて返信してください。`,
          '',
          `場所: ${b.就業場所_雇入れ直後}`,
          `当日は工場の中もご案内します。動きやすい服装でお越しください。`,
          `持ち物は特にありません。`,
        ].join('\n') + sign,
      };
    }

    if (shurui === '日程の確定') {
      return {
        kenmei: `【${c.名称}】面接の日程が決まりました（${o.kettei || ''}）`,
        honbun: [
          `${na} 様`,
          '',
          `${c.名称}の${tanto}です。`,
          `面接の日程を次のとおり確定しました。`,
          '',
          `日時: ${o.kettei || ''}`,
          `場所: ${b.就業場所_雇入れ直後}`,
          `所要: 1時間ほど（工場のご案内を含みます）`,
          '',
          `当日お越しになれない場合は、${b.連絡がつく時間}の間に${mado}までご連絡ください。`,
          `道に迷った場合も同じ窓口へご連絡ください。`,
        ].join('\n') + sign,
      };
    }

    if (shurui === 'お見送り') {
      return {
        kenmei: `【${c.名称}】選考結果のご連絡（${b.職種名}）`,
        honbun: [
          `${na} 様`,
          '',
          `${c.名称}の${tanto}です。`,
          `${b.職種名}の選考にご応募いただき、ありがとうございました。`,
          '',
          `社内で検討しましたが、今回は採用を見送らせていただくことになりました。`,
          `お時間をいただいたことに、あらためてお礼を申し上げます。`,
          '',
          `いただいた書類は、${o.shobun || '責任をもって破棄します'}。`,
          `${na} 様のこれからのご活躍をお祈りしています。`,
        ].join('\n') + sign,
      };
    }

    if (shurui === '内定') {
      return {
        kenmei: `【${c.名称}】採用のご連絡（${b.職種名}）`,
        honbun: [
          `${na} 様`,
          '',
          `${c.名称}の${tanto}です。`,
          `先日の面接をふまえ、${na} 様を採用したいと考えています。`,
          '',
          `入社の日や条件については、労働条件通知書をお渡ししてご説明します。`,
          `求人でお知らせした条件から変わる点がある場合は、その場で必ずお伝えします。`,
          '',
          `つきましては、${b.連絡がつく時間}の間に一度お電話をいただけますか。`,
          `${mado}までお願いします。`,
          '',
          `ご不明な点があれば、このメールに返信していただいても構いません。`,
        ].join('\n') + sign,
      };
    }

    if (shurui === '条件の変更') {
      return {
        kenmei: `【${c.名称}】ご提示した条件の変更について`,
        honbun: [
          `${na} 様`,
          '',
          `${c.名称}の${tanto}です。`,
          `先にお知らせした条件のうち、次の点が変わります。お詫びして訂正します。`,
          '',
          `変わる項目: ${o.kawaru || ''}`,
          `変更前: ${o.mae || ''}`,
          `変更後: ${o.ato || ''}`,
          `理由: ${o.riyuu || ''}`,
          '',
          `この内容でよろしいかどうか、ご返信をお願いします。`,
          `お受けになれない場合は、その旨をそのままお知らせください。選考に不利にはなりません。`,
        ].join('\n') + sign,
      };
    }

    if (shurui === 'スカウト') {
      return {
        kenmei: `【${c.名称}】${b.職種名}のお仕事のご案内`,
        honbun: [
          `${na} 様`,
          '',
          `はじめてご連絡します。${c.名称}の${tanto}です。`,
          `${c.所在地}で${c.事業}をしている、社員${c.社員数}人の会社です。`,
          '',
          `${o.riyuu_scout || '登録情報を見てご連絡しました'}。`,
          '',
          `いまお願いしたいのは、${b.業務内容_雇入れ直後}です。`,
          `条件は 月給${String(b.賃金.基本給).replace(/^月給/, '')}、${b.休日}、${b.就業時間}です。`,
          `${b.時間外労働.あり ? `時間外労働は月平均${b.時間外労働.月平均}あります。` : '時間外労働はありません。'}`,
          '',
          `先に正直に書いておきます。`,
          ...k.自社の素材.正直に言う弱み.map(w => `・${w}`),
          '',
          `ご興味があれば、まず工場を見に来るだけでも構いません。`,
          `このメールに返信してください。お断りの返信も不要です。`,
        ].join('\n') + sign,
      };
    }

    throw new Error('知らない種類です: ' + shurui);
  }

  const SHURUI = ['受付', '書類通過・日程調整', '日程の確定', 'お見送り', '内定', '条件の変更', 'スカウト'];

  return { bunmen, kouhobi, eigyoubi, hidzuke, SHURUI };
});
