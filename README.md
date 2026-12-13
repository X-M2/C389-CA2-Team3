# Personal Productivity Agent: Finance Tracker + Notes Assistant (S5)

C389 AI Solution Design and Implementation · CA2, Project 2 · Class 001 · Team 3

An n8n agent that tracks spending and answers questions from your own documents. It logs spending from ordinary sentences, reports totals against budget, gives advice from real figures, and, for our scenario **S5 (Notes and reading assistant)**, stores documents and answers questions **only from them, naming the document each answer came from**. When nothing matches, it says so instead of guessing.

The S5 feature is added **beside** the Finance Tracker built in Lessons 9 to 13, not in place of it. The hub chooses between finance and notes on every message, and can use both in one turn.

---

## Contents

- [How it works](#how-it-works)
- [Workflows](#workflows)
- [Hub tools](#hub-tools)
- [Data](#data)
- [Repository structure](#repository-structure)
- [Setup](#setup)
- [Running the chat page](#running-the-chat-page)
- [Example messages](#example-messages)
- [Evaluation](#evaluation)
- [Build rules](#build-rules)
- [Team](#team)

---

## How it works

```
                        Chat page (localhost:8080)
                                  │
                                  ▼
          ┌──────────────── Hub (chat trigger) ────────────────┐
          │  model · memory keyed to session · system prompt   │
          │                                                    │
          │  log branch (beside the agent) → turn log row      │
          └───┬────────┬─────────┬─────────┬─────────┬─────────┘
              │        │         │         │         │
          log_expense  │   budget_advice   │       notes
              │   summarise_spending │  delete_expense │
              ▼        ▼         ▼         ▼         ▼
           Logger   Analyst    Coach    Delete     Notes (S5)
              │        │         │         │         │
              └────────┴────┬────┴─────────┘         ├── documents tab
                            ▼                        └── vector store
                    Google Sheets
              (transactions, categories, ...)

   Daily digest (schedule, once a day) → Analyst → one summary row
```

**Example of finance and notes in one turn**

> **User:** What is my semester fee, and how much have I spent on education this month?
>
> **Hub calls:** `today` → `notes` (action `ask`) → `summarise_spending`
>
> **Reply:** Your semester fee is $X (from: Fee Schedule). You have spent $Y on education this month.

---

## Workflows

| # | Workflow | Started by | What it does | Owner |
|---|---|---|---|---|
| 1 | **Hub** | Public chat trigger | Reads each message, picks the tools, writes the reply, logs every turn on a branch beside the agent | Cai XingMeng |
| 2 | **Logger** | Hub (`log_expense`) | Turns one sentence into one checked row in `transactions`, or refuses with a reason | Ge YouYou |
| 3 | **Analyst** | Hub (`summarise_spending`), Digest | Totals per category against budget, in code with **no language model**. Skips and counts repeats and unreadable amounts | Rainie |
| 4 | **Coach** | Hub (`budget_advice`) | Two or three sentences of advice using only figures the Analyst returned | Shyne |
| 5 | **Daily Digest** | Schedule, **once a day** | Calls the Analyst and writes one summary row to `agent_log` | Gan Zhen Kang |
| 6 | **Delete** | Hub (`delete_expense`) | Finds one entry, says it back, and deletes only after the user confirms that exact entry | Gan Zhen Kang |
| 7 | **Notes (S5)** | Hub (`notes`) | `store`: splits a document into chunks, saves them to the vector store and adds a row to `documents`. `ask`: retrieves matching chunks and answers only from them, citing the document, or says nothing matches | Kieron |

---

## Hub tools

The hub has **seven tools**, the maximum allowed.

| Tool | Type | Use it for |
|---|---|---|
| `log_expense` | Sub-workflow (Logger) | Recording something that was spent |
| `summarise_spending` | Sub-workflow (Analyst) | Spending amounts, totals, and spending against budget |
| `budget_advice` | Sub-workflow (Coach) | What to do about spending |
| `delete_expense` | Sub-workflow (Delete) | Removing one entry, in two calls with a confirmation |
| `notes` | Sub-workflow (Notes) | Storing a document (`action: store`) or answering from stored documents (`action: ask`). **Not** for spending, budgets, categories or general knowledge |
| `today` | Date & Time | The current date in Singapore, before anything relative such as "yesterday" or "this month" |
| `list_categories` | Google Sheets read | The spending categories and their budgets |

---

## Data

### Google Sheets

Headers are in row one. Nothing in the finance tabs is renamed.

| Tab | Columns |
|---|---|
| `transactions` | `txn_id`, `date`, `amount`, `currency`, `category`, `merchant`, `note`, `source`, `logged_at` |
| `documents` *(new, S5)* | `doc_id`, `title`, `file_name`, `added_on`, `chunk_count` |
| `categories` | `category`, `keywords`, `monthly_budget` |
| `budgets` | `month`, `category`, `budget_amount` |
| `agent_log` | `timestamp`, `session_id`, `user_message`, `tool_called`, `status`, `latency_ms` (turn log, plus one `daily-digest` row a day) |

The six spending categories are food, transport, groceries, entertainment, education and other. S5 adds no new category.

### txn_id rule

`[date]_[amount to 2 d.p.]_[merchant slug]_[HHmm logged]`, for example `2026-12-11_4.50_kopitiam_0915`

- The time is when the entry was logged, in Singapore time, set in code and never by the model.
- The same message sent twice in the same minute gets the same id, so the Analyst counts it once.
- A real second purchase later in the day gets its own id.
- A missing merchant is written as `unknown`.
- Known limit: a repeat sent a minute or more later is not caught.
- The seed rows from Lesson 10 keep their original `date_amount_merchant` ids.

### Vector store

n8n's **Simple Vector Store** (in memory, key `notes_documents`), with OpenAI embeddings.

- **Store:** the text is split into chunks of about 500 characters with 50 characters of overlap. Each chunk is tagged with `doc_id` and `title`, and one row is added to `documents`. `doc_id` is the title in lowercase with spaces as `_`; a title that is already stored is refused.
- **Ask:** the closest chunks are retrieved, and any scoring below 0.3 similarity are dropped. The model answers only from the rest and ends with `(from: <title>)`. With no chunks left, the reply is "Not in your documents."
- **Limit:** the store lives in memory, so restarting n8n empties it while the `documents` rows stay. Before a demo, clear the `documents` rows and store the documents again.

---

## Repository structure

```
.
├── README.md
├── workflows/
│   ├── hub.json
│   ├── logger.json
│   ├── analyst.json
│   ├── coach.json
│   ├── daily_digest.json
│   ├── delete.json
│   └── S5_Notes.json
├── site/
│   └── index.html
├── docs/
│   └── sample_documents/      # made-up documents used in the demo
└── eval/
    ├── eval_prompts.csv       # fixed set E01–E12, never edited
    └── results.md             # before/after runs and failure analysis
```

---

## Setup

1. **Import the spokes first.** In n8n, create a new workflow for each JSON file in `workflows/` and import it. Start with Logger, Analyst, Coach, Delete and Notes. Import the Hub and the Daily Digest last.
2. **Connect your own credentials.** On every Google Sheets node, pick your Sheets credential and the team spreadsheet. On every model and embeddings node, pick your OpenAI credential. The Simple Vector Store needs no credential. Credentials are never stored in this repository.
3. **Clear every red node**, then **publish each spoke**.
4. **Point the hub at the spokes By ID.** Open each spoke, copy its id from the address bar (the part after `/workflow/`), and paste it into the matching tool on the hub using **By ID**, not From list.
5. **Refill the tool input fields.** Setting a Workflow ID clears the input mapping without any warning. Paste the `$fromAI(...)` expressions back into every tool as expressions.
6. **Publish the hub and the digest.** An imported workflow always arrives unpublished, and editing a spoke can unpublish it, so check again after every change.

---

## Running the chat page

1. Serve the site from the `site/` folder:

   ```bash
   cd site
   python -m http.server 8080
   ```

2. Open `http://localhost:8080`. Opening `index.html` by double-clicking sends a null origin and is always refused.
3. In `index.html`, set `webhookUrl` to the hub's chat URL.
4. On the hub's chat trigger, set:
   - **Public:** on
   - **Response mode:** Last Node
   - **Allowed origin:** `http://localhost:8080` (scheme, host and port must all match; never `*`)

The first reply after the hub has been idle is slow. This is a cold start, not a fault.

---

## Example messages

| Message | Expected tool(s) |
|---|---|
| I spent 12 dollars on lunch at Koufu today | `log_expense` |
| How much did I spend in October 2026? | `summarise_spending` |
| What should I do about my spending in October 2026? | `budget_advice` |
| Delete the 2 dollar drink at Test Shop | `delete_expense` (asks to confirm first) |
| Save this as my fee schedule: ... | `notes` (store), replies with chunk and character counts |
| Save the same fee schedule again | `notes` (store), refused as already stored |
| What is the late payment fee in my fee schedule? | `notes` (ask) |
| What do my notes say about the Mars mission? | `notes` (ask), replies that nothing matches |
| What is my semester fee, and how much have I spent on education this month? | `today`, `notes`, `summarise_spending` |

---

## Evaluation

Full results are in [`eval/results.md`](eval/results.md).

- **Fixed set:** E01–E12 from `eval/eval_prompts.csv`, never edited to make the agent pass.
- **Our own set:** S01–S05, testing storing, citing, no match, finance and notes together, and the duplicate document check.
- **Method:** the expected tool is written before each run. Both sets are run in a new chat on the merged build, **before and after** the Notes extension, and the tool that ran is read from the **execution**, not from the reply.
- **Reported:** matches, wrong tools, and over-calls (a tool called when the answer was `none`). For every failure, whether the prompt, the tool or the data was at fault.

### Failure cases (run from the chat page)

| # | Sent | Expected |
|---|---|---|
| 1 | A normal question | It answers, using a tool |
| 2 | The same, with the workflow off | Nothing answers |
| 3 | A request from another page | The request is refused |
| 4 | A request needing a tool the agent does not have | It says so rather than inventing |
| 5 | An empty message | It asks for something to work with |

Cold response time: [x] s · Warm response time: [x] s

---

## Build rules

- The Analyst has **no language model**.
- The turn log sits on a branch **beside** the agent, never after it.
- The allowed origin is our own page's address, **never `*`**.
- At most **seven tools** on the hub.
- Scheduled work runs **once a day**, never every minute, because the model quota is shared by the class.
- Anything that deletes first names the one entry, then waits for confirmation.

---

## Data and privacy

- Only our own or made-up data and documents are used.
- No model API key, Google credential or bot token is stored in this repository, the report or any screenshot.
- All stored data is deleted at the end of the module.

---

## Team

| Name | Role |
|---|---|
| Cai XingMeng | Hub |
| Kieron | Notes (S5) |
| Ge YouYou | Logger |
| Rainie | Analyst |
| Lee Shaine | Coach |
| Gan Zhen Kang | Daily Digest, Delete and Chat Page |

Republic Polytechnic · School of Infocomm
