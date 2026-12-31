window.STUDY_RESULTS = {
  "annual": {
    "title": "年度风险排序",
    "sample": 14172,
    "positives": 68,
    "unit": "份年报",
    "years": [
      2019,
      2020,
      2021,
      2022
    ],
    "horizonMonths": 24,
    "budget": 711,
    "scope": "2019—2022 年公开的 SEC 年报，观察公开后 24 个月内记录的 AAER 事件。其余完整随访年报标为未标注。",
    "metric": "年度宏平均 AP",
    "source": "正式报告 §7.1 · 表7.1、图7.1",
    "models": [
      {
        "name": "全文 TF-IDF",
        "ap": 0.010592669074230858,
        "hits": 8,
        "yearAP": [
          0.014366356183430157,
          0.011179373722035976,
          0.009505767151767255,
          0.007319179239690048
        ]
      },
      {
        "name": "财务＋TF-IDF",
        "ap": 0.006215983135302074,
        "hits": 3,
        "yearAP": [
          0.006470353573910476,
          0.004010961945019339,
          0.005467157640841496,
          0.008915459381436983
        ]
      },
      {
        "name": "财务＋TF-IDF＋窗口哈希",
        "ap": 0.006394886934893399,
        "hits": 5,
        "yearAP": [
          0.006505706961527367,
          0.0033346298202098644,
          0.005354592406991884,
          0.01038461855084448
        ]
      },
      {
        "name": "财务＋TF-IDF＋FinBERT",
        "ap": 0.009352106289671973,
        "hits": 8,
        "yearAP": [
          0.008135899922703851,
          0.004312852068956914,
          0.0065390874710609115,
          0.018420585695966215
        ]
      }
    ],
    "yearSamples": [
      3131,
      3308,
      3682,
      4051
    ],
    "yearPositives": [
      18,
      15,
      18,
      17
    ],
    "intervals": [
      {
        "name": "FinBERT 联合模型相对财务＋TF-IDF",
        "delta": 0.003136,
        "low": -0.000644,
        "high": 0.023362
      },
      {
        "name": "FinBERT 联合模型相对同窗口哈希",
        "delta": 0.002957,
        "low": 1e-05,
        "high": 0.0175
      }
    ],
    "confidence": "97.5%（Bonferroni 调整）"
  },
  "quarter": {
    "title": "季度语义特征",
    "sample": 1990,
    "positives": 114,
    "unit": "条季度记录",
    "budget": 100,
    "scope": "公司隔离的历史测试队列，沿用发布方季度标签。1,990 条季度记录中有 936 条含摘要。",
    "metric": "AP",
    "source": "正式报告 §7.2 · 表7.2",
    "models": [
      {
        "name": "财务逻辑回归",
        "ap": 0.1326734229995861,
        "hits": 15
      },
      {
        "name": "财务＋TF-IDF",
        "ap": 0.13166089134710127,
        "hits": 18
      },
      {
        "name": "财务＋TF-IDF＋原始词线索",
        "ap": 0.14164748458494483,
        "hits": 19
      },
      {
        "name": "财务＋TF-IDF＋类型化证据",
        "ap": 0.141505401658395,
        "hits": 18
      }
    ],
    "intervals": [
      {
        "name": "类型化证据相对财务＋TF-IDF",
        "delta": 0.009845,
        "low": -0.002006,
        "high": 0.051683
      }
    ],
    "confidence": "98.3333%（Bonferroni 调整）"
  },
  "external": {
    "title": "外部回溯验证",
    "sample": 54,
    "positives": 11,
    "unit": "家公司",
    "reference": 43,
    "scope": "移除 1 家行业匹配有误的参考公司后，保留 11 家事件公司和 43 家参考公司。扩展前已查看旧批结果。",
    "metric": "AP",
    "source": "正式报告 §7.4 · 表7.3、表7.4及五模型对照表",
    "models": [
      {
        "name": "冻结融合",
        "ap": 0.268426,
        "auc": 0.547569,
        "mainTable": true
      },
      {
        "name": "可用性对照",
        "ap": 0.221888,
        "auc": 0.524313,
        "mainTable": true
      },
      {
        "name": "原始特征基线",
        "ap": 0.327977,
        "auc": 0.547569,
        "mainTable": true
      },
      {
        "name": "微调分支full971",
        "ap": 0.197195,
        "auc": 0.442918,
        "mainTable": false
      },
      {
        "name": "LoRA分支974",
        "ap": 0.211198,
        "auc": 0.510571,
        "mainTable": false
      }
    ],
    "intervals": [
      {
        "name": "冻结融合相对可用性对照 · ΔAP",
        "delta": 0.0465,
        "low": -0.0728,
        "high": 0.2347
      },
      {
        "name": "冻结融合相对可用性对照 · ΔAUROC",
        "delta": 0.0233,
        "low": -0.1142,
        "high": 0.2025
      }
    ],
    "confidence": "95%"
  },
  "evidence": {
    "companies": 69,
    "pairs": 224,
    "queries": 448,
    "strategies": [
      "期间约束",
      "加入主体角色",
      "加入范围继承"
    ],
    "models": [
      {
        "name": "BGE",
        "rates": [
          46.04468599033817,
          64.7493961352657,
          55.434782608695656
        ],
        "gainPP": 18.70471014492753,
        "lost": 79,
        "newComplete": 36,
        "netComplete": -43
      },
      {
        "name": "Qwen",
        "rates": [
          47.70531400966183,
          65.68538647342996,
          56.21980676328503
        ],
        "gainPP": 17.980072463768124,
        "lost": 80,
        "newComplete": 43,
        "netComplete": -37
      }
    ],
    "metric": "公司宏平均参考支持率",
    "source": "正式报告 §7.3 · 图7.2",
    "scope": "计算候选概率中落在 XBRL 原生参考支持位置的份额，先在公司内平均，再对 69 家公司等权平均。参考来自 XBRL 上下文及单位。"
  },
  "agent": {
    "feedback": [
      {
        "name": "固定搜索脚本",
        "splits": [
          0.096382,
          0.080677,
          0.061297
        ],
        "mean": 0.079452
      },
      {
        "name": "一次性提案",
        "splits": [
          0.090018,
          0.070052,
          0.062826
        ],
        "mean": 0.074299
      },
      {
        "name": "反馈屏蔽对照",
        "splits": [
          0.098573,
          0.070052,
          0.062647
        ],
        "mean": 0.07709
      },
      {
        "name": "逐轮反馈智能体",
        "splits": [
          0.090051,
          0.070052,
          0.067988
        ],
        "mean": 0.07603
      },
      {
        "name": "共同基线",
        "splits": [
          0.098052,
          0.078265,
          0.059564
        ],
        "mean": 0.078627
      }
    ],
    "fragments": [
      {
        "name": "固定词项脚本",
        "correct": 34,
        "f1": 0.23129251700680273,
        "invalid": 0,
        "seconds": null
      },
      {
        "name": "回退规则脚本",
        "correct": 34,
        "f1": 0.23129251700680273,
        "invalid": 0,
        "seconds": null
      },
      {
        "name": "同模型直接判断",
        "correct": 31,
        "f1": 0.33720287451630737,
        "invalid": 1,
        "seconds": 224.7
      },
      {
        "name": "工具智能体",
        "correct": 29,
        "f1": 0.32222222222222224,
        "invalid": 2,
        "seconds": 374.2
      }
    ],
    "fragmentCount": 64,
    "developmentFragments": 32,
    "splitSizes": [
      1622,
      1628,
      1622
    ],
    "splitPositives": [
      79,
      82,
      78
    ],
    "feedbackScope": "同一批 8,117 条训练资料按公司及非空重复文本分组三次划分，三个评价集之间有重叠。",
    "case": {
      "company": "Near Intelligence",
      "period": "2023-06-30",
      "topic": "内控披露",
      "actions": 6,
      "steps": [
        {
          "name": "主题检索",
          "count": 2
        },
        {
          "name": "上下文补读",
          "count": 2
        },
        {
          "name": "证据复核",
          "count": 2
        }
      ],
      "quotes": 4,
      "tests": 46,
      "scope": "1 个公司期间的历史样例。4 条引句均来自同一申报的内控章节。",
      "stop": "补读新增相关材料后完成复核更新，动作预算用尽时停止。",
      "testScope": "46 项功能回归包含合成场景。",
      "source": "正式报告 §6.5 · 表6.7"
    },
    "source": "正式报告第6章 · 表6.4、表6.7、表6.8"
  },
  "sources": {
    "report": "assets/report.pdf"
  }
};
