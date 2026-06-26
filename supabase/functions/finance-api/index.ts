import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const CURRENCY_RATES: Record<string, number> = { IDR: 1, USD: 16500, USDT: 16500 };
const PASSIVE_CATEGORIES = ["Passive Income", "Asset Royalties", "Shorts Revenue", "Game Sales"];
const FREEDOM_TIERS = [
  { label: "PewDiePie Lite", min: 100_000_000 },
  { label: "Comfort", min: 40_000_000 },
  { label: "Lean", min: 15_000_000 },
];

function toIDR(amount: number, currency: string): number {
  return amount * (CURRENCY_RATES[currency] ?? 1);
}

export default {
  fetch: withSupabase({ auth: ["none"] }, async (req, ctx) => {
    const db = ctx.supabase;

    if (req.method !== "GET") {
      return Response.json({ error: "Only GET is supported" }, { status: 405 });
    }

    const url = new URL(req.url);
    const type = url.searchParams.get("type") || "snapshot";
    const profile = url.searchParams.get("profile") || "Business";
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100", 10), 1000);
    const offset = parseInt(url.searchParams.get("offset") || "0", 10);
    const dateFrom = url.searchParams.get("date_from") || "";
    const dateTo = url.searchParams.get("date_to") || "";

    // CORS headers
    const headers = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "apikey, Authorization, Content-Type",
    };

    if (req.method === "OPTIONS") {
      return new Response(null, { headers, status: 204 });
    }

    try {
      if (type === "full") {
        return await handleFull(db, profile, limit, offset, dateFrom, dateTo, headers);
      }
      return await handleSnapshot(db, profile, headers);
    } catch (err) {
      return Response.json({ error: String(err) }, { headers, status: 500 });
    }
  }),
};

async function handleSnapshot(
  // deno-lint-ignore no-explicit-any
  db: any,
  profile: string,
  headers: Record<string, string>,
) {
  const [txRes, fixedRes] = await Promise.all([
    db.from("transactions").select("*").eq("profile_name", profile),
    db.from("fixed_transactions").select("*").eq("profile_name", profile),
  ]);
  if (txRes.error) throw new Error(txRes.error.message);
  if (fixedRes.error) throw new Error(fixedRes.error.message);

  const transactions = txRes.data || [];
  const fixedTransactions = fixedRes.data || [];

  const perCurrency: Record<string, { income: number; expense: number }> = {
    IDR: { income: 0, expense: 0 },
    USD: { income: 0, expense: 0 },
    USDT: { income: 0, expense: 0 },
  };
  for (const t of transactions) {
    if (t.category === "Balance Move") continue;
    if (t.type === "income") perCurrency[t.currency].income += t.amount;
    else perCurrency[t.currency].expense += t.amount;
  }

  const perCurrencySnapshot = Object.entries(perCurrency).map(([currency, { income, expense }]) => ({
    currency,
    income,
    expense,
    net: income - expense,
    incomeIDR: toIDR(income, currency),
    expenseIDR: toIDR(expense, currency),
    netIDR: toIDR(income - expense, currency),
  }));

  const liquid = perCurrencySnapshot.reduce((s, c) => s + c.netIDR, 0);

  const monthlyBurn = fixedTransactions
    .filter((t: any) => t.type === "expense")
    .reduce((s: number, t: any) => s + toIDR(t.amount, t.currency), 0);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const cmTxs = transactions.filter((t: any) => t.date.startsWith(currentMonth) && t.category !== "Balance Move");
  const cmIncome = cmTxs.filter((t: any) => t.type === "income").reduce((s: number, t: any) => s + toIDR(t.amount, t.currency), 0);
  const cmExpense = cmTxs.filter((t: any) => t.type === "expense").reduce((s: number, t: any) => s + toIDR(t.amount, t.currency), 0);
  const cmPassive = cmTxs
    .filter((t: any) => t.type === "income" && PASSIVE_CATEGORIES.includes(t.category))
    .reduce((s: number, t: any) => s + toIDR(t.amount, t.currency), 0);

  const currentTier = FREEDOM_TIERS.find(t => cmPassive >= t.min);

  const data = {
    snapshot: {
      liquid,
      monthlyBurn,
      bufferTarget: monthlyBurn * 13,
      redLine: monthlyBurn * 3,
      monthsOfBurn: monthlyBurn > 0 ? Math.round((liquid / monthlyBurn) * 10) / 10 : 0,
      perCurrency: perCurrencySnapshot,
      currentMonth: { income: cmIncome, expense: cmExpense, passiveIncome: cmPassive },
      freedomTier: currentTier?.label || null,
    },
    timestamp: new Date().toISOString(),
  };

  return Response.json(data, { headers });
}

async function handleFull(
  // deno-lint-ignore no-explicit-any
  db: any,
  profile: string,
  limit: number,
  offset: number,
  dateFrom: string,
  dateTo: string,
  headers: Record<string, string>,
) {
  let txQuery = db
    .from("transactions")
    .select("*", { count: "exact" })
    .eq("profile_name", profile);
  if (dateFrom) txQuery = txQuery.gte("date", dateFrom);
  if (dateTo) txQuery = txQuery.lte("date", dateTo);

  const [txRes, fixedRes] = await Promise.all([
    txQuery.order("date", { ascending: false }).range(offset, offset + limit - 1),
    db.from("fixed_transactions").select("*").eq("profile_name", profile).order("category", { ascending: true }),
  ]);
  if (txRes.error) throw new Error(txRes.error.message);
  if (fixedRes.error) throw new Error(fixedRes.error.message);

  const data = {
    transactions: txRes.data || [],
    fixedTransactions: fixedRes.data || [],
    total: txRes.count || 0,
    limit,
    offset,
    timestamp: new Date().toISOString(),
  };

  return Response.json(data, { headers });
}
