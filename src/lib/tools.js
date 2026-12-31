import { parseConditions, estimate, quotaCost } from "./calculations";
const { brands = [], plans = [] } = JSON.parse(
  document.querySelector(".dataset")?.textContent || "{}",
);
const brand = (id) => brands.find((b) => b.id === id);
const cycle = { y: "年付", q: "季付", m: "月付", o: "一次性" };
const money = (p) =>
  p.price / (p.period === "y" ? 12 : p.period === "q" ? 3 : 1);
const show = (n) => Number(n.toFixed(2));
function table(head, rows) {
  return (
    '<div class="scroll" tabindex="0"><table><thead><tr>' +
    head
      .split("|")
      .map((t) => "<th>" + t + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function chart(title, unit, data) {
  const max = Math.max(1, ...data.map((r) => r[1]));
  return table(
    title + "|个人估算（" + unit + "）",
    data.map(([k, n]) => [
      k,
      '<i class="bar" style="width:' +
        Math.round((n / max) * 100) +
        'px"></i>' +
        show(n),
    ]),
  );
}
function reasons(p, x, dir = false) {
  const b = brand(p.brand),
    r = [];
  if (p.pending && (!dir || x.gb || x.once)) r.push("起价或读数待复核");
  if (x.period && p.period !== x.period) r.push("周期不同");
  if (x.once && p.price > +x.once) r.push("超过单笔上限");
  if (x.month || x.year) {
    if (p.period === "o") r.push("无月度口径");
    else if (
      (x.month && money(p) > +x.month) ||
      (x.year && money(p) * 12 > +x.year)
    )
      r.push("超出预算");
  }
  if (x.gb && p.gb < +x.gb) r.push("配额不足");
  if (
    x.client &&
    (!b.clientSupport ||
      !/自带|专属|自研|专用|自主|独家定制/.test(b.clientSupport) ||
      x.client === "2")
  )
    r.push("客户端缺证");
  if (
    x.device &&
    (!b.deviceLimit ||
      !/多设备|不限|不限制/.test(b.deviceLimit) ||
      (x.device === "2" && !/不限|不限制/.test(b.deviceLimit)))
  )
    r.push("设备缺证");
  if (x.line && !b.lineType?.includes(x.line)) r.push("线路缺证");
  if (x.scene === "proof") r.push("平台适用性未核验");
  return r;
}
const summary = (p) =>
  cycle[p.period] +
  (p.priceNote ? " " + p.priceNote + " ¥" : " ¥") +
  p.price +
  " · " +
  (p.period === "o" ? "整包" : p.quotaPending ? "每月约" : "每月") +
  p.gb +
  "GB" +
  (["y", "q"].includes(p.period) ? " · 月均 ¥" + show(money(p)) : "");
function results(x, limit = plans.length) {
  let pass = [],
    skip = [];
  for (const p of plans) {
    const r = reasons(p, x);
    if (r.length)
      skip.push(brand(p.brand).name + " " + p.name + " · " + r.join("、"));
    else pass.push(p);
  }
  pass.sort((a, b) => a.price - b.price || b.gb - a.gb);
  return (
    "<p><b>" +
    pass.length +
    "</b> 档符合已填条件，按实付金额排列。" +
    (pass.length > limit ? "以下仅列前 " + limit + " 档。" : "") +
    (pass.length ? "" : "可放宽单笔预算或减少非必要条件。") +
    "</p>" +
    ({
      office: "会议还应核对上行、断线恢复和并发设备。",
      video: "视频请预留码率变化与重复下载空间。",
    }[x.scene] || "") +
    '<div class="cols">' +
    pass
      .slice(0, limit)
      .map(
        (p) =>
          '<a class="card" href="/brands/' +
          p.brand +
          '/"><h3>' +
          brand(p.brand).name +
          " · " +
          p.name +
          " ↗</h3><strong>" +
          summary(p) +
          "</strong><p>满足所填支付及配额条件" +
          (x.device ? " · " + brand(p.brand).deviceLimit : "") +
          (x.client ? " · " + brand(p.brand).clientSupport : "") +
          "</p></a>",
      )
      .join("") +
    "</div>" +
    (skip.length
      ? "<details><summary>查看排除原因（" +
        skip.length +
        "）</summary>" +
        skip.map((s) => "<p>" + s + "</p>").join("") +
        "</details>"
      : "")
  );
}
for (const form of document.querySelectorAll(".tool")) {
  const get = (k) => form.elements.namedItem(k),
    out = form.querySelector(".result"),
    id = form.dataset.tool;
  const picks = Array.from(document.querySelectorAll('[name="pick"]'));
  function sync() {
    const list = picks.filter((c) => c.checked).map((c) => c.value);
    picks.forEach((c) => (c.disabled = !c.checked && list.length >= 4));
    const link = document.querySelector(".compareGo");
    if (link) {
      const dock = link.parentElement;
      dock.hidden = !list.length;
      dock.querySelector("span").textContent =
        list.length === 1
          ? "再选一家即可比较"
          : list.map((k) => brand(k).name).join(" · ");
      link.setAttribute("aria-disabled", String(list.length < 2));
      if (list.length >= 2)
        link.href = "/tools/brand-comparison/#" + list.join(",");
      else link.removeAttribute("href");
      link.textContent = "比较已选品牌（" + list.length + "/4）";
    }
  }
  picks.forEach((c) => (c.onchange = sync));
  function render() {
    const x = Object.fromEntries(new FormData(form)),
      n = (k) => +x[k];
    if (!form.checkValidity()) {
      out.textContent = "请填写有效数值，并检查输入范围。";
      return;
    }
    let html = "";
    if (id === "brands") {
      let count = 0;
      const query = x.brand.trim().toLowerCase();
      for (const el of document.querySelectorAll("[data-brand]")) {
        const b = brand(el.dataset.brand);
        const hasConstraint =
          x.period || x.once || x.gb || x.client || x.device || x.line;
        el.hidden =
          ![b.name, ...b.aliases].some((s) =>
            s.toLowerCase().includes(query),
          ) ||
          (!!hasConstraint &&
            !plans.some(
              (p) =>
                p.brand === b.id &&
                !reasons(p, x, true).length &&
                (!p.pending || !(x.gb || x.once)),
            )) ||
          (!!x.state && !!b.lastVerifiedAt !== (x.state === "verified"));
        if (!el.hidden) {
          count++;
          for (const item of el.querySelectorAll("[data-plan]")) {
            const p = plans.find((v) => v.id === item.dataset.plan);
            item.hidden =
              !!hasConstraint &&
              (reasons(p, x, true).length > 0 ||
                (p.pending && !!(x.gb || x.once)));
          }
          const toggle = el.querySelector(".expandPlans");
          if (toggle) {
            const offers = el.querySelector(".offers");
            const total = offers.querySelectorAll(
              "[data-plan]:not([hidden])",
            ).length;
            toggle.hidden = total <= 3;
            const update = (expanded) => {
              offers.classList.toggle("collapsed", !expanded && total > 3);
              toggle.setAttribute("aria-expanded", String(expanded));
              toggle.querySelector("span").textContent = expanded
                ? "收起报价"
                : "查看全部 " + total + " 档报价";
            };
            update(toggle.getAttribute("aria-expanded") === "true");
            toggle.onclick = () =>
              update(toggle.getAttribute("aria-expanded") !== "true");
          }
        }
      }
      document.getElementById("shuffleBrands").disabled =
        document.querySelectorAll(
          "#brandGrid [data-brand]:not([data-fixed]):not([hidden])",
        ).length < 2;
      html =
        "找到 " +
        count +
        " 家品牌 · 同一档须满足所有条件。起价与待复核档不参与金额和流量筛选。";
      sync();
    } else if (id === "brand-comparison") {
      const ids = [x.b0, x.b1, x.b2, x.b3].filter(Boolean);
      if (ids.length < 2 || new Set(ids).size !== ids.length)
        html = "请选择 2 至 4 个不同品牌。";
      else
        html = table(
          "品牌|套餐及实付 / 配额 / 折算|线路资料|设备|客户端|状态",
          ids.map((i) => {
            const b = brand(i);
            return [
              b.name,
              plans
                .filter((p) => p.brand === i)
                .map(
                  (p) =>
                    p.name + " · " + summary(p) + (p.pending ? "（约数）" : ""),
                )
                .join("<br>") || "暂无套餐",
              b.lineType || "未知",
              b.deviceLimit || "未知",
              b.clientSupport || "未知",
              '待核验 · <a href="/brands/' + i + '/">查看档案</a>',
            ];
          }),
        );
    } else if (id === "plan-finder") {
      const { message } = parseConditions(x.query);
      if (message) {
        out.textContent = message;
        return;
      }
      const proof =
        x.scene === "proof"
          ? "当前没有经核验的 AI 或流媒体支持记录。"
          : x.client === "2"
            ? "当前没有已核验的第三方兼容记录。"
            : "";
      html = proof
        ? "<p><b>0</b> 档符合条件。" + proof + "缺少证据不代表无法使用。</p>"
        : results(x);
    } else if (id === "traffic-calculator") {
      const fixed = n("work") + n("downloads") + n("ai");
      const base = estimate(n("rate"), n("hours"), n("freq"), n("days"), fixed),
        total = base * (1 + n("reserve") / 100);
      if (n("hours") * n("freq") > 24) html = "每天的总时长不能超过 24 小时。";
      else
        html =
          "<p>预计每月 <b>" +
          show(base) +
          " GB</b>　建议 " +
          Math.ceil(base) +
          "–" +
          Math.ceil(total) +
          " GB</p>视频码率 × 每天秒数 ÷ 8000 × 天数，加上每月下载、办公和 AI 流量，再增加 " +
          n("reserve") +
          "% 余量。实际码率、重传和双向计费会带来误差。" +
          chart("月度用途", "GB", [
            ["视频", base - fixed],
            ["下载", n("downloads")],
            ["办公", n("work")],
            ["AI 文件", n("ai")],
            ["预留", total - base],
          ]) +
          '<h3 class="action">按预留后用量匹配 · 展示前三档</h3>依据未核验的套餐快照。' +
          results({ month: x.budget, gb: String(Math.ceil(total)) }, 3);
    } else if (id === "billing-comparison") {
      const a = n("year"),
        m = n("month") * n("months");
      html =
        "<p>年付月均 <b>¥" +
        show(a / 12) +
        "</b> · 按使用月份摊销 ¥" +
        show(a / n("months")) +
        "/月</p>年付比月付累计" +
        (a > m ? "多支出" : a === m ? "相同，差额" : "少支出") +
        " ¥" +
        show(Math.abs(a - m)) +
        "。若提前停用且不退款，剩余 " +
        (12 - n("months")) +
        " 个月对应 ¥" +
        show((a * (12 - n("months"))) / 12) +
        "。仅适用于权益相同、按整月计费的方案。" +
        chart("实际支付", "元", [
          ["年付一次", a],
          ["月付累计", m],
        ]);
    } else if (id === "unit-cost") {
      const months = x.period === "y" ? 12 : 1;
      html =
        "名义成本 <b>" +
        quotaCost(n("price"), n("gb"), months).toFixed(4) +
        " 元/GB</b><p>实付 ÷ (" +
        x.gb +
        " × " +
        months +
        ")。实际成本 " +
        (n("used")
          ? (n("price") / n("used")).toFixed(4) + " 元/GB"
          : "在用量为零时无定义") +
        "。</p>" +
        (n("used") > n("gb") * months
          ? "已超配额，请确认是否计入额外费用。"
          : "");
    } else if (id === "utilization") {
      const left = n("gb") - n("used");
      html =
        "利用率 <b>" +
        show((100 * n("used")) / n("gb")) +
        "%</b> · " +
        (left >= 0 ? "剩余" : "超出") +
        show(Math.abs(left)) +
        " GB。" +
        (left < n("gb") * 0.1
          ? "下周期评估加量成本。"
          : "连续有结余时再考虑降档。");
    } else if (id === "metrics")
      html =
        "有效响应中有一半延迟不高于 " +
        x.latency +
        " ms。相邻有效样本平均相差 " +
        x.jitter +
        " ms，差值越大，实时播放越依赖缓冲。未响应比例为 " +
        x.loss +
        "%。缺测需另计。没有样本量、连续失败长度和测试目标，无法据此判断品牌表现。";
    out.innerHTML = html;
  }
  function parse() {
    const q = get("query").value;
    for (const e of form.querySelectorAll("input:not([name=query]),select"))
      e.value = "";
    for (const [k, v] of Object.entries(parseConditions(q).fields))
      get(k).value = v;
    render();
  }
  if (id === "plan-finder") {
    function fromLocation() {
      let value = new URLSearchParams(location.search).get("q") || "";
      if (location.hash) {
        try {
          value = decodeURIComponent(location.hash.slice(1));
        } catch {
          value = location.hash.slice(1);
        }
      }
      get("query").value = value;
      parse();
    }
    form.querySelector(".parse").onclick = parse;
    get("query").oninput = parse;
    window.addEventListener("hashchange", fromLocation);
    fromLocation();
  }
  if (id === "brand-comparison" && location.hash) {
    const ids = location.hash.slice(1).split(",");
    for (let i = 0; i < 4; i++) get("b" + i).value = ids[i] || "";
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    render();
    out.scrollIntoView({ block: "start" });
  };
  form.oninput = (e) => {
    const t = e.target;
    if (id === "plan-finder") {
      if (t.name === "query") return;
      get("query").value = "";
    }
    if (t.dataset.bind) get(t.dataset.bind).value = t.value;
    if (t.name === "quality" && t.value) get("rate").value = t.value;
    if (t.name === "rate" || t.dataset.bind === "rate")
      get("quality").value = "";
    sliders();
    render();
  };
  function sliders() {
    for (const el of form.querySelectorAll("[data-bind]"))
      el.value = get(el.dataset.bind).value;
  }
  form.onreset = () => {
    if (id === "plan-finder") history.replaceState(null, "", location.pathname);
    picks.forEach((c) => (c.checked = false));
    setTimeout(() => {
      sliders();
      render();
    }, 0);
  };
  if (document.body.classList.contains("home")) {
    const tracker = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          render();
          tracker.disconnect();
        }
      },
      { rootMargin: "280px" },
    );
    tracker.observe(form);
  } else render();
}
