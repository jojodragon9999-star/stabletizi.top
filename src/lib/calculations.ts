export const quotaCost = (price: number, gb: number, months: number) =>
  price / (gb * months);
export const estimate = (
  rate: number,
  hours: number,
  frequency: number,
  days: number,
  other: number,
) => ((rate * hours * frequency * 3600) / 8000) * days + other;
// Fail closed if a condition was not understood. The explicit fields are
// still editable, but a partial parse must never look like an exact match.
export function parseConditions(query: string) {
  let rest = query.normalize("NFKC").replace(/\s+/g, "");
  const fields: Record<string, string> = {};
  const error = (message: string) => ({ fields: {}, message });
  if (!rest) return { fields, message: "" };
  if (/[−–—-]\s*¥?\d/.test(rest))
    return error("金额与用量不能为负数，请检查输入。");
  const periods = (
    [
      ["q", /季付|季度|每季|一季|三个月/g],
      ["y", /年付|一年|每年|全年|年度/g],
      ["o", /一次性?|不限时|整包/g],
      ["m", /月付/g],
    ] as const
  ).filter(([, re]) => re.test(rest));
  if (periods.length > 1) return error("请一次选择一个付款周期。");
  const period = periods[0]?.[0];
  if (period) fields.period = period;
  const amounts = [...rest.matchAll(/¥\d+(?:\.\d+)?元?|\d+(?:\.\d+)?元/g)];
  const quotas = [...rest.matchAll(/(\d+(?:\.\d+)?)(TB?|GB?)(?![a-z])/gi)];
  if (amounts.length > 1 || quotas.length > 1)
    return error("有多个预算或流量数值，请分别填入下方条件。");
  if (amounts.length) {
    const value = amounts[0][0].replace(/[¥元]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) > 1e7)
      return error("预算最多保留两位小数，上限为一千万元。");
    const key =
      period === "o" || period === "q" || /单次|单笔/.test(rest)
        ? "once"
        : period === "y"
          ? "year"
          : "month";
    fields[key] = String(Number(value));
    rest = rest.replace(amounts[0][0], "");
  }
  if (quotas.length) {
    const [, value, u] = quotas[0],
      gb = Number(value) * (/^t/i.test(u) ? 1000 : 1);
    if (gb > 1e6 || Math.abs(gb * 100 - Math.round(gb * 100)) > 1e-6)
      return error("用量上限为一百万 GB，换算后最多保留两位小数。");
    fields.gb = String(Number(gb.toFixed(2)));
    rest = rest.replace(quotas[0][0], "");
  }
  if (periods[0]) rest = rest.replace(periods[0][1], "");
  if (/不限设备|不限制设备/.test(rest)) fields.device = "2";
  else if (/多设备|多台/.test(rest)) fields.device = "1";
  if (/第三方/.test(rest)) fields.client = "2";
  else if (/客户端/.test(rest)) fields.client = "1";
  const platform = /AI|流媒体|ChatGPT|Netflix|Disney\+?/i.test(rest);
  if (platform) fields.scene = "proof";
  else if (/办公|会议/.test(rest)) fields.scene = "office";
  else if (/视频|下载|学习/.test(rest)) fields.scene = "video";
  rest = rest.replace(
    /不限设备|不限制设备|多设备|多台设备|多台|第三方|自带|专属|客户端|兼容性|兼容|流媒体|AI|ChatGPT|Netflix|Disney\+?|办公|会议|视频|下载|学习|(?:已)?(?:验证|核验)|需要|必须|要求|需|支持|使用|能用|可用|每月|月均|单次|单笔|预算|流量|不超过|至少|最低|上限|价格|以内|套餐|的|或|和|[,、。+]/gi,
    "",
  );
  if (rest || !Object.keys(fields).length)
    return error("部分条件未能识别。请修改快速输入，或清空后用下方选项筛选。");
  return { fields, message: "" };
}
export const interpret = (q: string) =>
  parseConditions(q).fields as Record<string, string>;
export function charged(
  gb: number,
  factor: number,
  source: string,
): number | null {
  if (!Number.isFinite(gb) || gb < 0 || gb > 1e6) return null;
  if (source === "billed") return gb;
  if (
    source !== "raw" ||
    !Number.isFinite(factor) ||
    factor < 0 ||
    factor > 100
  )
    return null;
  return gb * factor;
}
