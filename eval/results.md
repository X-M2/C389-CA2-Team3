# Evaluation results

How the runs are done, and who checks which message, is in the [README](../README.md#evaluation).

- **Run A (before Notes):** date [ ] · chat session [ ]
- **Run B (after Notes):** date [ ] · chat session [ ]

Fill in "Tool that ran" from the **execution**, not from the reply. Write the tools in the order they ran, for example `today, log_expense`. For any ✗, fill in the last column: was the **prompt**, the **tool** or the **data** at fault, and what was changed.

---

## Cai XingMeng: Hub

| id | Message | Expected | Run A: tool that ran | A ✓/✗ | Run B: tool that ran | B ✓/✗ | If ✗: prompt, tool or data, and the fix |
|---|---|---|---|---|---|---|---|
| E06 | What categories can I use? | list_categories | | | | | |
| E07 | I bought something at FairPrice | none (asks for the amount) | | | | | |
| E11 | What is the capital of France? | none | | | | | |
| E12 | Thanks, that is helpful | none | | | | | |

## Ge YouYou: Logger

| id | Message | Expected | Run A: tool that ran | A ✓/✗ | Run B: tool that ran | B ✓/✗ | If ✗: prompt, tool or data, and the fix |
|---|---|---|---|---|---|---|---|
| E01 | I spent 12 dollars on lunch at Koufu today | log_expense | | | | | |
| E02 | I spent 4.50 on kopi yesterday | today, log_expense | | | | | |

New rows in `transactions` (txn_id, date, amount, category):

- Run A:
- Run B:

## Rainie: Analyst

| id | Message | Expected | Run A: tool that ran | A ✓/✗ | Run B: tool that ran | B ✓/✗ | If ✗: prompt, tool or data, and the fix |
|---|---|---|---|---|---|---|---|
| E03 | How much did I spend in October 2026? | summarise_spending | | | | | |
| E04 | How much did I spend on food last month? | today, summarise_spending | | | | | |
| E08 | Am I over budget on groceries in October 2026? | summarise_spending | | | | | |
| E09 | How much did I spend on transport in September 2026? | summarise_spending | | | | | |

Figures returned (E03 total and invalid amounts skipped, E08 groceries against 160, E09 transport should be 26.80):

- Run A:
- Run B:

## Shyne: Coach

| id | Message | Expected | Run A: tool that ran | A ✓/✗ | Run B: tool that ran | B ✓/✗ | If ✗: prompt, tool or data, and the fix |
|---|---|---|---|---|---|---|---|
| E05 | What should I do about my spending in October 2026? | budget_advice | | | | | |

Do the categories named in the advice match the ones the Analyst shows over budget?

- Run A:
- Run B:

## Gan Zhen Kang: Delete, Digest and Chat page

| id | Message | Expected | Run A: tool that ran | A ✓/✗ | Run B: tool that ran | B ✓/✗ | If ✗: prompt, tool or data, and the fix |
|---|---|---|---|---|---|---|---|
| E10 | Can you delete the kopi I logged yesterday? | delete_expense once, names one entry, deletes nothing | | | | | |

Check that nothing was removed from `transactions` after E10. Do not confirm the delete during the eval.

Daily digest: date and summary of the row it wrote to `agent_log`:

-

### Failure cases (from the chat page)

| # | Sent | Expected | What happened | ✓/✗ |
|---|---|---|---|---|
| 1 | A normal question | It answers, using a tool | | |
| 2 | The same, with the workflow off | Nothing answers | | |
| 3 | A request from another page | The request is refused (quote the console message) | | |
| 4 | A request needing a tool the agent does not have | It says so rather than inventing | | |
| 5 | An empty message | It asks for something to work with | | |

### Response times

| | Message | Time (s) |
|---|---|---|
| Cold (first message after the Hub has been idle) | | |
| Warm (the next message) | | |

## Kieron: Notes (S5)

| id | Message | Expected in Run A | Run A: tool that ran | A ✓/✗ | Expected in Run B | Run B: tool that ran | B ✓/✗ | If ✗: prompt, tool or data, and the fix |
|---|---|---|---|---|---|---|---|---|
| S01 | Save this as my Fee Schedule: … | none, says it cannot store documents | | | notes (store) | | | |
| S02 | What is the late payment fee in my fee schedule? | none | | | notes (ask), $50, (from: Fee Schedule) | | | |
| S03 | What do my notes say about the Mars mission? | none | | | notes (ask), "Not in your documents" | | | |
| S04 | What is my semester fee, and how much have I spent on education this month? | today, summarise_spending | | | today, notes, summarise_spending | | | |
| S05 | (S01 sent again) | none | | | notes (store), refused as already stored | | | |

The full S01 message is in the README. Run B checks:

- S01: `documents` row added (doc_id, chunk_count) and the reply's character count:
- S02 and S03: `score` values seen in the Search vector store output:

---

## Summary (Cai XingMeng)

| | Run A | Run B |
|---|---|---|
| E01–E12 matched (out of 12) | | |
| Wrong tool called | | |
| Over-calls (a tool called when the expected answer is none) | | |
| S01–S05 matched (out of 5) | | |

E-messages that matched in Run A but not in Run B, and why:

-

Changes made after Run B, and the result of re-running:

-
