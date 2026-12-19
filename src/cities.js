/* Label shortcuts, not a time-zone database. Intl provides every clock. */
(function(root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(require("./engine.js"));
  else root.WheelCities = factory(root.Weekwheel);
})(globalThis, function(E) {
  "use strict";
  const table = `Asia/Shanghai|上海|Shanghai|北京 Beijing beijing shanghai 深圳 Shenzhen 广州 Guangzhou 杭州 Hangzhou 南京 Nanjing 成都 Chengdu 重庆 Chongqing 中国 China
Asia/Kolkata|班加罗尔|Bengaluru|Bangalore 加尔各答 Kolkata Calcutta 印度 India Delhi New Delhi 德里 孟买 Mumbai Hyderabad
Europe/London|伦敦|London|英国 UK Edinburgh 爱丁堡 Manchester lundun
America/New_York|纽约|New York|Boston 波士顿 Washington 华盛顿 Miami 迈阿密 Eastern
America/Los_Angeles|洛杉矶|Los Angeles|旧金山 San Francisco 湾区 Seattle 西雅图 San Jose California Pacific
Asia/Tokyo|东京|Tokyo|日本 Japan Osaka 大阪 dongjing
Asia/Singapore|新加坡|Singapore|Singapore
Asia/Hong_Kong|香港|Hong Kong|Hongkong
Asia/Taipei|台北|Taipei|Taiwan 台湾
Asia/Macau|澳门|Macau|Macao
Asia/Seoul|首尔|Seoul|韩国 Korea
Asia/Kathmandu|加德满都|Kathmandu|Nepal 尼泊尔 Katmandu
Asia/Bangkok|曼谷|Bangkok|Thailand 泰国
Asia/Ho_Chi_Minh|胡志明市|Ho Chi Minh City|Saigon Hanoi 越南 河内 胡志明
Asia/Manila|马尼拉|Manila|菲律宾 Philippines
Asia/Yangon|仰光|Yangon|Rangoon Myanmar 缅甸
Asia/Jakarta|雅加达|Jakarta|印度尼西亚 印尼 Indonesia
Asia/Makassar|望加锡|Makassar|Bali 巴厘岛
Asia/Kuala_Lumpur|吉隆坡|Kuala Lumpur|Malaysia 马来西亚
Asia/Colombo|科伦坡|Colombo|Sri Lanka 斯里兰卡
Asia/Dhaka|达卡|Dhaka|Bangladesh 孟加拉国
Asia/Karachi|卡拉奇|Karachi|Pakistan 巴基斯坦
Asia/Dubai|迪拜|Dubai|UAE Abu Dhabi 阿联酋
Asia/Riyadh|利雅得|Riyadh|沙特 Saudi Arabia
Asia/Qatar|多哈|Doha|Qatar 卡塔尔
Asia/Tehran|德黑兰|Tehran|Iran 伊朗
Asia/Jerusalem|耶路撒冷|Jerusalem|Tel Aviv 特拉维夫
Asia/Kabul|喀布尔|Kabul|Afghanistan
Asia/Urumqi|乌鲁木齐|Ürümqi|Urumqi
Asia/Almaty|阿拉木图|Almaty|Kazakhstan 哈萨克斯坦
Asia/Tashkent|塔什干|Tashkent|Uzbekistan
Asia/Tbilisi|第比利斯|Tbilisi|Georgia
Europe/Paris|巴黎|Paris|法国 France
Europe/Berlin|柏林|Berlin|德国 Germany Munich 慕尼黑
Europe/Madrid|马德里|Madrid|西班牙 Spain Barcelona 巴塞罗那
Europe/Lisbon|里斯本|Lisbon|Portugal 葡萄牙
Europe/Dublin|都柏林|Dublin|Ireland 爱尔兰
Europe/Amsterdam|阿姆斯特丹|Amsterdam|Netherlands 荷兰
Europe/Brussels|布鲁塞尔|Brussels|Belgium 比利时
Europe/Rome|罗马|Rome|Italy 意大利 Milan 米兰
Europe/Zurich|苏黎世|Zürich|Switzerland 瑞士
Europe/Vienna|维也纳|Vienna|Austria 奥地利
Europe/Prague|布拉格|Prague|Czechia
Europe/Warsaw|华沙|Warsaw|Poland 波兰
Europe/Stockholm|斯德哥尔摩|Stockholm|Sweden 瑞典
Europe/Copenhagen|哥本哈根|Copenhagen|Denmark 丹麦
Europe/Oslo|奥斯陆|Oslo|Norway 挪威
Europe/Helsinki|赫尔辛基|Helsinki|Finland 芬兰
Europe/Athens|雅典|Athens|Greece 希腊
Europe/Kyiv|基辅|Kyiv|Kiev Ukraine 乌克兰
Europe/Moscow|莫斯科|Moscow|Russia 俄罗斯
Europe/Istanbul|伊斯坦布尔|Istanbul|Türkiye Turkey 土耳其
Atlantic/Reykjavik|雷克雅未克|Reykjavík|Iceland 冰岛
Africa/Cairo|开罗|Cairo|Egypt 埃及
Africa/Casablanca|卡萨布兰卡|Casablanca|Morocco 摩洛哥
Africa/Nairobi|内罗毕|Nairobi|Kenya 肯尼亚
Africa/Lagos|拉各斯|Lagos|Nigeria 尼日利亚
Africa/Johannesburg|约翰内斯堡|Johannesburg|Cape Town 开普敦 South Africa 南非
Africa/Accra|阿克拉|Accra|Ghana 加纳
Africa/Addis_Ababa|亚的斯亚贝巴|Addis Ababa|Ethiopia
America/Toronto|多伦多|Toronto|Canada 加拿大 Montreal 蒙特利尔
America/Vancouver|温哥华|Vancouver|Canada 加拿大
America/Edmonton|埃德蒙顿|Edmonton|Calgary
America/St_Johns|圣约翰斯|St. John's|Newfoundland 纽芬兰
America/Halifax|哈利法克斯|Halifax|Nova Scotia
America/Chicago|芝加哥|Chicago|Central Dallas Austin 休斯顿 Houston
America/Denver|丹佛|Denver|Colorado Mountain
America/Phoenix|凤凰城|Phoenix|Arizona
America/Anchorage|安克雷奇|Anchorage|Alaska 阿拉斯加
America/Mexico_City|墨西哥城|Mexico City|Mexico
America/Sao_Paulo|圣保罗|São Paulo|Brazil 巴西 Rio de Janeiro 里约
America/Argentina/Buenos_Aires|布宜诺斯艾利斯|Buenos Aires|Argentina 阿根廷
America/Santiago|圣地亚哥|Santiago|Chile 智利
America/Bogota|波哥大|Bogotá|Colombia 哥伦比亚
America/Lima|利马|Lima|Peru 秘鲁
America/Panama|巴拿马|Panama|Panama
America/Costa_Rica|圣何塞|San José|Costa Rica 哥斯达黎加
Australia/Sydney|悉尼|Sydney|Australia 澳大利亚
Australia/Melbourne|墨尔本|Melbourne|Victoria
Australia/Brisbane|布里斯班|Brisbane|Queensland
Australia/Adelaide|阿德莱德|Adelaide|South Australia
Australia/Perth|珀斯|Perth|Western Australia
Australia/Darwin|达尔文|Darwin|Northern Territory
Australia/Lord_Howe|豪勋爵岛|Lord Howe|Lord Howe Island
Pacific/Auckland|奥克兰|Auckland|New Zealand 新西兰 Wellington 惠灵顿
Pacific/Chatham|查塔姆群岛|Chatham Islands|Chatham
Pacific/Honolulu|檀香山|Honolulu|Hawaii 夏威夷
Pacific/Fiji|苏瓦|Suva|Fiji 斐济
Pacific/Apia|阿皮亚|Apia|Samoa 萨摩亚
Pacific/Kiritimati|基里蒂马蒂岛|Kiritimati|Kiribati 基里巴斯
UTC|协调世界时|UTC|GMT Universal`;
  const norm = text => text.normalize("NFD").toLowerCase().replace(/\p{Mark}/gu, "")
    .replace(/[\s_,.\/'’]/g, "");
  const byKey = new Map();
  function insert(zone, zh, en, keywords, native = false) {
    let key;
    try { key = native ? zone : E.canonical(zone); } catch { return; }
    if (byKey.has(key)) return;
    const simple = zone.split("/").at(-1).replaceAll("_", " ");
    byKey.set(key, {zone, zh: zh || simple, en: en || simple,
      direct: [zone, key, zh, en, simple].filter(Boolean).map(norm),
      tags: norm(keywords || "")});
  }
  table.split("\n").forEach(line => insert(...line.split("|")));
  if (typeof Intl.supportedValuesOf === "function") {
    for (const zone of Intl.supportedValuesOf("timeZone")) insert(zone, null, null, null, true);
  }
  const all = [...byKey.values()];
  // These common city labels share a clock with another indexed city. Keep the
  // chosen label as an editable name instead of silently renaming the person.
  const aliases = `Asia/Shanghai|北京|Beijing
Asia/Shanghai|深圳|Shenzhen
Asia/Shanghai|广州|Guangzhou
Asia/Shanghai|杭州|Hangzhou
Asia/Shanghai|成都|Chengdu
Asia/Shanghai|重庆|Chongqing
Asia/Shanghai|南京|Nanjing
Asia/Kolkata|新德里|New Delhi
Asia/Kolkata|孟买|Mumbai
Asia/Kolkata|加尔各答|Kolkata
America/Los_Angeles|旧金山|San Francisco
America/Los_Angeles|西雅图|Seattle
America/New_York|波士顿|Boston
America/New_York|华盛顿|Washington
America/New_York|迈阿密|Miami
Europe/Berlin|慕尼黑|Munich
Europe/London|爱丁堡|Edinburgh
Asia/Tokyo|大阪|Osaka`;
  for (const line of aliases.split("\n")) {
    const [zone, zh, en] = line.split("|");
    if (byKey.has(E.canonical(zone))) all.push({zone, zh, en, alias: true, direct: [zh, norm(en)], tags: ""});
  }
  function label(zone, lang) {
    const record = byKey.get(E.canonical(zone));
    return record ? record[lang] : zone.split("/").at(-1).replaceAll("_", " ");
  }
  function search(value, limit = 16) {
    if (typeof value !== "string" || value.length > 120) return [];
    const target = norm(value);
    const hits = [];
    for (const row of all) {
      const score = row.direct.includes(target) ? (row.alias ? -2 : 0)
        : row.direct.some(name => name.startsWith(target)) ? 1
        : row.direct.some(name => name.includes(target)) ? 2
        : row.tags.includes(target) ? 3 : -1;
      if (score !== -1) hits.push({score, row});
    }
    hits.sort((a, b) => a.score - b.score);
    const zone = value.trim();
    // An exact IANA name can work even when supportedValuesOf is missing.
    if (zone.includes("/") || /^(UTC|GMT)$/i.test(zone)) {
      try {
        const key = E.canonical(zone);
        if (!hits.some(h => E.canonical(h.row.zone) === key)) {
          const row = byKey.get(key) || {zone, en: label(zone, "en"), zh: label(zone, "zh")};
          hits.unshift({score: 0, row});
        }
      } catch { /* Normal while typing. */ }
    }
    return hits.slice(0, limit).map(h => h.row);
  }
  return Object.freeze({label, search, size: byKey.size});
});
