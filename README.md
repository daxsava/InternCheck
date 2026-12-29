# InternCheck

**Internships shared by PDEU students, checked for scams before you see them.**

| | |
|---|---|
| Team | Team Deadlock: Dax Savaliya, Dhyanaa Mistry, Shresth Singh |
| Live site | <https://interncheck-khaki.vercel.app> |
| Demo video | TODO: link |

## The problem

Students find internships in WhatsApp groups, emails and forwarded posters. Some are scams: they ask for a "registration fee", a "refundable laptop deposit" or an OTP. Many look normal at first and only ask for money after the "offer letter".

## Our solution

InternCheck is a campus internship board with its own scam detector. A post goes on the board only if the detector finds no scam signs. Students can also check any message they receive, and report a post that turns out to be a scam.

The detector is ours: a model we trained, plus rules we wrote. It uses no outside AI service and needs no AI key.

It makes mistakes, so it never calls anything safe. See [Test results](#test-results) and [Limits](#limits).

## Features

- **Internship board** with search and filters for mode, pay and field.
- **Posting with a check.** Problems are explained, and the student can correct the post without retyping it.
- **Scam checker** for pasted messages, screenshots and PDFs such as offer letters. Later messages can be added, because many scams only ask for money at the end.
- **"What happened?" steps** for students who clicked a link, shared an OTP or paid.
- **Student reports.** Three different students reporting a post hides it. A UPI ID, phone number, email address or link reported by three students counts as a strong danger sign everywhere.
- **Link check.** The bot compares each link with the company named, then opens it on the server to see where it really leads and whether the website exists. It uses no outside service or API key.
- **My posts**, where students can edit and recheck their own posts.
- **Home page demo and game.** A scam chat is checked message by message, and visitors guess which of four messages are scams. The real detector gives every verdict.
- **About the bot**, which shows the real test results and limits.
- **Privacy.** Screenshots and PDFs are read in the browser and never uploaded. Messages sent to the checker are not stored. Links in them are opened from our server, without the part after `?`.

### The four results

| Result | When | What happens to a post |
|---|---|---|
| Scam detected | A strong danger sign, such as asking for an OTP, or a very high risk score | Blocked, with reasons |
| Can't say yet | Too little text, or key details are missing. In the checker, also a medium risk score with no other sign | Held; the student sees what is missing |
| Might be a scam | A warning sign, such as any fee. For posts, also a medium risk score | Held until corrected |
| No scam signs found | No danger or warning signs, a low score and all key details | Goes on the board |

## How it works

```mermaid
flowchart LR
  subgraph Browser
    UI[Pages and forms]
    OCR[Screenshot and PDF reader<br/>Tesseract.js, pdf.js]
    OCR -->|text only| UI
  end
  subgraph Server[Next.js server]
    CHECK[Scam check]
    RULES[Our rules]
    MODEL[Our model<br/>model.json]
    CHECK --> RULES
    CHECK --> MODEL
  end
  subgraph Supabase
    DB[(Postgres with<br/>access rules)]
    AUTH[Login]
  end
  UI -->|post or message| CHECK
  UI --> AUTH
  CHECK -->|result| DB
  DB -->|reported UPI IDs,<br/>phones and links| CHECK
  subgraph Training[Training, on our computer]
    DATA[EMSCAD job ads] --> PY[Python and<br/>scikit-learn]
  end
  PY -->|exported once| MODEL
```

- The check always runs on the server, and a result sent by the browser is ignored.
- Database rules stop students from publishing a post themselves, even if they skip the website.
- The model is trained in Python and exported to a JSON file. The website scores text in TypeScript, so no Python server is needed. Tests confirm both give the same scores within 0.000001.

| Folder | Contents |
|---|---|
| `src/app` | Pages |
| `src/lib/detector` | Rules, model scoring and the final decision |
| `ml` | Data cleaning, training and the [full test report](ml/REPORT.md) |
| `supabase/migrations` | Database tables and security rules |
| `scripts/seed.ts` | Demo students, posts and reports |
| `tests/db` | Security tests against a real local database |

## Set up

You need [Node.js](https://nodejs.org) 24 and [Docker](https://www.docker.com/products/docker-desktop/), with Docker running. You don't need Python or the dataset, because the trained model is included.

**1. Install the packages**

```bash
npm ci
```

**2. Start the local database.** The first run downloads several Docker images, so it can take a few minutes.

```bash
npm run db:start
```

**3. Create your settings file**

```bash
cp .env.example .env.local
```

**4. Show the local keys**

```bash
npx supabase status -o env
```

Fill in `.env.local` using the table below. Don't commit this file.

| Setting | Value for local use |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `API_URL` from step 4 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY` from step 4 |
| `SUPABASE_SECRET_KEY` | `SECRET_KEY` from step 4. Server only: it bypasses every access rule |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |
| `ALLOWED_EMAIL_DOMAINS` | Google accounts on these domains may sign in, separated by commas. We use `sot.pdpu.ac.in` |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` | Optional. Needed only for "Continue with Google": see [Google sign-in](#google-sign-in) |
| `DEMO_PASSWORD` | A password you choose for the demo accounts, at least 8 characters |

**5. Add the demo data.** Run this again whenever you change `ALLOWED_EMAIL_DOMAINS`.

```bash
npm run seed
```

**6. Start the site**

```bash
npm run dev
```

Open <http://localhost:3000> and sign in as `aarav.mehta@students.example` with your `DEMO_PASSWORD`.

Choose **Use a demo account** on the sign-in page. It works without any Google setup.

### Google sign-in

Students sign in with their college Google account. The website and the database both refuse accounts from any domain that isn't in `ALLOWED_EMAIL_DOMAINS`.

1. In [Google Cloud](https://console.cloud.google.com/), create a project and set up its OAuth consent screen as an **External** app.
2. Create an OAuth client ID of type **Web application**, with this authorised redirect URI: `http://127.0.0.1:54321/auth/v1/callback`
3. Put the client ID and secret in `.env.local`, then run `npm run db:stop` and `npm run db:start`.

When hosted, add `https://<project-ref>.supabase.co/auth/v1/callback` as a second redirect URI. Enter the ID and secret in Supabase under **Authentication > Sign In / Providers > Google**, and add `https://<your-site>/auth/callback` to Supabase's redirect URLs. Publish the Google app, because in testing mode only the test users you list can sign in.

### Put it online

The site runs on Vercel, with the database on Supabase.

1. Create a Supabase project, then run `npx supabase login`, `npx supabase link` and `npx supabase db push`.
2. In Supabase, set the site URL to your live address. Set up [Google sign-in](#google-sign-in) for it too.
3. In Vercel, add every setting from the table above except `DEMO_PASSWORD` and the two Google ones. Use the live project's values.
4. To add the demo data, put the live values and `DEMO_PASSWORD` in `.env.live`, then run `npx tsx --env-file=.env.live scripts/seed.ts`.
5. Run `vercel deploy --prod`. [.vercelignore](.vercelignore) lists the only files that are uploaded.

### Other commands

| Command | What it does |
|---|---|
| `npm test` | Tests the detector, forms and rules |
| `npm run test:db` | Tests security against the local database, which must be running |
| `npm run typecheck` and `npm run lint` | Check the code |
| `npm run build` | Makes the production build |
| `npm run seed -- --reset` | Deletes the demo posts and adds them again |
| `npm run db:reset` | **Deletes everything** in the local database and rebuilds it. Run the seed again afterwards |
| `npm run db:stop` | Stops the local database |

## Demo steps

The demo students, companies and posts are fictional and carry a "Sample" tag. The real detector checked every one.

1. **Browse the board.** Sign in as `aarav.mehta@students.example` and open an internship.
2. **Check a scam that starts normally.** Open **Check** and add these messages one at a time:

   | Message | Result |
   |---|---|
   | Hello, thank you for applying to our marketing internship. Your interview with the team lead is on Monday at 11 am. | No scam signs found |
   | You are selected, offer letter attached. | No scam signs found |
   | Pay ₹2,000 refundable laptop deposit. | Might be a scam |
   | Send it to quickhire.demo@examplebank | Scam detected, "reported by 4 students" |

3. **Get help.** Under "What happened?", choose **I paid**.
4. **Try to post a scam.** Open **Post**, fill in the form, and put "Pay ₹999 today to quickhire.demo@examplebank" in the description. It is blocked, with reasons.
5. **Report a post.** Open someone else's internship and choose **Stop and report it here**. The post then shows "1 student says they were asked to pay later". After reports from three different students, it leaves the board.

Each student gets 20 checks an hour. To restore the demo posts afterwards, run `npm run seed -- --reset`.

## How we trained the detector

**Data.** We used [EMSCAD](https://www.kaggle.com/datasets/shivamb/real-or-fake-fake-jobposting-prediction), a public set of 17,880 real job ads from 2012 to 2014, published by the University of the Aegean. We did not collect it. After removing copies and near copies, 12,876 ads were left, including 549 scams.

**Cleaning.** Phone numbers, emails, UPI IDs, links and amounts are replaced with general tokens, so the model never learns personal details.

**Model.** TF-IDF on single words and word pairs, with balanced logistic regression. We split the ads 70/15/15 for training, validation and testing, chose every setting on the validation ads, and scored the test ads once at the end.

**Two choices worth knowing.** We left out subject words such as "petroleum" and "engineering", because the model was holding back genuine ads in those fields. We also left out the company profile column, because it would have made the results look better than they are on our site.

**Rules.** The rules cover fees, OTP requests, pressure, unrealistic pay, imitation links and sender addresses, requests for Aadhaar or PAN, reported UPI IDs and payment requests after an offer. They understand "no registration fee" and common Hinglish such as "fees bharo".

To train it again, download EMSCAD and save it as `data/raw/emscad/fake_job_postings.csv`. Python 3.12 or newer is needed.

```bash
python3 -m venv .venv
```

```bash
.venv/bin/pip install -r ml/requirements.txt
```

```bash
.venv/bin/python ml/train.py
```

This compares settings using the validation ads. Adding `--final` scores the test ads and replaces the model and the report.

## Test results

These are for **the model alone**, without our rules, on 1,932 ads it had never seen (83 scams). We used the first 80 words of each ad, about the length of a student's post.

| Risk score | Scams caught (recall) | Genuine ads flagged by mistake | Precision | F1 |
|---|---|---|---|---|
| 36 or more: held | 61 of 83 (73%) | 167 of 1,849 (9%) | 27% | 0.39 |
| 94 or more: blocked | 13 of 83 (16%) | 1 of 1,849 | 93% | 0.27 |

On wording alone, the model misses about one scam in four, so the rules matter as much as the model. We have not measured the rules, or the two together, on real scam messages. The [full report](ml/REPORT.md) has the confusion matrices and ten mistakes.

## Limits

- **It misses scams.** A scam that reads like a normal post can get through, and "No scam signs found" is not a guarantee.
- **The training ads are old**, in English, and mostly from the US and UK. We have not measured the model on Indian, Hinglish or WhatsApp messages, where the rules do most of the work.
- **The test had only 83 scams**, so the results could easily move by several points.
- **It can't check every fact.** It opens links, but it can't confirm who owns a website or that a company exists. If a student says a company charges nothing, it can't know otherwise.
- **Known companies only.** The checks for imitation links and free email addresses cover 32 large companies.
- **Reports can be misused.** Three students working together could hide a genuine post, or get a real company's link treated as a danger sign. There is no admin to appeal to, but a poster can edit and recheck a hidden post once.
- **PDFs:** only the first 10 pages are read, and locked PDFs can't be opened.
- **Screenshots and scanned PDFs are read in English only**, and blurry photos will have mistakes.

## If you are scammed

Call **1930**, the national cybercrime helpline, and contact your bank immediately. Then file a complaint at [cybercrime.gov.in](https://cybercrime.gov.in).

## Credits

- **Website:** [Next.js](https://nextjs.org), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com), [Zod](https://zod.dev)
- **Font:** [Archivo](https://fonts.google.com/specimen/Archivo), by Omnibus-Type
- **Database and login:** [Supabase](https://supabase.com)
- **Screenshot reading:** [Tesseract.js](https://github.com/naptha/tesseract.js)
- **PDF reading:** [PDF.js](https://github.com/mozilla/pdf.js)
- **Training:** [scikit-learn](https://scikit-learn.org), [pandas](https://pandas.pydata.org), [NumPy](https://numpy.org)
- **Tools:** [TypeScript](https://www.typescriptlang.org), [Vitest](https://vitest.dev), [ESLint](https://eslint.org), [tsx](https://github.com/privatenumber/tsx)
- **Data:** EMSCAD, the Employment Scam Aegean Dataset, University of the Aegean
- **Coding help:** built with [Claude Code](https://claude.com/claude-code). It is not used by the website or the detector.

This is a student project and is not an official PDEU service.
