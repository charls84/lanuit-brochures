import { nextPeriod, periodLabel } from "@/features/brochure/pages";

export type MonthOption = { value: string; label: string };

/** Meses para elegir: desde el actual (hora de Colombia), más los que ya se estén usando. */
export function monthOptions(count: number, include: string[] = []): MonthOption[] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit" }).format(new Date());
  const values = new Set(include);
  let period = `${today}-01`;
  for (let i = 0; i < count; i++) {
    values.add(period);
    period = nextPeriod(period);
  }
  return [...values].sort().map((value) => ({ value, label: periodLabel(value).replace(",", "") }));
}
