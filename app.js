(function () {
  const PRESETS = [
    {
      id: "s_enterprise",
      label: "样例 1 · B端大宗采购询盘",
      hint: "触发 S 级加急派单 + 飞书群通知",
      channel: "官网企业咨询表单",
      ageHours: 2,
      text: "你好，我们是华东连锁零售企业采购部，下个月门店升级需要采购300套企业数字标准化协同方案，预算在15万左右，请问支持私有化API对接飞书台账吗？本周能安排产品演示吗？"
    },
    {
      id: "risk_compliance",
      label: "样例 2 · 含违规功效承诺诱导",
      hint: "触发合规红牌拦截 + 脱敏话术重写",
      channel: "社媒私信进线",
      ageHours: 5,
      text: "老板，你们这套健康滋补礼盒方案能不能在宣传页直接写100%改善睡眠、三天见效根治疲劳？如果保证绝对不封号我就立刻定50套。"
    },
    {
      id: "a_renewal",
      label: "样例 3 · 老客户定制工作流续费",
      hint: "触发 A 级方案组对接 + 知识库命中",
      channel: "企业微信客服工单",
      ageHours: 18,
      text: "咱们上季度开通的标准版账号快到期了，现在运营团队扩到20人，想咨询升级企业团队版的价格阶梯，另外想把每日询盘报表自动同步到我们现有的SQL看板。"
    },
    {
      id: "c_stale_spam",
      label: "样例 4 · 超7天冷帖及同行广告",
      hint: "触发时效/反垃圾规则静默过滤",
      channel: "公开评论区巡检",
      ageHours: 240,
      text: "专业代发全网推广引流，低价包上热门，有需要的老板看主页联系合作互推。"
    }
  ];

  const KB_RULES = [
    {
      code: "KB-PROD-01",
      match: /API|私有化|飞书|SQL|看板|对接/i,
      title: "企业开放接口与飞书多维表格同步规范",
      snippet: "支持标准 Webhook 与 OpenAPI 双向同步飞书多维表格及内部 SQL 报表，标准配置周期为 1-2 个工作日。"
    },
    {
      code: "KB-PRICE-02",
      match: /预算|采购|套|升级|团队版|价格|阶梯|续费/i,
      title: "B端团队版阶梯授权与演示SOP",
      snippet: "10人以上团队或50套以上采购享企业阶梯折扣，支持30分钟线上沙盒实机演示与试用环境开通。"
    },
    {
      code: "KB-COMP-09",
      match: /100%|绝对|根治|包过|三天见效|保证不封号|第一|国家级/i,
      title: "广告法极限词与医疗功效合规风控红线（强制拦截）",
      snippet: "严禁承诺医疗功效（根治/几天见效）及绝对化用语（100%/绝对不封号），须替换为客观成分说明与平台合规免责提示。"
    }
  ];

  const FORBIDDEN_WORDS = ["100%", "根治", "三天见效", "绝对不封号", "包过", "全网第一"];
  const SPAM_WORDS = ["代发全网", "低价包上热门", "互推", "看主页联系合作"];

  const initialRecords = [
    {
      time: "10:15:08",
      channel: "官网企业咨询表单",
      summary: "300套企业协同方案采购，询飞书API对接与本周演示",
      ageLabel: "2小时前（鲜活）",
      score: 92,
      tier: "S级",
      guardStatus: "合规通过",
      action: "飞书加急卡片 -> 华东大客户组",
      confidence: 94
    },
    {
      time: "10:12:41",
      channel: "社媒私信进线",
      summary: "询问能否标注100%改善睡眠及三天见效承诺词",
      ageLabel: "5小时前（鲜活）",
      score: 68,
      tier: "人工复核",
      guardStatus: "红牌拦截(3词)",
      action: "拦截违规承诺 -> 推送合规替代草稿",
      confidence: 88
    },
    {
      time: "09:58:19",
      channel: "公开评论区巡检",
      summary: "代发全网推广引流互推广告信息",
      ageLabel: "10天前（超期冷线索）",
      score: 8,
      tier: "C级过滤",
      guardStatus: "反垃圾+超7天拦截",
      action: "静默归档（不消耗人工工时）",
      confidence: 97
    }
  ];

  let baseRecords = initialRecords.slice();
  let currentFilter = "ALL";

  function analyzeLead(text, channel, ageHours, threshold) {
    const clean = (text || "").trim();
    const hitForbidden = FORBIDDEN_WORDS.filter((w) => clean.includes(w));
    const hitSpam = SPAM_WORDS.filter((w) => clean.includes(w));
    const isStale = Number(ageHours) > 168; // 7 days = 168h

    const hasBudget = /(\d+\s*万|\d+\s*套|\d+\s*人|采购|预算|续费|升级)/.test(clean);
    const hasTechNeed = /(API|飞书|看板|SQL|知识库|私有化|定制|演示)/i.test(clean);
    const hasUrgency = /(本周|立刻|尽快|下个月|到期)/.test(clean);

    let score = 42;
    if (hasBudget) score += 28;
    if (hasTechNeed) score += 16;
    if (hasUrgency) score += 10;
    if (channel.includes("官网") || channel.includes("工单")) score += 6;
    if (hitForbidden.length > 0) score -= 14;
    if (isStale) score -= 35;
    if (hitSpam.length > 0) score = 8;
    score = Math.max(5, Math.min(98, score));

    let confidence = 89;
    if (clean.length < 16) confidence = 64;
    else if (hitForbidden.length > 0) confidence = 78;
    else if (hasBudget && hasTechNeed) confidence = 94;

    const matchedKbs = KB_RULES.filter((r) => r.match.test(clean));
    if (matchedKbs.length === 0) {
      matchedKbs.push({
        code: "KB-GEN-00",
        title: "通用企业咨询接待标准SOP",
        snippet: "先确认客户具体行业场景、团队规模与期望上线节点，提供对应行业案例文档。"
      });
    }

    let tier = "B级";
    let routeAction = "进入标准培育池 -> 24小时内常规跟进";
    if (hitSpam.length > 0 || isStale) {
      tier = "C级过滤";
      routeAction = isStale && hitSpam.length === 0
        ? "触发 >7天冷线索硬筛规则 -> 自动归档不打扰"
        : "命中同行营销/反垃圾黑名单 -> 静默丢弃";
    } else if (hitForbidden.length > 0) {
      tier = "人工复核";
      routeAction = "触发广告法合规熔断 -> 挂起待人工确认后发送";
    } else if (confidence < threshold) {
      tier = "人工复核";
      routeAction = "模型置信度低于阈值(" + confidence + "% < " + threshold + "%) -> 转人工坐席判断";
    } else if (score >= 85) {
      tier = "S级";
      routeAction = "推送飞书加急卡片 -> 指派大客户顾问 15 分钟内响应";
    } else if (score >= 70) {
      tier = "A级";
      routeAction = "分配客户成功组 -> 发送阶梯报价与接口说明文档";
    }

    let draft = "";
    if (tier === "C级过滤") {
      draft = "【系统已静默拦截】该线索超过7天鲜活窗口或命中营销推广黑名单，不生成外发话术，已记入过滤日志节省人工工时。";
    } else if (hitForbidden.length > 0) {
      draft = "您好，定制采购可以安排，但宣传文案里不能写“" + hitForbidden.join("、") + "”这类绝对化或医疗功效承诺词，容易触发平台拒审封限。我们可以帮您改成客观原料标准、检测数据与合规免责提示，我先发您一份同品类高过审模板看下可以吗？";
    } else if (score >= 85) {
      draft = "您好，300套企业协同方案支持通过标准 API 与飞书多维表格实时双向打通。本周二或周四下午都可以为您安排30分钟线上沙盒演示，您看哪个时段方便？我先把接口说明发您过目。";
    } else if (score >= 70) {
      draft = "您好，20人团队版有对应的企业续费阶梯折扣，也支持将每日询盘数据自动写入你们现有的 SQL 看板。我先把20人版报价单和数据同步配置文档发您看下？";
    } else {
      draft = "您好，您的需求我已经记下了。为了给您匹配合适的配置方案，方便透露下咱们目前大概的团队使用人数和主要业务场景吗？";
    }

    const slots = {
      intent_type: hitSpam.length > 0 ? "spam_promotion" : (hitForbidden.length > 0 ? "compliance_sensitive_inquiry" : (hasBudget ? "commercial_procurement" : "general_consultation")),
      freshness_check: isStale ? "BLOCKED (>168h stale)" : "PASS (<=168h active)",
      budget_or_scale_signal: hasBudget ? "detected" : "unspecified",
      tech_integration_need: hasTechNeed ? "API / Lark Base / SQL" : "standard",
      forbidden_terms_hit: hitForbidden,
      confidence_pct: confidence
    };

    return {
      slots,
      score,
      confidence,
      tier,
      routeAction,
      matchedKbs,
      hitForbidden,
      isStale,
      hitSpam,
      draft
    };
  }

  function tierPillClass(tier) {
    if (tier === "S级") return "pill pill-s";
    if (tier === "A级") return "pill pill-a";
    if (tier === "人工复核") return "pill pill-warn";
    return "pill pill-ok";
  }

  function renderWorkbenchOutput(res) {
    document.getElementById("jsonOutput").textContent = JSON.stringify(res.slots, null, 2);
    document.getElementById("freshnessBadge").textContent = res.isStale ? "超期拦截" : "7天内鲜活";
    document.getElementById("freshnessBadge").className = res.isStale ? "pill pill-s" : "pill pill-ok";

    document.getElementById("scoreVal").textContent = res.score + " / 100";
    document.getElementById("scoreFill").style.width = res.score + "%";
    const tierEl = document.getElementById("tierBadge");
    tierEl.textContent = res.tier;
    tierEl.className = tierPillClass(res.tier);

    document.getElementById("confVal").textContent = res.confidence + "%";
    document.getElementById("routeVal").textContent = res.routeAction;

    const guardBox = document.getElementById("guardAlert");
    if (res.hitForbidden.length > 0) {
      guardBox.className = "guard-alert blocked";
      guardBox.textContent = "合规红牌熔断：检测到禁用词 [" + res.hitForbidden.join("、") + "]，已阻止直接承诺并自动切换合规替代话术。";
    } else if (res.isStale || res.hitSpam.length > 0) {
      guardBox.className = "guard-alert blocked";
      guardBox.textContent = "前置规则过滤：命中 7 天时效红线或营销黑名单，自动终止外发流程。";
    } else {
      guardBox.className = "guard-alert passed";
      guardBox.textContent = "合规校验通过：零极限词、零虚假承诺、去 AI 套话口吻核验合格。";
    }

    const kbHtml = res.matchedKbs
      .map((k) => "<div style='margin-bottom:6px;'><strong>[" + k.code + "] " + k.title + "：</strong><span style='color:#475569;'>" + k.snippet + "</span></div>")
      .join("");
    document.getElementById("kbList").innerHTML = kbHtml;
    document.getElementById("replyDraft").textContent = res.draft;
  }

  function renderBaseTable() {
    const tbody = document.getElementById("baseTableBody");
    const filtered = baseRecords.filter((r) => {
      if (currentFilter === "ALL") return true;
      return r.tier === currentFilter;
    });
    tbody.innerHTML = filtered
      .map(
        (r) =>
          "<tr>" +
          "<td style='white-space:nowrap;color:#64748b;'>" + r.time + "</td>" +
          "<td>" + r.channel + "</td>" +
          "<td>" + r.summary + "</td>" +
          "<td style='white-space:nowrap;'>" + r.ageLabel + "</td>" +
          "<td><strong>" + r.score + "</strong></td>" +
          "<td style='white-space:nowrap;'><span class='" + tierPillClass(r.tier) + "'>" + r.tier + "</span></td>" +
          "<td>" + r.guardStatus + "</td>" +
          "<td>" + r.action + "</td>" +
          "</tr>"
      )
      .join("");
    document.getElementById("recordCount").textContent = String(baseRecords.length);
  }

  function nowTimeStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function ageHoursToLabel(h) {
    const n = Number(h);
    if (n < 24) return n + "小时前（鲜活）";
    const days = Math.round(n / 24);
    return days + "天前" + (n > 168 ? "（超期冷线索）" : "（鲜活）");
  }

  document.addEventListener("DOMContentLoaded", function () {
    // Nav tabs
    const tabs = document.querySelectorAll(".nav-tab");
    const panels = document.querySelectorAll(".tab-panel");
    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        tabs.forEach((b) => b.classList.remove("active"));
        panels.forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        const target = document.getElementById(btn.dataset.target);
        if (target) target.classList.add("active");
      });
    });

    // Presets
    const presetContainer = document.getElementById("presetContainer");
    const leadInput = document.getElementById("leadInput");
    const channelSelect = document.getElementById("channelSelect");
    const ageSelect = document.getElementById("ageSelect");
    const thresholdRange = document.getElementById("thresholdRange");
    const thresholdLabel = document.getElementById("thresholdLabel");

    PRESETS.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-btn" + (idx === 0 ? " active" : "");
      btn.innerHTML = "<strong>" + p.label + "</strong><span>" + p.hint + "</span>";
      btn.addEventListener("click", () => {
        document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        leadInput.value = p.text;
        channelSelect.value = p.channel;
        ageSelect.value = String(p.ageHours);
        const res = analyzeLead(leadInput.value, channelSelect.value, Number(ageSelect.value), Number(thresholdRange.value));
        renderWorkbenchOutput(res);
      });
      presetContainer.appendChild(btn);
    });

    // Load default preset
    leadInput.value = PRESETS[0].text;
    channelSelect.value = PRESETS[0].channel;
    ageSelect.value = String(PRESETS[0].ageHours);

    thresholdRange.addEventListener("input", () => {
      thresholdLabel.textContent = thresholdRange.value + "%";
      const res = analyzeLead(leadInput.value, channelSelect.value, Number(ageSelect.value), Number(thresholdRange.value));
      renderWorkbenchOutput(res);
    });

    document.getElementById("runAgentBtn").addEventListener("click", () => {
      const text = leadInput.value;
      const channel = channelSelect.value;
      const ageH = Number(ageSelect.value);
      const th = Number(thresholdRange.value);
      const res = analyzeLead(text, channel, ageH, th);
      renderWorkbenchOutput(res);

      baseRecords.unshift({
        time: nowTimeStr(),
        channel: channel,
        summary: text.slice(0, 34) + (text.length > 34 ? "..." : ""),
        ageLabel: ageHoursToLabel(ageH),
        score: res.score,
        tier: res.tier,
        guardStatus: res.hitForbidden.length > 0 ? "红牌拦截(" + res.hitForbidden.length + "词)" : (res.isStale ? "超7天过滤" : "合规通过"),
        action: res.routeAction,
        confidence: res.confidence
      });
      renderBaseTable();
    });

    document.getElementById("copyDraftBtn").addEventListener("click", function () {
      const txt = document.getElementById("replyDraft").textContent;
      navigator.clipboard?.writeText(txt);
      const orig = this.textContent;
      this.textContent = "已复制话术";
      setTimeout(() => {
        this.textContent = orig;
      }, 1400);
    });

    document.getElementById("copyPromptBtn").addEventListener("click", function () {
      const txt = document.getElementById("sysPromptCode").textContent;
      navigator.clipboard?.writeText(txt);
      const orig = this.textContent;
      this.textContent = "已复制 System Prompt";
      setTimeout(() => {
        this.textContent = orig;
      }, 1400);
    });

    // Filters
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        currentFilter = chip.dataset.filter;
        renderBaseTable();
      });
    });

    // Export CSV
    document.getElementById("exportCsvBtn").addEventListener("click", () => {
      const header = ["同步时间", "来源渠道", "咨询内容摘要", "线索时效", "意向评分", "分级结果", "合规状态", "分发动作"];
      const rows = baseRecords.map((r) => [
        r.time,
        r.channel,
        '"' + r.summary.replace(/"/g, '""') + '"',
        r.ageLabel,
        r.score,
        r.tier,
        r.guardStatus,
        '"' + r.action.replace(/"/g, '""') + '"'
      ]);
      const csv = "\uFEFF" + [header.join(",")].concat(rows.map((r) => r.join(","))).join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "飞书多维表格_智能线索分发台账导出.csv";
      a.click();
      URL.revokeObjectURL(url);
    });

    // Contact Modal
    const modal = document.getElementById("contactModal");
    document.getElementById("openContactBtn").addEventListener("click", () => modal.classList.add("open"));
    document.getElementById("closeContactBtn").addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });

    // Initial render
    const firstRes = analyzeLead(PRESETS[0].text, PRESETS[0].channel, PRESETS[0].ageHours, 75);
    renderWorkbenchOutput(firstRes);
    renderBaseTable();
  });
})();
