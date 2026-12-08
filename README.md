# Staff Assignment Planner

A Vite + React + TypeScript planner backed by Supabase.

## Required setup

The web app needs a Supabase project; the GitHub repository and Vercel deployment alone do not provide a database.

1. Create or select the Supabase project that will store this planner's data.
2. Apply every SQL migration in `supabase/migrations/` in filename order. You can use the Supabase CLI (`supabase link`, then `supabase db push`) or run the SQL files in the Supabase SQL Editor.
3. In Vercel, open this project's **Settings → Environment Variables** and add the following for every environment you use (at least Production; Preview and Development if needed):
   - `VITE_SUPABASE_URL` — the Supabase project URL.
   - `VITE_SUPABASE_ANON_KEY` — the Supabase publishable/anon key.
4. Redeploy after saving environment variables. Vite embeds `VITE_*` values at build time, so an old deployment will not pick them up.

Do not put a Supabase `service_role` key in a `VITE_*` variable or in GitHub; client-side values are public in the built website. `.env.example` lists the local variable names. Copy it to `.env.local` for local development and fill in the values there.

## Vercel build settings

Vercel should detect this as a Vite project. If settings need to be entered manually, use:

- Framework preset: **Vite**
- Root directory: repository root (`.`)
- Install command: `npm install` (or the detected npm install command)
- Build command: `npm run build`
- Output directory: `dist`

The project has no server-side API routes. Database reads and writes go directly from the browser to Supabase.

## 2027 clean start policy

The planner starts at `2027-01-01`, configured in `src/config/planner.ts`. Assignment generation ignores all dates before that value. The migration `supabase/migrations/20261205100000_clean_start_2027.sql` clears old assignments, imported assignment history, leave rows, call plans, and holidays while preserving employees and task types.

`Weekend` is a normal task/call type in this application. It does not mean Saturday or Sunday is closed. A date is skipped only when it is explicitly present in `public_holidays`.

The clean-start migration is intentionally destructive. Apply it only to the Supabase project that is being reset for this planner. Future assignment history is retained as an audit trail after the reset; the old 2026 history is not used for balancing.

## Local development

```sh
npm ci
cp .env.example .env.local
# Fill in the Supabase project URL and anon key in .env.local
npm run dev
```

Validation commands:

```sh
npm run build
npm run typecheck
npm run lint
```

## Security notice

The current SQL migrations create permissive Row Level Security policies that allow unauthenticated visitors to read and modify planner rows. This is not appropriate for real staff or leave data on a public site. Before using real data, add an authentication flow and change the database policies to restrict access to authorized users. The Supabase anon/publishable key is not a substitute for access control.

## မြန်မာဘာသာဖြင့် စနစ်အသုံးပြုပုံ

### အုပ်ချုပ်သူ/စီမံခန့်ခွဲသူအတွက်

1. **ဝန်ထမ်းစာရင်း** တွင် ဝန်ထမ်းအသစ်ထည့်ပါ၊ အလုပ်ဝင်ရက်၊ အလုပ်ထွက်ရက်နှင့် အလုပ်ထွက်ရသည့်အကြောင်းရင်းကို စီမံပါ။ တာဝန်၊ ခွင့် သို့မဟုတ် မှတ်တမ်းရှိပြီးသားဝန်ထမ်းကို အပြီးဖျက်၍မရပါ။ မှတ်တမ်းထိန်းသိမ်းရန် အလုပ်ထွက်ရက်သတ်မှတ်ပါ။
2. **လုပ်ငန်းအမျိုးအစားများ** တွင် ခွဲဝေပေးမည့်တာဝန်များကို ထည့်ပါ။ အသုံးပြုနေသောတာဝန်တစ်ခုကို ဖျောက်ထားနိုင်သော်လည်း သိမ်းထားပြီးသားအစီအစဉ်ပါဝင်ပါက အပြီးဖျက်မည့်အစား ဖျောက်ထားပါ။
3. **ခွင့်နှင့် သင်တန်း** တွင် ဝန်ထမ်းတစ်ဦးနှင့် ရက်စွဲကို ရွေးပါ။ တစ်ရက်လုံးခွင့်ကို အဲဒီရက်၏တာဝန်မှ ဖယ်ထုတ်ပြီး နေ့တစ်ဝက်ခွင့်ကို တာဝန်တစ်ဝက်အဖြစ် မျှတမှုတွက်ချက်ရာတွင် ထည့်တွက်သည်။ ရက်အပိုင်းအခြားထည့်သည့်အခါ စနေ၊ တနင်္ဂနွေနှင့် ရုံးပိတ်ရက်များကို ခွင့်ရက်အဖြစ် မထည့်ပါ။
4. **ပြက္ခဒိန် ခြွင်းချက်များ** တွင် ရုံးပိတ်ရက်ထည့်ပါ။ စနေ/တနင်္ဂနွေသည် ပုံမှန်ပိတ်ပြီး အလုပ်လုပ်မည့်ပိတ်ရက်အဖြစ် သတ်မှတ်ထားမှသာ ထိုရက်တွင် အစီအစဉ်ဆွဲနိုင်သည်။ အများပြည်သူရုံးပိတ်ရက်ကို အမြဲပိတ်ထားသည်။
5. **တာဝန်ခွဲဝေမှုအစီအစဉ်** တွင် ပထမဦးစွာ နေ့အလိုက် ခေါ်ဆိုမှုအစီအစဉ်နှင့် လိုအပ်သည့်လူဦးရေကို သတ်မှတ်ပါ။ ခွင့်ယူထားသူကိုဖယ်ပြီးနောက် စုစုပေါင်းလိုအပ်သူက အလုပ်လုပ်နိုင်သူထက်များပါက စနစ်က လူဦးရေ/အလုပ်အမျိုးအစားကို အလိုအလျောက်လျှော့မချဘဲ အမှားပြကာ ထိုရက်ကို မခွဲဝေပါ။ ထို့နောက် နောက်အလုပ်လုပ်ရက် သို့မဟုတ် တစ်ပတ်စာကို အလိုအလျောက်ခွဲဝေပါ။ မျှတမှုဦးစားပေးမှာ (က) လအတွင်း ထိုအလုပ်ကို နည်းသူ၊ (ခ) စုစုပေါင်းတာဝန်နည်းသူ၊ (ဂ) ထိုအလုပ်ကို ယခင်က နည်းသူ၊ (ဃ) အပတ်အတွင်းထိုအလုပ်နည်းသူ၊ (င) နောက်ဆုံးတာဝန်ယူခဲ့သည်မှာ ကြာသူ ဖြစ်သည်။ အညီအမျှဖြစ်လျှင် ဝန်ထမ်းစာရင်းအစဉ်ကို အသုံးပြုသည်။
6. ကိုယ်တိုင်ပြောင်းလဲထားသောတာဝန်ကို အလိုအလျောက်ပြန်ခွဲရာတွင် ထိန်းသိမ်းထားပြီး၊ နောက်နေ့များ၏ မျှတမှုတွက်ချက်ရာတွင်လည်း ထည့်တွက်သည်။ ပြင်ဆင်မှုမှတ်တမ်းတွင် ယခင်နှင့်အသစ်တာဝန်ကို သိမ်းဆည်းသည်။
7. ယနေ့နှင့် အတိတ်ရက်များ၏ ခေါ်ဆိုမှုအစီအစဉ်ကို ပြင်၍မရပါ။ ၂၀၂၇ ဇန်နဝါရီ ၁ ရက်မတိုင်မီရက်များကို အလိုအလျောက်အစီအစဉ်သစ်ခွဲရာတွင် မသုံးပါ။

### အသုံးပြုခွင့်နှင့် ဒေတာလုံခြုံရေး သတိပြုရန်

လက်ရှိဗားရှင်းတွင် အကောင့်ဝင်ခြင်းနှင့် User/Admin အခန်းကဏ္ဍအလိုက် ခွင့်ပြုချက်ခွဲခြားခြင်း မပါသေးပါ။ ဝဘ်ဆိုက်သို့ ဝင်ရောက်နိုင်သူအားလုံးက စီမံခန့်ခွဲမှုစာမျက်နှာများနှင့် ဒေတာများကို ကြည့်ရှု/ပြင်ဆင်နိုင်သည်။ Repository ထဲက Supabase RLS မူဝါဒများလည်း ခွင့်ပြုချက်ကျယ်ပြန့်နေကြောင်း သိထားရပါမည်။ တကယ့်ဝန်ထမ်း၊ ခွင့်နှင့် ကိုယ်ရေးအချက်အလက်များ အသုံးမပြုမီ Supabase Auth နှင့် သက်ဆိုင်သူသာဝင်ရောက်နိုင်မည့် RLS မူဝါဒများကို သတ်မှတ်ပါ။ CSV ပုံစံဖိုင်တင်သွင်းရာတွင် စနစ်ဖတ်နိုင်ရန် ကော်လံခေါင်းစဉ်များကို အင်္ဂလိပ်အတိုင်းထားပါ။
