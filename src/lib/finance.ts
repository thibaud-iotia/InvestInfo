/** Monthly payment (principal + interest) of an amortizing loan. */
export function monthlyPayment(capital: number, annualRatePct: number, years: number): number {
  if (capital <= 0 || years <= 0) return 0
  const n = years * 12
  const t = annualRatePct / 100 / 12
  if (t === 0) return capital / n
  return (capital * t) / (1 - Math.pow(1 + t, -n))
}

/** Monthly borrower insurance, computed on the initial capital. */
export function monthlyInsurance(capital: number, insuranceRatePct: number): number {
  if (capital <= 0) return 0
  return (capital * insuranceRatePct) / 100 / 12
}

/** Interest paid during the first 12 months. */
export function firstYearInterest(capital: number, annualRatePct: number, years: number): number {
  if (capital <= 0 || years <= 0) return 0
  const t = annualRatePct / 100 / 12
  const m = monthlyPayment(capital, annualRatePct, years)
  let remaining = capital
  let interest = 0
  for (let i = 0; i < Math.min(12, years * 12); i++) {
    const it = remaining * t
    interest += it
    remaining -= m - it
  }
  return interest
}

/** Maximum capital for a given total monthly budget (credit + insurance). */
export function maxCapital(monthlyBudget: number, annualRatePct: number, years: number, insuranceRatePct: number): number {
  if (monthlyBudget <= 0 || years <= 0) return 0
  // payment(C) + insurance(C) is linear in C
  const perEuro = monthlyPayment(1, annualRatePct, years) + monthlyInsurance(1, insuranceRatePct)
  return monthlyBudget / perEuro
}
