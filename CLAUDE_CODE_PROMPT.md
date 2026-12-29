# Build InternCheck: a campus internship board with our own scam detector

You are building a complete web app for a 36-hour hackathon. Read this whole file before you start. Work through the phases in order, and keep the app runnable at the end of each one.

## 1. The product

Students at PDEU post internships they have found. Before a post is visible to anyone else, our own scam detector checks it. Other students browse the board and apply through the post's link. Students can also check any suspicious message or screenshot.

Many scams look normal at first and ask for money only after an "interview" or offer letter. The app therefore keeps checking after a post goes live, through student reports, and lets students add later messages to an earlier check.

**Pitch:** "Internships shared by PDEU students, checked for scams before you see them."

**Hard constraints**

- Do NOT use any external AI API or hosted model (Gemini, OpenAI, Claude, Hugging Face inference or similar). The detector is a model we train ourselves, plus our own rules.
- There is NO admin role and no manual approval. The bot decides.
- The app must need no AI API key.
- Tesseract.js is allowed, only to read text from screenshots in the browser.

**Do not build:** resume uploads, chat between students, payments, a mobile app, WhatsApp or Telegram bots, or support for other colleges.

## 2. Tech stack

- Next.js (App Router, current stable version) with TypeScript in strict mode
- Tailwind CSS
- Supabase for Postgres and login
- Python with pandas and scikit-learn, for training only
- Tesseract.js, running in the browser
- Vitest for tests
- Vercel for hosting

The model is trained in Python and exported to a JSON file. The website scores text in TypeScript from that file, so no Python server is needed.

## 3. The scam detector

### 3.1 Our training data

Our dataset is in `data/raw/`. Before writing training code:

1. Inspect the files. Report the columns, the row count, the label values, the class balance, and duplicate and empty rows.
2. Map the labels to `scam` (1) and `genuine` (0). If the meaning of a label is unclear, ask me. Never guess labels.
3. If there is no data, stop and tell me. Never invent training data and present it as real.

Clean the data as follows:

- Remove exact and near duplicates BEFORE splitting, so copies cannot land in both train and test.
- Replace phone numbers, emails, UPI IDs, URLs, money amounts and other long numbers with tokens such as `tokphone`, `tokemail`, `tokupi`, `tokurl`, `tokmoney` and `toknum`. This keeps personal details out of the model.
- Lowercase the text and normalise Unicode and whitespace. Keep Hindi and Hinglish words.

`data/raw/` may contain personal information. Add it to `.gitignore` and never commit it.

### 3.2 Training (`ml/train.py`)

- Stratified split: 70% train, 15% validation, 15% test, with a fixed seed.
- TF-IDF on word unigrams and bigrams, then `LogisticRegression` with `class_weight="balanced"`. Limit the vocabulary to about 5,000 terms.
- Choose the settings and thresholds on the validation set only. Use the test set once, at the end.
- Export the vocabulary, IDF values, weights, intercept, thresholds and version to `src/lib/detector/model.json`.
- Write `ml/REPORT.md` with the dataset size, class balance, precision, recall, F1, confusion matrix, and 10 test mistakes with personal details masked. Report the real numbers even if they are poor.

### 3.3 Scoring in TypeScript (`src/lib/detector/`)

- Reproduce the Python cleaning, tokenising, TF-IDF and scoring exactly.
- Python must export at least 50 texts with their expected scores. Add a test proving the TypeScript scores match within 0.000001.
- Return the words that pushed the score up the most, for the explanation.

### 3.4 Rules

Each rule returns an id, a severity and a plain-English reason.

**Strong danger signs**

- Asks for an OTP, UPI PIN, password, CVV or card details
- Asks for a fee or deposit AND either pressures the student or gives a UPI ID to pay
- Contains a UPI ID, phone number or link reported by 3 or more different students

**Warning signs**

- Asks for any fee or deposit, including for a laptop, certificate, training, background check or "refundable" deposit
- The poster answered "Yes" to "Does this company charge anything at any stage?"
- Says the student is selected without an interview
- Sends an offer letter and then asks for a payment, in the same text or in a later message
- Contains an identifier reported by 1 or 2 students, or found in an earlier post the bot blocked
- Promises unrealistic pay, or guarantees a job or income
- Uses pressure, such as "only today" or "last 2 seats"
- Uses a shortened link, or a link whose domain imitates a known company
- Uses a free email address while claiming to be a large company
- Moves the hiring process only to WhatsApp or Telegram

Handle negation. "No registration fee", "we never ask for money" and "never share your OTP" must NOT trigger the fee or OTP rules. "No experience needed, pay ₹999 registration" MUST trigger the fee rule. Also handle common Hinglish, such as "fees bharo" and "paisa bhejo".

The multi-stage rules must not fire on normal hiring text, such as "we will provide a laptop", "certificate on completion", "selected after two interviews", or an offer letter that only states the stipend the company will pay.

Do not confuse emails with UPI IDs: `name@bank` is a UPI ID, while `name@company.com` is an email.

### 3.5 Final result

Apply these in order:

| Order | Result | Condition | Effect on a post |
|---|---|---|---|
| 1 | `SCAM` | Any strong danger sign, or a score at or above the high threshold | Blocked, with reasons |
| 2 | `CANT_SAY` | Too little text, key details missing, or too few words the model knows | Not posted; ask for exactly what is missing |
| 3 | `MIGHT_BE_SCAM` | Any warning sign, or a score between the thresholds | Not posted; the student corrects or adds details, then rechecks |
| 4 | `GOOD_TO_GO` | Low score, no rule triggered and all key details present | Posted immediately |

If warning signs AND missing details both apply, return `MIGHT_BE_SCAM` and also list what is missing.

Key details for an internship are company, role, description, stipend (or "unpaid"), and an application link or official contact. For the scam checker, use only the text checks and do not require these fields.

**Conversations:** the scam checker can receive several messages in order. Join them oldest first, then run the model and every rule on the full conversation, not only on the newest message. Rules that depend on order, such as an offer letter followed by a payment request, use the message order. Adding a harmless message must never clear a rule that an earlier message triggered.

**User-facing labels:** "Scam detected", "Might be a scam", "Can't say yet" and "No scam signs found". Never show "safe", "verified" or "100%". Under the last label, add: "This is not a guarantee. Never pay to get an internship."

Show the reasons first. Call the number a "risk score", not a probability.

## 4. Pages

1. **`/` Landing:** the pitch, how it works in 3 steps, and buttons for the board and the checker.
2. **`/login`:** "Continue with Google" for students, and a password form for the demo accounts.
3. **`/internships` Board:** cards with role, company, stipend, mode, location, deadline, who posted it and the check label. Include search and filters for mode, paid or unpaid, and field.
4. **`/internships/new` Post:** the form for company, role, description, field, mode, location, stipend, deadline, contact and application link. An optional screenshot upload uses OCR to fill in what it can, and the student confirms the text. "Check and post" shows the result with reasons, and lets the student correct the form without losing anything.
   - **Required question:** "Does this company charge anything at any stage?" with the answers **No**, **Yes** and **Not sure**. Nothing is selected by default.
   - **Yes** requires the amount and the reason, and is a warning sign.
   - **Not sure** shows this note: "Ask the company before you apply. A genuine internship should not ask you to pay." It is not a warning sign or a missing detail, and does not block the post.
5. **`/internships/[id]` Details:** the full post, the check result, an Apply button that opens the link in a new tab, and a Report button with a reason.
   - Every live post shows: "Asked to pay later? Stop and report it here." This opens the report form with "They asked me for money" selected.
   - "They asked me for money" is a report type with optional stage (before interview, after interview, after offer letter, after joining), amount and UPI ID.
   - From the first such report, the post shows "1 student says they were asked to pay later", with the real number of students. Show it on the board card too.
6. **`/check` Scam checker:** a chat-style screen. The student pastes a message or uploads a screenshot, checks the OCR text, and gets a result, reasons and matching campus reports. The bot then asks "What happened?" and shows the steps from section 5. The student can report the identifiers found.
   - After a result, "Add a later message" lets the student paste or upload what came next. The bot rechecks the full conversation and says what changed, for example "New: asks for a laptop deposit after the offer letter".
   - Keep the conversation in the browser session only, with a "Clear conversation" button. The server receives the text to check it, but must not store or log it.
7. **`/my-posts`:** the student's own posts, with status, reasons, edit and recheck.
8. **`/about-bot`:** how the detector works, its real test results from `ml/REPORT.md`, and its limits.

**Design:** clean, friendly and mobile-first, and usable at 360px wide. Pair every result colour with an icon and text. Include loading, empty and error states, visible keyboard focus and labelled inputs. Do not use the PDEU logo.

## 5. "What happened?" steps

Hard-code this content. Do not generate it.

- **I only received it:** don't reply or pay. Block the sender. Report it through Chakshu on sancharsaathi.gov.in.
- **I clicked the link:** close it and enter nothing. If you entered a password, change it from the real site and turn on two-step verification. If you installed an app, disconnect from the internet, uninstall it and get the phone checked.
- **I shared an OTP or bank details:** call your bank now, using the number on your card or its official website. Ask them to block the card or account access. If money has left your account, follow the next steps too.
- **I paid:** call 1930, the national cybercrime helpline, immediately. Contact your bank. File a complaint at cybercrime.gov.in. Keep the screenshots, transaction ID and chat.

## 6. Database

Create SQL migrations in `supabase/migrations/`:

- `profiles`: id (auth user), name, branch, year, is_demo
- `internships`: all form fields, including charges_fee (`no`, `yes`, `not_sure`), fee_amount and fee_reason, poster_id, status (`draft`, `live`, `needs_info`, `blocked`, `hidden`), is_demo, timestamps
- `checks`: internship_id (nullable), user_id, result, risk score, reasons (JSON), model version, created_at. For scam checker results, store rule ids only: no message text, quotes or matched words
- `post_reports`: internship_id, reporter_id, type (including `asked_for_money`), reason, and optional stage, amount and UPI ID; unique per reporter and post
- `identifier_reports`: type (`upi`, `phone`, `url`), normalised value, reporter_id, scam type; unique per reporter and value
- `bot_flags`: identifiers from posts the bot blocked. Keep these separate from student reports, and never count them as student reports.

**Reporting rules**

- Three different students reporting a live post hides it immediately and triggers a recheck that shows the reports as a reason.
- Reports of every type count together. One or two "They asked me for money" reports show the note on the post but do not hide it.
- A student who already reported a post can change that report to "They asked me for money" if it happens later. It still counts as one student.
- A UPI ID given in a report is also saved in `identifier_reports` for that student. Show reported amounts and UPI IDs only as part of a check result, never with the reporter's name.
- The poster can edit and recheck a hidden post. If it goes live again and gets 3 new reports, it stays hidden permanently.
- A student cannot report their own post.
- Say "reported by 3 students". Never call a named person a scammer.

**Security**

- Turn on Row Level Security for every table. Students can edit only their own posts, and only `live` posts are visible to others.
- Run the check on the server for every publish and every edit of a live post. Never trust a result or status sent from the browser. Database policies must stop a student from setting a post to `live` directly.
- Validate all input with Zod. Accept only `http` and `https` links, and open a submitted link only through `src/lib/link-lookup.ts`, which refuses private addresses, other ports and long redirect chains. (Changed on 29 December: links are now checked for where they lead.)
- Limit checks to 20 per user per hour. Each message added to a conversation counts as one check.
- Keep the Supabase service key on the server. Put secrets in `.env.local`, never commit them, and provide `.env.example`.
- Process screenshots in the browser only. Do not upload or store them. Remind students to hide OTPs and account numbers.

**Login:** students sign in with Google through Supabase, limited on the server and in the database to the domains in `ALLOWED_EMAIL_DOMAINS` (`sot.pdpu.ac.in`). Only the demo users have passwords. Create them already confirmed, through the seed script.

## 7. Demo data

Create `scripts/seed.ts`. It must be safe to run more than once, read the demo password from `DEMO_PASSWORD`, and mark every record with `is_demo = true`. Show a small "Sample" tag on demo posts. These people and companies are fictional.

### 18 demo students

```csv
name,email,branch,year
Aarav Mehta,aarav.mehta@students.example,Computer Engineering,3
Diya Shah,diya.shah@students.example,Computer Engineering,2
Kabir Joshi,kabir.joshi@students.example,Information Technology,3
Riya Patel,riya.patel@students.example,Information Technology,4
Vivaan Desai,vivaan.desai@students.example,Mechanical Engineering,3
Ananya Trivedi,ananya.trivedi@students.example,Electrical Engineering,2
Arjun Nair,arjun.nair@students.example,Petroleum Engineering,4
Ishita Rao,ishita.rao@students.example,Chemical Engineering,3
Harsh Solanki,harsh.solanki@students.example,Civil Engineering,2
Meera Iyer,meera.iyer@students.example,Computer Engineering,4
Yash Parmar,yash.parmar@students.example,Electronics and Communication,3
Sneha Kulkarni,sneha.kulkarni@students.example,Business Administration,1
Rohan Bhatt,rohan.bhatt@students.example,Computer Engineering,1
Zoya Khan,zoya.khan@students.example,Liberal Studies,2
Dev Chauhan,dev.chauhan@students.example,Mechanical Engineering,4
Nisha Reddy,nisha.reddy@students.example,Information Technology,2
Aditya Verma,aditya.verma@students.example,Electrical Engineering,3
Tanvi Dave,tanvi.dave@students.example,Business Administration,2
```

### Demo internships

Write a realistic description of 50 to 100 words for each one.

| Company (fictional) | Role | Mode | Stipend | Expected result |
|---|---|---|---|---|
| Nimbus Ledger Labs | Frontend Developer Intern | Remote | ₹12,000/month | GOOD_TO_GO |
| GreenVolt Analytics | Data Analyst Intern | Ahmedabad | ₹10,000/month | GOOD_TO_GO |
| Sabarmati Robotics | Mechanical Design Intern | Gandhinagar | ₹8,000/month | GOOD_TO_GO |
| PaperKite Studio | UI Design Intern | Hybrid | ₹9,000/month | GOOD_TO_GO |
| BlueDune Energy | Process Engineering Intern | Vadodara | ₹11,000/month | GOOD_TO_GO |
| Lotus Loop Foundation | Content Intern | Remote | Unpaid | GOOD_TO_GO |
| QuickHire Global | Data Entry Intern: "earn ₹30,000 a week", pay ₹999 today to `quickhire.demo@examplebank` | Remote | ₹30,000/week | SCAM |
| StarPath Careers | HR Intern: asks for an OTP to "verify" the application | Remote | ₹20,000/month | SCAM |
| SkillBridge Works | Marketing Intern: requires a ₹1,500 training kit | Remote | ₹7,000/month | MIGHT_BE_SCAM |
| Unknown | "Intern needed, DM me" | Not given | Not given | CANT_SAY |

- Use only `.example` links and emails.
- Answer the charges question "Yes" for QuickHire Global and SkillBridge Works, "Not sure" for StarPath Careers and Unknown, and "No" for the rest.
- Spread the posts across different students.
- Add reports of `quickhire.demo@examplebank` from 4 different demo students, so the checker shows "Reported by 4 students".
- Run every demo post through the REAL detector. Never hard-code its result. If a result differs from the expected one, tell me why. Do not add special cases for demo posts.
- Never include demo posts in the training data.

## 8. Tests

Cover at least:

- Python and TypeScript scores match.
- Every rule has a case that triggers it and one that does not, including the negation and Hinglish examples.
- All four results, and the order in section 3.5.
- UPI IDs and emails are told apart.
- The charges question: it is required, "Yes" gives a warning sign, and "Not sure" alone does not block a post.
- A conversation that starts normally and asks for money later. The first message alone triggers no rule; adding "You are selected, offer letter attached" and then "Pay ₹2,000 refundable laptop deposit" gives at least `MIGHT_BE_SCAM`. Adding a UPI ID to pay gives `SCAM`.
- A normal conversation with an interview, an offer letter and a stipend triggers no multi-stage rule.
- A harmless message added afterwards does not clear an earlier warning.
- Conversation text is not written to the database or the server logs.
- A student cannot publish a blocked post by calling the API directly or by writing to the database.
- Three different reporters hide a post, and one student reporting repeatedly does not. One "They asked me for money" report shows the note and leaves the post live. Three different students hide it, even with mixed report types.
- The full flow: sign in, post a genuine internship and see it on the board, then post the fake one and see it blocked.

## 9. Build order

1. **Inspect and plan.** Check the dataset, list any questions together in one message, and show a short plan. Wait for my answers only if something blocks you.
2. **Detector.** Training, export, TypeScript scoring, rules, tests and report.
3. **Foundation.** Project setup, migrations, security policies, login and seed script.
4. **Posting flow.** Post form, server check, result screen, board and details page.
5. **Scam checker.** Text, screenshot, later messages, matches and next steps.
6. **Reports.** Report button, "They asked me for money" reports and note, automatic hiding, recheck and My Posts.
7. **Polish.** Mobile layout, empty and error states, About the bot page.
8. **Handover.** README and deployment to Vercel. Ask me before you deploy.

After each phase, run the type check, lint, tests and build. Fix failures before moving on. Then tell me in a few lines what works, how to see it and what is next. Commit after each phase with a clear message.

**Deadline:** submissions close on 30 December at 9:00 PM IST, and a commit after that disqualifies us. Make no commits after 7:00 PM IST that day unless I ask. If time runs short, cut from phase 7 first, and never cut the detector, posting flow or server-side checks.

## 10. README

Include the problem, solution, features, a simple architecture diagram, setup steps, environment variables, how the detector was trained, its real test results and limits, demo steps, and credits for open-source tools. Leave a place for team names, the demo video and the live link.

## 11. Finished means

- A new developer can run the project from the README.
- All tests and the production build pass.
- The four results work with real detector output.
- No external AI API is called anywhere.
- No secrets, raw data or personal details are in the repository.
- You have told me honestly about anything unfinished or weak.

Start with phase 1 now.
