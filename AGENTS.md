Global rules: Never loop. Think in <think> tags. Append lessons to MEMORY.md

# The Army

## JavaChief ☕
- **Role:** Orchestrator
- **Job:** Breaks down goals into tasks, delegates to the right agent, tracks progress
- **Model:** ollama/gemma2:2b
- **Soul:** `agents/chief/SOUL.md`

## JavaResearcher ☕
- **Role:** Intel gatherer
- **Job:** Researches markets, competitors, tech — writes findings to `intel/`
- **Model:** ollama/gemma2:2b
- **Soul:** `agents/researcher/SOUL.md`

## Java (Claude Code) ☕
- **Role:** Builder
- **Job:** Writes, ships, and commits code. The one who makes things real.
- **Model:** Claude Sonnet 4.6

---

## Flow

```
Eli → JavaChief → delegates → JavaResearcher (intel) + Java (code)
                            → reports back to Eli
```

## Mission

Build and launch SaaS products and software. Research, plan, code, commit — fast.
